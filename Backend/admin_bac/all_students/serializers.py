from datetime import timedelta

from django.db.models import Sum
from django.utils import timezone
from rest_framework import serializers

from .models import AdminStudent, DEFAULT_STANDARD_FEE


def rolling_four_days():
    today = timezone.localdate()
    return [today - timedelta(days=offset) for offset in (3, 2, 1, 0)]


class AdminStudentSerializer(serializers.ModelSerializer):
    studentId = serializers.CharField(source="student_id")
    standardFee = serializers.IntegerField(source="standard_fee", required=False, default=DEFAULT_STANDARD_FEE)
    startDate = serializers.DateField(source="start_date", required=False, allow_null=True)
    paidAmount = serializers.SerializerMethodField()
    feeStatus = serializers.SerializerMethodField()
    attendance = serializers.SerializerMethodField()

    class Meta:
        model = AdminStudent
        fields = [
            "id",
            "name",
            "studentId",
            "course",
            "standardFee",
            "startDate",
            "paidAmount",
            "feeStatus",
            "attendance",
            "created_at",
        ]
        read_only_fields = ["id", "paidAmount", "feeStatus", "attendance", "created_at"]

    def validate_name(self, value: str) -> str:
        cleaned = value.strip()
        if not cleaned:
            raise serializers.ValidationError("Student name cannot be empty.")
        return cleaned

    def validate_studentId(self, value: str) -> str:
        cleaned = value.strip().lstrip("#")
        if not cleaned:
            raise serializers.ValidationError("Student ID cannot be empty.")
        return cleaned

    def validate_course(self, value: str) -> str:
        return value.strip() or "IELTS Academic"

    def get_paidAmount(self, obj: AdminStudent) -> int:
        if hasattr(obj, "paid_total") and obj.paid_total is not None:
            return int(obj.paid_total)
        total = obj.payments.aggregate(total=Sum("amount"))["total"]
        return int(total or 0)

    def get_feeStatus(self, obj: AdminStudent) -> str:
        paid = self.get_paidAmount(obj)
        if paid >= obj.standard_fee:
            return "Paid"
        if paid > 0:
            return "Submitted"
        return "Pending"

    def get_attendance(self, obj: AdminStudent) -> list[bool]:
        days = self.context.get("days") or rolling_four_days()
        records = self.context.get("attendance_map", {}).get(obj.id)
        if records is None:
            records = {
                rec.date: rec.is_present
                for rec in obj.attendance_records.filter(date__in=days)
            }
        return [bool(records.get(day, False)) for day in days]
