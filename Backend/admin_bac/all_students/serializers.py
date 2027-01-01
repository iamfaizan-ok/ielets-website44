from datetime import timedelta

from django.db.models import Sum
from django.utils import timezone
from rest_framework import serializers

from .models import AdminStudent, DEFAULT_STANDARD_FEE


def rolling_four_days():
    today = timezone.localdate()
    return [today - timedelta(days=offset) for offset in (3, 2, 1, 0)]


class AdminStudentSerializer(serializers.ModelSerializer):
    studentId = serializers.CharField(source="student_id", required=False, allow_blank=True, allow_null=True)
    standardFee = serializers.IntegerField(source="standard_fee", required=False, default=DEFAULT_STANDARD_FEE)
    startDate = serializers.DateField(source="start_date", required=False, allow_null=True)
    enrolledAt = serializers.DateField(source="enrolled_at", required=False, allow_null=True)
    graduatedAt = serializers.DateField(source="graduated_at", required=False, allow_null=True)
    graduationNotes = serializers.CharField(source="graduation_notes", required=False, allow_blank=True)
    email = serializers.EmailField(source="linked_user_email", required=False, allow_blank=True)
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
            "shift",
            "standardFee",
            "status",
            "startDate",
            "enrolledAt",
            "graduatedAt",
            "graduationNotes",
            "email",
            "paidAmount",
            "feeStatus",
            "attendance",
            "created_at",
        ]
        read_only_fields = ["id", "status", "paidAmount", "feeStatus", "attendance", "created_at"]

    def to_representation(self, instance: AdminStudent):
        data = super().to_representation(instance)
        data["studentId"] = instance.display_student_id
        return data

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
        if hasattr(obj, "paid_total"):
            return int(obj.paid_total or 0)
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
        if "attendance_map" in self.context:
            records = self.context["attendance_map"].get(obj.id, {})
        else:
            records = {
                rec.date: rec.is_present
                for rec in obj.attendance_records.filter(date__in=days)
            }
        return [bool(records.get(day, False)) for day in days]
