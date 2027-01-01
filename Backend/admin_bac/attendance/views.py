from datetime import date as dt_date
import re

from django.db import transaction
from django.db.models import Sum
from django.db.models.functions import Coalesce
from rest_framework import status
from rest_framework.response import Response
from rest_framework.views import APIView

from admin_bac.all_students.models import AdminStudent
from admin_bac.all_students.serializers import AdminStudentSerializer, rolling_four_days
from admin_bac.all_students.views import (
    _build_serializer_context,
    bump_admin_students_cache,
    parse_shift_param,
)
from admin_bac.permissions import AdminMutationThrottle, IsAdminStaff

from .models import AttendanceRecord, AttendanceSettings

TIME_RE = re.compile(r"^(?:[01]\d|2[0-3]):[0-5]\d$")
ALLOWED_DELAY_MINUTES = {30, 40, 60}


class AttendanceHealthView(APIView):
    permission_classes = [IsAdminStaff]

    def get(self, _request):
        return Response({"status": "ok", "app": "attendance"})


class AttendanceOverviewView(APIView):
    permission_classes = [IsAdminStaff]

    def get(self, request):
        shift_filter = parse_shift_param(request)
        days = rolling_four_days()
        cfg = AttendanceSettings.get_solo()
        qs = AdminStudent.objects.filter(status=AdminStudent.Status.ACTIVE)
        if shift_filter:
            qs = qs.filter(shift=shift_filter)
        students = list(qs.annotate(paid_total=Coalesce(Sum("payments__amount"), 0)))
        ctx = _build_serializer_context(students)
        serializer = AdminStudentSerializer(students, many=True, context=ctx)
        return Response(
            {
                "is_open_now": cfg.is_open_now(),
                "open_windows": cfg.open_windows,
                "days": [
                    {
                        "day": d.strftime("%a").upper(),
                        "date": d.strftime("%d-%m-%Y"),
                        "iso": d.isoformat(),
                        "locked": idx < 3,
                    }
                    for idx, d in enumerate(days)
                ],
                "students": serializer.data,
            }
        )


class AttendanceToggleView(APIView):
    permission_classes = [IsAdminStaff]
    throttle_classes = [AdminMutationThrottle]

    def post(self, request):
        student_pk = request.data.get("student_id")
        day_index = request.data.get("day_index", 3)

        try:
            idx = int(day_index)
        except (TypeError, ValueError):
            return Response(
                {"detail": "Invalid day index."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        if idx < 0 or idx > 3:
            return Response(
                {"detail": "day_index must be between 0 and 3."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        if idx < 3:
            return Response(
                {"detail": "Past attendance days are locked."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        cfg = AttendanceSettings.get_solo()
        if not cfg.is_open_now():
            return Response(
                {"detail": "Attendance is currently closed outside your configured open time slots."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        student = AdminStudent.objects.filter(pk=student_pk).first()
        if student is None:
            return Response({"detail": "Student not found."}, status=status.HTTP_404_NOT_FOUND)

        target_date = rolling_four_days()[idx]
        record, created = AttendanceRecord.objects.get_or_create(
            student=student,
            date=target_date,
            defaults={"is_present": True},
        )
        if not created:
            record.is_present = not record.is_present
            record.save(update_fields=["is_present", "updated_at"])

        bump_admin_students_cache()
        return Response(
            {
                "student": AdminStudentSerializer(
                    student, context=_build_serializer_context([student])
                ).data
            }
        )


class AttendanceSettingsView(APIView):
    permission_classes = [IsAdminStaff]

    def get(self, _request):
        cfg = AttendanceSettings.get_solo()
        return Response(
            {
                "open_windows": cfg.open_windows,
                "message_delay_minutes": cfg.message_delay_minutes,
                "updated_at": cfg.updated_at.isoformat(),
            }
        )

    def put(self, request):
        return self._save(request)

    def patch(self, request):
        return self._save(request)

    def _save(self, request):
        cfg = AttendanceSettings.get_solo()
        raw_windows = request.data.get("open_windows", cfg.open_windows)
        raw_delay = request.data.get("message_delay_minutes", cfg.message_delay_minutes)

        if not isinstance(raw_windows, list) or len(raw_windows) == 0 or len(raw_windows) > 10:
            return Response(
                {"detail": "Provide between 1 and 10 attendance time slots."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        cleaned_windows: list[dict[str, str]] = []
        for idx, slot in enumerate(raw_windows):
            if not isinstance(slot, dict):
                return Response(
                    {"detail": f"Time slot #{idx + 1} is invalid."},
                    status=status.HTTP_400_BAD_REQUEST,
                )
            start = str(slot.get("start") or "").strip()
            end = str(slot.get("end") or "").strip()
            if not TIME_RE.match(start) or not TIME_RE.match(end):
                return Response(
                    {"detail": f"Time slot #{idx + 1} must use HH:MM (24-hour) format."},
                    status=status.HTTP_400_BAD_REQUEST,
                )
            if start >= end:
                return Response(
                    {"detail": f"Time slot #{idx + 1} end time must be after start time."},
                    status=status.HTTP_400_BAD_REQUEST,
                )
            cleaned_windows.append({"start": start, "end": end})

        try:
            delay = int(raw_delay)
        except (TypeError, ValueError):
            return Response(
                {"detail": "Send message delay must be a valid number of minutes."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        if delay not in ALLOWED_DELAY_MINUTES:
            return Response(
                {"detail": "Send message delay must be 30, 40, or 60 minutes."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        cfg.open_windows = cleaned_windows
        cfg.message_delay_minutes = delay
        cfg.save(update_fields=["open_windows", "message_delay_minutes", "updated_at"])

        return Response(
            {
                "open_windows": cfg.open_windows,
                "message_delay_minutes": cfg.message_delay_minutes,
                "updated_at": cfg.updated_at.isoformat(),
            },
            status=status.HTTP_200_OK,
        )


class AttendanceRollingUpdateView(APIView):
    """Admin-only atomic update for a student's Last 4 Days attendance records."""

    permission_classes = [IsAdminStaff]
    throttle_classes = [AdminMutationThrottle]

    def post(self, request):
        data = request.data if isinstance(request.data, dict) else {}
        student_pk = data.get("student_id")
        raw_records = data.get("records")

        if student_pk is None or str(student_pk).strip() == "":
            return Response(
                {"detail": "student_id is required."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        try:
            student_pk_int = int(student_pk)
        except (TypeError, ValueError):
            return Response(
                {"detail": "Invalid student_id."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        if not isinstance(raw_records, list) or not raw_records or len(raw_records) > 4:
            return Response(
                {"detail": "records must be a non-empty list of up to 4 date entries."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        allowed_days = set(rolling_four_days())
        parsed_records: list[tuple[dt_date, bool]] = []
        seen_dates: set[dt_date] = set()

        for idx, item in enumerate(raw_records):
            if not isinstance(item, dict):
                return Response(
                    {"detail": f"Attendance item #{idx + 1} is invalid."},
                    status=status.HTTP_400_BAD_REQUEST,
                )
            raw_date = str(item.get("date") or "").strip()
            try:
                target_date = dt_date.fromisoformat(raw_date)
            except ValueError:
                return Response(
                    {"detail": f"Invalid ISO date format for item #{idx + 1}."},
                    status=status.HTTP_400_BAD_REQUEST,
                )
            if target_date not in allowed_days:
                return Response(
                    {"detail": f"Date {raw_date} is outside the Last 4 Days window."},
                    status=status.HTTP_400_BAD_REQUEST,
                )
            if target_date in seen_dates:
                return Response(
                    {"detail": f"Duplicate date {raw_date} in request."},
                    status=status.HTTP_400_BAD_REQUEST,
                )
            raw_present = item.get("present")
            if not isinstance(raw_present, bool):
                return Response(
                    {"detail": f"present must be a boolean for {raw_date}."},
                    status=status.HTTP_400_BAD_REQUEST,
                )
            seen_dates.add(target_date)
            parsed_records.append((target_date, raw_present))

        with transaction.atomic():
            student = AdminStudent.objects.select_for_update().filter(pk=student_pk_int).first()
            if student is None:
                return Response(
                    {"detail": "Student not found."},
                    status=status.HTTP_404_NOT_FOUND,
                )

            for target_date, is_present in parsed_records:
                AttendanceRecord.objects.update_or_create(
                    student=student,
                    date=target_date,
                    defaults={"is_present": is_present},
                )

        att_records = list(AttendanceRecord.objects.filter(student=student).order_by("-date"))
        att_by_date = {r.date: r.is_present for r in att_records}
        rolling_days = [
            {"date": d.isoformat(), "present": bool(att_by_date.get(d, False))}
            for d in rolling_four_days()
        ]
        present_count = sum(1 for r in att_records if r.is_present)
        absent_count = sum(1 for r in att_records if not r.is_present)

        return Response(
            {
                "student": AdminStudentSerializer(
                    student, context=_build_serializer_context([student])
                ).data,
                "attendance": {
                    "rolling_days": rolling_days,
                    "present_count": present_count,
                    "absent_count": absent_count,
                    "history": [
                        {"date": r.date.isoformat(), "is_present": r.is_present}
                        for r in att_records[:20]
                    ],
                },
            },
            status=status.HTTP_200_OK,
        )
