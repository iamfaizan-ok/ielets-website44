from django.db import transaction
from django.db.models import Sum
from django.db.models.functions import Coalesce
from rest_framework import status
from rest_framework.response import Response
from rest_framework.views import APIView

from admin_bac.all_students.models import AdminStudent
from admin_bac.all_students.serializers import AdminStudentSerializer
from admin_bac.all_students.views import (
    _build_serializer_context,
    bump_admin_students_cache,
    parse_shift_param,
)
from admin_bac.permissions import AdminMutationThrottle, IsAdminStaff

from .models import FeePayment


class FinanceHealthView(APIView):
    permission_classes = [IsAdminStaff]

    def get(self, _request):
        return Response({"status": "ok", "app": "finance"})


class FinanceSummaryView(APIView):
    permission_classes = [IsAdminStaff]

    def get(self, request):
        shift_filter = parse_shift_param(request)
        qs = AdminStudent.objects.filter(status=AdminStudent.Status.ACTIVE)
        if shift_filter:
            qs = qs.filter(shift=shift_filter)
        students = list(qs.annotate(paid_total=Coalesce(Sum("payments__amount"), 0)))
        expected_total = sum(s.standard_fee for s in students)
        total_collected = sum(int(s.paid_total or 0) for s in students)
        pending_receivables = max(0, expected_total - total_collected)

        serializer = AdminStudentSerializer(
            students, many=True, context=_build_serializer_context(students)
        )
        return Response(
            {
                "total_collected": total_collected,
                "pending_receivables": pending_receivables,
                "expected_total": expected_total,
                "registered_students": len(students),
                "students": serializer.data,
            }
        )


class RecordPaymentView(APIView):
    permission_classes = [IsAdminStaff]
    throttle_classes = [AdminMutationThrottle]

    def post(self, request):
        student_pk = request.data.get("student_id")
        raw_amount = request.data.get("amount")
        note = (request.data.get("note") or "").strip()[:255]

        try:
            amount = int(raw_amount)
        except (TypeError, ValueError):
            return Response(
                {"detail": "Payment amount must be a positive integer."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        if amount <= 0:
            return Response(
                {"detail": "Payment amount must be greater than zero."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        with transaction.atomic():
            student = AdminStudent.objects.select_for_update().filter(pk=student_pk).first()
            if student is None:
                return Response({"detail": "Student not found."}, status=status.HTTP_404_NOT_FOUND)

            paid_so_far = int(student.payments.aggregate(total=Sum("amount"))["total"] or 0)
            remaining = max(0, int(student.standard_fee) - paid_so_far)
            if remaining == 0:
                return Response(
                    {"detail": "Student fee is already fully paid."},
                    status=status.HTTP_400_BAD_REQUEST,
                )

            if amount > remaining:
                return Response(
                    {
                        "detail": f"Payment amount cannot exceed remaining balance of Rs. {remaining:,}."
                    },
                    status=status.HTTP_400_BAD_REQUEST,
                )

            payment = FeePayment.objects.create(
                student=student,
                amount=amount,
                note=note,
            )

        paid_amount = paid_so_far + amount
        balance_due = max(0, int(student.standard_fee) - paid_amount)
        fee_status = (
            "Paid"
            if balance_due == 0
            else ("Partial" if paid_amount > 0 else "Pending")
        )
        payments_list = [
            {
                "id": p.id,
                "amount": p.amount,
                "note": p.note,
                "paid_at": p.paid_at.isoformat(),
            }
            for p in student.payments.all().order_by("-paid_at", "-id")
        ]

        bump_admin_students_cache()
        return Response(
            {
                "payment": {
                    "id": payment.id,
                    "amount": payment.amount,
                    "note": payment.note,
                    "paid_at": payment.paid_at,
                },
                "finance": {
                    "standard_fee": student.standard_fee,
                    "paid_amount": paid_amount,
                    "balance_due": balance_due,
                    "fee_status": fee_status,
                    "payments": payments_list,
                },
                "student": AdminStudentSerializer(
                    student, context=_build_serializer_context([student])
                ).data,
            },
            status=status.HTTP_201_CREATED,
        )


class StudentStatementView(APIView):
    permission_classes = [IsAdminStaff]

    def get(self, _request, student_pk: int):
        student = AdminStudent.objects.filter(pk=student_pk).first()
        if student is None:
            return Response({"detail": "Student not found."}, status=status.HTTP_404_NOT_FOUND)

        payments = [
            {
                "id": p.id,
                "amount": p.amount,
                "note": p.note,
                "paid_at": p.paid_at,
            }
            for p in student.payments.all()
        ]
        return Response(
            {
                "student": AdminStudentSerializer(
                    student, context=_build_serializer_context([student])
                ).data,
                "payments": payments,
            }
        )
