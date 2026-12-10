from django.db.models import Sum
from rest_framework import status
from rest_framework.response import Response
from rest_framework.views import APIView

from admin_bac.all_students.models import AdminStudent
from admin_bac.all_students.serializers import AdminStudentSerializer, rolling_four_days
from admin_bac.all_students.views import _build_serializer_context
from admin_bac.permissions import IsAdminStaff

from .models import AttendanceRecord


class AttendanceHealthView(APIView):
    permission_classes = [IsAdminStaff]

    def get(self, _request):
        return Response({"status": "ok", "app": "attendance"})


class AttendanceOverviewView(APIView):
    permission_classes = [IsAdminStaff]

    def get(self, _request):
        days = rolling_four_days()
        students = list(AdminStudent.objects.annotate(paid_total=Sum("payments__amount")))
        ctx = _build_serializer_context(students)
        serializer = AdminStudentSerializer(students, many=True, context=ctx)
        return Response(
            {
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

        return Response(
            {
                "student": AdminStudentSerializer(
                    student, context=_build_serializer_context([student])
                ).data
            }
        )
