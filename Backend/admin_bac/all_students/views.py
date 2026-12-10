from django.db.models import Q, Sum
from rest_framework import status
from rest_framework.response import Response
from rest_framework.views import APIView

from admin_bac.attendance.models import AttendanceRecord
from admin_bac.permissions import IsAdminStaff

from .models import AdminStudent
from .serializers import AdminStudentSerializer, rolling_four_days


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
        student = self._get_student(pk)
        if student is None:
            return Response({"detail": "Student not found."}, status=status.HTTP_404_NOT_FOUND)
        student.delete()
        return Response(status=status.HTTP_204_NO_CONTENT)
