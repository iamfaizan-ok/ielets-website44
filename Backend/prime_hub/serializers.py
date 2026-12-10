from rest_framework import serializers

from .models import AttendanceRecord, FeeInvoice, PrimeHubUser, StudentNotification


class PrimeHubUserSerializer(serializers.ModelSerializer):
    class Meta:
        model = PrimeHubUser
        fields = [
            "user_id",
            "full_name",
            "email",
            "whatsapp_number",
            "role",
            "approval_status",
            "is_active",
            "is_verified",
            "created_at",
        ]


class FeeInvoiceSerializer(serializers.ModelSerializer):
    student_id = serializers.CharField(source="student.user_id", read_only=True)

    class Meta:
        model = FeeInvoice
        fields = [
            "id",
            "student_id",
            "fee_type",
            "amount",
            "paid_amount",
            "due_date",
            "status",
            "created_at",
        ]


class AttendanceRecordSerializer(serializers.ModelSerializer):
    student_id = serializers.CharField(source="student.user_id", read_only=True)

    class Meta:
        model = AttendanceRecord
        fields = ["id", "student_id", "date", "session_name", "status", "created_at"]


class StudentNotificationSerializer(serializers.ModelSerializer):
    class Meta:
        model = StudentNotification
        fields = [
            "id",
            "category",
            "title",
            "message",
            "is_read",
            "created_at",
        ]
