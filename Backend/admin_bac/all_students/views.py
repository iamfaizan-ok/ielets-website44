from django.contrib.auth import get_user_model
from django.db import transaction
from django.db.models import Avg, Q, Sum
from rest_framework import status
from rest_framework.response import Response
from rest_framework.views import APIView

from accounts.models import EmailOTP
from admin_bac.attendance.models import AttendanceRecord
from admin_bac.permissions import IsAdminStaff
from evaluations.models import TestAttempt
from tests_bank.models import ReadingSubmission, WritingSubmission

from .models import AdminStudent
from .serializers import AdminStudentSerializer, rolling_four_days

User = get_user_model()


class AllStudentsHealthView(APIView):
    permission_classes = [IsAdminStaff]

    def get(self, _request):
        return Response({"status": "ok", "app": "all_students"})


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
        qs = AdminStudent.objects.annotate(paid_total=Sum("payments__amount"))
        search = (request.query_params.get("search") or "").strip()
        course = (request.query_params.get("course") or "").strip()
        if search:
            qs = qs.filter(Q(name__icontains=search) | Q(student_id__icontains=search))
        if course and course.lower() != "all":
            qs = qs.filter(course__iexact=course)

        students = list(qs)
        serializer = AdminStudentSerializer(
            students, many=True, context=_build_serializer_context(students)
        )
        return Response({"students": serializer.data, "count": len(students)})

    def post(self, request):
        serializer = AdminStudentSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        student = serializer.save()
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
        serializer = AdminStudentSerializer(student, data=request.data, partial=True)
        serializer.is_valid(raise_exception=True)
        student = serializer.save()
        return Response(
            AdminStudentSerializer(student, context=_build_serializer_context([student])).data
        )

    def delete(self, _request, pk: int):
        with transaction.atomic():
            student = AdminStudent.objects.select_for_update().filter(pk=pk).first()
            if student is None:
                return Response({"detail": "Student not found."}, status=status.HTTP_404_NOT_FOUND)

            linked_user = (
                User.objects.select_for_update()
                .filter(
                    student_code=student.student_id,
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

        return Response(status=status.HTTP_204_NO_CONTENT)


class StudentStatusDetailView(APIView):
    """Returns a single student's login info, performance, attendance, and finance summary."""

    permission_classes = [IsAdminStaff]

    def get(self, _request, pk: int):
        student = AdminStudent.objects.filter(pk=pk).first()
        if student is None:
            return Response({"detail": "Student not found."}, status=status.HTTP_404_NOT_FOUND)

        linked_user = User.objects.filter(
            student_code=student.student_id,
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
