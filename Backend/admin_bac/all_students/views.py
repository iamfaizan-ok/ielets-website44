from datetime import date as dt_date, timedelta
import logging
import secrets

from django.contrib.auth import get_user_model
from django.core.cache import cache
from django.db import transaction
from django.db.models import Avg, Q, Sum
from django.db.models.functions import Coalesce
from django.http import HttpResponse
from django.utils import timezone
from rest_framework import status
from rest_framework.exceptions import ValidationError
from rest_framework.response import Response
from rest_framework.throttling import UserRateThrottle
from rest_framework.views import APIView
from rest_framework_simplejwt.token_blacklist.models import BlacklistedToken, OutstandingToken

from accounts.models import EmailOTP, UserActivityLog, log_user_activity
from admin_bac.attendance.models import AttendanceRecord
from admin_bac.permissions import AdminMutationThrottle, IsAdminStaff
from evaluations.models import TestAttempt
from tests_bank.models import ReadingSubmission, WritingSubmission

from .exports import build_alumni_csv, build_alumni_pdf, build_alumni_xlsx
from .models import AdminStudent
from .serializers import AdminStudentSerializer, rolling_four_days

User = get_user_model()
audit_logger = logging.getLogger("admin_bac.audit")


class AllStudentsHealthView(APIView):
    permission_classes = [IsAdminStaff]

    def get(self, _request):
        return Response({"status": "ok", "app": "all_students"})


def parse_shift_param(request) -> str | None:
    """Validate optional ?shift=morning|evening query param; return canonical DB value or None."""
    raw = (request.query_params.get("shift") or "").strip().lower()
    if not raw or raw == "all":
        return None
    if raw == "morning":
        return AdminStudent.Shift.MORNING
    if raw == "evening":
        return AdminStudent.Shift.EVENING
    raise ValidationError({"detail": "shift must be either 'morning' or 'evening'."})


def bump_admin_students_cache() -> None:
    cache.set(
        "admin_bac:students_ver",
        int(cache.get("admin_bac:students_ver", 1)) + 1,
        timeout=3600,
    )


def _build_serializer_context(students):
    days = rolling_four_days()
    student_ids = [s.id for s in students]
    attendance_map: dict[int, dict] = {}
    for rec in AttendanceRecord.objects.filter(student_id__in=student_ids, date__in=days):
        attendance_map.setdefault(rec.student_id, {})[rec.date] = rec.is_present
    return {"days": days, "attendance_map": attendance_map}


class StudentListCreateView(APIView):
    permission_classes = [IsAdminStaff]

    def get(self, request):
        shift_filter = parse_shift_param(request)
        search = (request.query_params.get("search") or "").strip()
        course = (request.query_params.get("course") or "").strip()

        ver = cache.get("admin_bac:students_ver", 1)
        cache_key = f"admin_bac:students:v{ver}:{shift_filter or 'all'}:{course.lower()}:{search.lower()}"
        cached_payload = cache.get(cache_key)
        if cached_payload is not None:
            return Response(cached_payload)

        qs = AdminStudent.objects.filter(status=AdminStudent.Status.ACTIVE).annotate(
            paid_total=Coalesce(Sum("payments__amount"), 0)
        )
        if shift_filter:
            qs = qs.filter(shift=shift_filter)
        if search:
            qs = qs.filter(Q(name__icontains=search) | Q(student_id__icontains=search))
        if course and course.lower() != "all":
            qs = qs.filter(course__iexact=course)

        students = list(qs)
        serializer = AdminStudentSerializer(
            students, many=True, context=_build_serializer_context(students)
        )
        payload = {"students": serializer.data, "count": len(students)}
        cache.set(cache_key, payload, timeout=10)
        return Response(payload)

    def post(self, request):
        serializer = AdminStudentSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        student = serializer.save()
        bump_admin_students_cache()
        return Response(
            AdminStudentSerializer(student, context=_build_serializer_context([student])).data,
            status=status.HTTP_201_CREATED,
        )


class StudentDetailView(APIView):
    permission_classes = [IsAdminStaff]

    def _get_student(self, pk: int):
        return AdminStudent.objects.filter(pk=pk).first()

    def patch(self, request, pk: int):
        student = self._get_student(pk)
        if student is None:
            return Response({"detail": "Student not found."}, status=status.HTTP_404_NOT_FOUND)
        old_shift = student.shift
        serializer = AdminStudentSerializer(student, data=request.data, partial=True)
        serializer.is_valid(raise_exception=True)
        student = serializer.save()
        if student.shift != old_shift:
            audit_logger.info(
                "Admin shift updated: admin_id=%s student_pk=%s student_id=%s old_shift=%s new_shift=%s",
                request.user.id,
                student.pk,
                student.display_student_id,
                old_shift,
                student.shift,
            )
            log_user_activity(
                request.user,
                UserActivityLog.Action.SHIFT_UPDATED,
                request,
                metadata={
                    "student_pk": student.pk,
                    "student_id": student.display_student_id,
                    "old_shift": old_shift,
                    "new_shift": student.shift,
                },
            )
        bump_admin_students_cache()
        return Response(
            AdminStudentSerializer(student, context=_build_serializer_context([student])).data
        )

    def delete(self, request, pk: int):
        data = request.data if isinstance(request.data, dict) else {}
        confirm_password = str(data.get("confirm_password") or "")
        if not request.user.is_superuser:
            if not confirm_password or not request.user.check_password(confirm_password):
                return Response(
                    {
                        "detail": "Hard delete requires super-admin privileges or valid admin password re-authentication."
                    },
                    status=status.HTTP_403_FORBIDDEN,
                )

        with transaction.atomic():
            student = AdminStudent.objects.select_for_update().filter(pk=pk).first()
            if student is None:
                return Response({"detail": "Student not found."}, status=status.HTTP_404_NOT_FOUND)

            linked_user = None
            if student.student_id:
                linked_user = (
                    User.objects.select_for_update()
                    .filter(
                        student_code=student.student_id,
                        is_staff=False,
                        is_superuser=False,
                    )
                    .first()
                )
            elif student.linked_user_email:
                linked_user = (
                    User.objects.select_for_update()
                    .filter(
                        email__iexact=student.linked_user_email,
                        is_staff=False,
                        is_superuser=False,
                    )
                    .first()
                )
            student.delete()

            if linked_user is not None:
                if linked_user.email:
                    EmailOTP.objects.filter(email__iexact=linked_user.email).delete()
                linked_user.delete()

        bump_admin_students_cache()
        return Response(status=status.HTTP_204_NO_CONTENT)


class StudentStatusDetailView(APIView):
    """Returns a single student's login info, performance, attendance, and finance summary."""

    permission_classes = [IsAdminStaff]

    def get(self, _request, pk: int):
        student = AdminStudent.objects.filter(pk=pk).first()
        if student is None:
            return Response({"detail": "Student not found."}, status=status.HTTP_404_NOT_FOUND)

        linked_user = None
        if student.student_id:
            linked_user = User.objects.filter(
                student_code=student.student_id,
                is_staff=False,
                is_superuser=False,
            ).first()
        elif student.linked_user_email:
            linked_user = User.objects.filter(
                email__iexact=student.linked_user_email,
                is_staff=False,
                is_superuser=False,
            ).first()

        account_info = None
        performance_info = {
            "total_attempts": 0,
            "completed_attempts": 0,
            "average_band": None,
            "reading_submissions": 0,
            "writing_submissions": 0,
            "recent_attempts": [],
        }

        if linked_user is not None:
            account_info = {
                "email": linked_user.email,
                "last_login": linked_user.last_login.isoformat() if linked_user.last_login else None,
                "date_joined": linked_user.date_joined.isoformat() if linked_user.date_joined else None,
                "is_verified": bool(linked_user.is_verified),
                "is_approved": bool(linked_user.is_approved),
                "plan_tier": linked_user.plan_tier,
                "ai_credits": linked_user.ai_credits,
                "target_band": float(linked_user.target_band),
            }

            attempts_qs = TestAttempt.objects.filter(user=linked_user).select_related("test")
            completed_qs = attempts_qs.filter(status=TestAttempt.Status.COMPLETED)
            avg_band = completed_qs.aggregate(avg=Avg("band_score"))["avg"]
            recent_attempts = [
                {
                    "id": a.id,
                    "module": a.module,
                    "title": a.test.title if a.test else a.module.title(),
                    "status": a.status,
                    "band_score": float(a.band_score),
                    "created_at": a.created_at.isoformat(),
                }
                for a in attempts_qs.order_by("-created_at")[:12]
            ]
            performance_info = {
                "total_attempts": attempts_qs.count(),
                "completed_attempts": completed_qs.count(),
                "average_band": round(float(avg_band), 1) if avg_band is not None else None,
                "reading_submissions": ReadingSubmission.objects.filter(user=linked_user).count(),
                "writing_submissions": WritingSubmission.objects.filter(user=linked_user).count(),
                "recent_attempts": recent_attempts,
            }

        days = rolling_four_days()
        att_records = list(AttendanceRecord.objects.filter(student=student).order_by("-date"))
        att_by_date = {r.date: r.is_present for r in att_records}
        rolling_days = [
            {"date": d.isoformat(), "present": bool(att_by_date.get(d, False))}
            for d in days
        ]
        present_count = sum(1 for r in att_records if r.is_present)
        absent_count = sum(1 for r in att_records if not r.is_present)

        payments_qs = student.payments.all().order_by("-paid_at", "-id")
        payments_list = [
            {
                "id": p.id,
                "amount": p.amount,
                "note": p.note,
                "paid_at": p.paid_at.isoformat(),
            }
            for p in payments_qs
        ]
        paid_amount = sum(p["amount"] for p in payments_list)
        balance_due = max(0, student.standard_fee - paid_amount)
        fee_status = (
            "Paid"
            if balance_due == 0
            else ("Partial" if paid_amount > 0 else "Pending")
        )

        return Response(
            {
                "student": AdminStudentSerializer(
                    student, context=_build_serializer_context([student])
                ).data,
                "account": account_info,
                "performance": performance_info,
                "attendance": {
                    "rolling_days": rolling_days,
                    "present_count": present_count,
                    "absent_count": absent_count,
                    "history": [
                        {"date": r.date.isoformat(), "is_present": r.is_present}
                        for r in att_records[:20]
                    ],
                },
                "finance": {
                    "standard_fee": student.standard_fee,
                    "paid_amount": paid_amount,
                    "balance_due": balance_due,
                    "fee_status": fee_status,
                    "payments": payments_list,
                },
            }
        )


def _allocate_fresh_4_digit_code() -> str:
    used_user_codes = set(
        User.objects.exclude(student_code__isnull=True).values_list("student_code", flat=True)
    )
    used_student_ids = set(
        AdminStudent.objects.exclude(student_id__isnull=True).values_list("student_id", flat=True)
    )
    used = used_user_codes | used_student_ids
    for _ in range(500):
        candidate = str(1000 + secrets.randbelow(9000))
        if candidate not in used:
            return candidate
    raise RuntimeError("No free 4-digit student ID available.")


def _blacklist_user_tokens(user) -> None:
    for token in OutstandingToken.objects.filter(user=user):
        BlacklistedToken.objects.get_or_create(token=token)


class StudentPassOutView(APIView):
    """Atomically transitions an active student to graduated alumni & releases their 4-digit PIN."""

    permission_classes = [IsAdminStaff]
    throttle_classes = [AdminMutationThrottle]

    def post(self, request, pk: int):
        data = request.data if isinstance(request.data, dict) else {}
        raw_graduated_at = data.get("graduated_at")
        notes = str(data.get("notes") or "").strip()[:500]

        if raw_graduated_at is not None and str(raw_graduated_at).strip():
            try:
                graduated_at = dt_date.fromisoformat(str(raw_graduated_at).strip())
            except ValueError:
                return Response(
                    {"detail": "Invalid graduated_at date (expected YYYY-MM-DD)."},
                    status=status.HTTP_400_BAD_REQUEST,
                )
        else:
            graduated_at = timezone.localdate()

        with transaction.atomic():
            student = AdminStudent.objects.select_for_update().filter(pk=pk).first()
            if student is None:
                return Response({"detail": "Student not found."}, status=status.HTTP_404_NOT_FOUND)
            if student.status == AdminStudent.Status.GRADUATED:
                return Response(
                    {"detail": "Student is already marked as graduated alumni."},
                    status=status.HTTP_400_BAD_REQUEST,
                )

            linked_user = None
            if student.student_id:
                linked_user = (
                    User.objects.select_for_update()
                    .filter(
                        student_code=student.student_id,
                        is_staff=False,
                        is_superuser=False,
                    )
                    .first()
                )
            elif student.linked_user_email:
                linked_user = (
                    User.objects.select_for_update()
                    .filter(
                        email__iexact=student.linked_user_email,
                        is_staff=False,
                        is_superuser=False,
                    )
                    .first()
                )

            if student.student_id:
                student.archived_student_id = student.student_id
            student.student_id = None
            student.status = AdminStudent.Status.GRADUATED
            student.graduated_at = graduated_at
            student.graduation_notes = notes
            if not student.enrolled_at:
                student.enrolled_at = student.start_date or student.created_at.date()

            if linked_user is not None:
                student.linked_user_email = linked_user.email or ""
                _blacklist_user_tokens(linked_user)
                linked_user.active_session_id = ""
                linked_user.student_code = None
                linked_user.account_status = User.AccountStatus.GRADUATED
                linked_user.save(
                    update_fields=["student_code", "account_status", "active_session_id"]
                )
                if linked_user.email:
                    EmailOTP.objects.filter(email__iexact=linked_user.email).delete()
                cutoff = timezone.now() - timedelta(days=30)
                UserActivityLog.objects.filter(user=linked_user, created_at__lt=cutoff).delete()
                log_user_activity(
                    linked_user,
                    UserActivityLog.Action.GRADUATED,
                    request,
                    metadata={
                        "archived_student_id": student.archived_student_id,
                        "graduated_at": graduated_at.isoformat(),
                    },
                )

            student.save()

        return Response(
            {
                "detail": f"{student.name} moved to Student Alumni.",
                "student": AdminStudentSerializer(
                    student, context=_build_serializer_context([student])
                ).data,
            },
            status=status.HTTP_200_OK,
        )


class StudentRestoreView(APIView):
    """Restores a graduated alumni student back to Active and issues a fresh 4-digit ID."""

    permission_classes = [IsAdminStaff]
    throttle_classes = [AdminMutationThrottle]

    def post(self, request, pk: int):
        with transaction.atomic():
            student = AdminStudent.objects.select_for_update().filter(pk=pk).first()
            if student is None:
                return Response({"detail": "Student not found."}, status=status.HTTP_404_NOT_FOUND)
            if student.status != AdminStudent.Status.GRADUATED:
                return Response(
                    {"detail": "Only graduated alumni students can be restored."},
                    status=status.HTTP_400_BAD_REQUEST,
                )

            new_code = _allocate_fresh_4_digit_code()
            student.status = AdminStudent.Status.ACTIVE
            student.student_id = new_code
            student.graduated_at = None

            linked_user = None
            if student.linked_user_email:
                linked_user = (
                    User.objects.select_for_update()
                    .filter(
                        email__iexact=student.linked_user_email,
                        is_staff=False,
                        is_superuser=False,
                    )
                    .first()
                )
            if linked_user is not None:
                linked_user.account_status = User.AccountStatus.ACTIVE
                linked_user.student_code = new_code
                linked_user.is_active = True
                linked_user.is_approved = True
                linked_user.save(
                    update_fields=["account_status", "student_code", "is_active", "is_approved"]
                )
                log_user_activity(
                    linked_user,
                    UserActivityLog.Action.RESTORED,
                    request,
                    metadata={"new_student_code": new_code},
                )

            student.save()

        return Response(
            {
                "detail": f"{student.name} restored to Active with new ID #{new_code}.",
                "new_student_id": new_code,
                "student": AdminStudentSerializer(
                    student, context=_build_serializer_context([student])
                ).data,
            },
            status=status.HTTP_200_OK,
        )


def _filter_alumni_queryset(request):
    date_basis = (request.query_params.get("date_basis") or "graduated_at").strip()
    if date_basis not in ("graduated_at", "enrolled_at"):
        date_basis = "graduated_at"

    raw_year = (request.query_params.get("year") or "").strip()
    raw_months = (request.query_params.get("months") or "").strip()
    raw_month = (request.query_params.get("month") or "").strip()
    course = (request.query_params.get("course") or "").strip()
    search = (request.query_params.get("search") or "").strip()

    base_qs = AdminStudent.objects.filter(status=AdminStudent.Status.GRADUATED).annotate(
        paid_total=Sum("payments__amount")
    )
    if course and course.lower() != "all":
        base_qs = base_qs.filter(course__iexact=course)
    if search:
        base_qs = base_qs.filter(
            Q(name__icontains=search)
            | Q(archived_student_id__icontains=search)
            | Q(linked_user_email__icontains=search)
        )

    year_val = int(raw_year) if raw_year.isdigit() else None
    month_vals: list[int] = []
    if raw_months:
        for part in raw_months.split(","):
            p = part.strip()
            if p.isdigit() and 1 <= int(p) <= 12 and int(p) not in month_vals:
                month_vals.append(int(p))
    elif raw_month.isdigit() and 1 <= int(raw_month) <= 12:
        month_vals.append(int(raw_month))

    filtered_qs = base_qs
    if year_val:
        filtered_qs = filtered_qs.filter(**{f"{date_basis}__year": year_val})
    if month_vals:
        filtered_qs = filtered_qs.filter(**{f"{date_basis}__month__in": month_vals})

    return base_qs, filtered_qs, date_basis, year_val, month_vals


class AlumniListView(APIView):
    """Admin-only Student Alumni directory, KPIs, and monthly breakdown."""

    permission_classes = [IsAdminStaff]

    def get(self, request):
        base_qs, filtered_qs, date_basis, year_val, month_vals = _filter_alumni_queryset(request)
        total_alumni = AdminStudent.objects.filter(status=AdminStudent.Status.GRADUATED).count()

        target_year = year_val or timezone.localdate().year
        year_qs = base_qs.filter(**{f"{date_basis}__year": target_year})
        selected_year_count = year_qs.count()
        selected_month_count = (
            year_qs.filter(**{f"{date_basis}__month__in": month_vals}).count()
            if month_vals
            else filtered_qs.count()
        )

        month_names = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"]
        month_counts = {m: 0 for m in range(1, 13)}
        for dt_val in year_qs.values_list(date_basis, flat=True):
            if dt_val is not None:
                month_counts[dt_val.month] += 1
        monthly_breakdown = [
            {"month": m, "label": month_names[m - 1], "count": month_counts[m]}
            for m in range(1, 13)
        ]

        years = sorted(
            {
                d.year
                for d in AdminStudent.objects.filter(status=AdminStudent.Status.GRADUATED)
                .exclude(**{f"{date_basis}__isnull": True})
                .values_list(date_basis, flat=True)
            }
            | {timezone.localdate().year},
            reverse=True,
        )
        courses = sorted(
            {
                c
                for c in AdminStudent.objects.filter(status=AdminStudent.Status.GRADUATED).values_list(
                    "course", flat=True
                )
                if c
            }
        )

        students = list(
            filtered_qs.annotate(paid_total=Coalesce(Sum("payments__amount"), 0)).order_by(
                "-graduated_at", "-id"
            )
        )
        serializer = AdminStudentSerializer(
            students, many=True, context=_build_serializer_context(students)
        )
        return Response(
            {
                "kpis": {
                    "total_alumni": total_alumni,
                    "selected_year": target_year,
                    "selected_year_count": selected_year_count,
                    "selected_month_count": selected_month_count,
                },
                "date_basis": date_basis,
                "monthly_breakdown": monthly_breakdown,
                "available_years": years,
                "available_courses": courses,
                "alumni": serializer.data,
            }
        )


class AlumniExportView(APIView):
    """Server-side sanitized CSV, XLSX, and PDF export for authenticated admins."""

    permission_classes = [IsAdminStaff]
    throttle_classes = [AdminMutationThrottle]

    def get(self, request):
        fmt = (request.query_params.get("export_format") or "xlsx").strip().lower()
        if fmt not in ("csv", "xlsx", "pdf"):
            return Response(
                {"detail": "export_format must be one of: csv, xlsx, pdf."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        _base, filtered_qs, date_basis, year_val, month_vals = _filter_alumni_queryset(request)
        students = list(
            filtered_qs.annotate(paid_total=Coalesce(Sum("payments__amount"), 0)).order_by(
                "-graduated_at", "-id"
            )
        )

        emails = [s.linked_user_email.lower() for s in students if s.linked_user_email]
        score_by_email: dict[str, str] = {}
        if emails:
            for row in (
                TestAttempt.objects.filter(
                    user__email__in=emails,
                    status=TestAttempt.Status.COMPLETED,
                )
                .values("user__email")
                .annotate(avg=Avg("band_score"))
            ):
                if row["avg"] is not None:
                    score_by_email[row["user__email"].lower()] = f"{float(row['avg']):.1f}"

        headers = [
            "Archived ID",
            "Name",
            "Course",
            "Enrolled Date",
            "Graduated Date",
            "Score",
            "Notes",
        ]
        rows: list[list[object]] = []
        for s in students:
            score_label = (
                s.graduation_notes.strip()
                or score_by_email.get((s.linked_user_email or "").lower(), "")
                or "—"
            )
            rows.append(
                [
                    f"#{s.display_student_id}" if s.display_student_id else "—",
                    s.name,
                    s.course,
                    s.enrolled_at.isoformat() if s.enrolled_at else "—",
                    s.graduated_at.isoformat() if s.graduated_at else "—",
                    score_label,
                    s.graduation_notes or "",
                ]
            )

        stamp = timezone.localdate().isoformat()
        if fmt == "csv":
            payload = build_alumni_csv(rows, headers)
            resp = HttpResponse(payload, content_type="text/csv; charset=utf-8")
            resp["Content-Disposition"] = f'attachment; filename="student-alumni-{stamp}.csv"'
            return resp
        if fmt == "xlsx":
            payload = build_alumni_xlsx(rows, headers)
            resp = HttpResponse(
                payload,
                content_type="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
            )
            resp["Content-Disposition"] = f'attachment; filename="student-alumni-{stamp}.xlsx"'
            return resp

        pdf_lines = [
            f"{'ID':<8} {'Name':<24} {'Course':<18} {'Enrolled':<12} {'Graduated':<12} {'Score':>9}",
            "-" * 88,
        ]
        for row in rows:
            pdf_lines.append(
                f"{str(row[0])[:7]:<8} {str(row[1])[:23]:<24} {str(row[2])[:17]:<18} "
                f"{str(row[3]):<12} {str(row[4]):<12} {str(row[5]):>9}"
            )
        if not rows:
            pdf_lines.append("No alumni records matched the selected filters.")
        months_label = ",".join(str(m) for m in month_vals) if month_vals else "All"
        subtitle = f"Basis: {date_basis} | Year: {year_val or 'All'} | Months: {months_label} | Total: {len(rows)}"
        payload = build_alumni_pdf("Prime IELTS College - Student Alumni Report", subtitle, pdf_lines)
        resp = HttpResponse(payload, content_type="application/pdf")
        resp["Content-Disposition"] = f'attachment; filename="student-alumni-{stamp}.pdf"'
        return resp
