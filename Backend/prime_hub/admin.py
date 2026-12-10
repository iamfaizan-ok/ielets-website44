from django.contrib import admin

from .models import AttendanceRecord, FeeInvoice, PrimeHubUser, StudentNotification


@admin.register(PrimeHubUser)
class PrimeHubUserAdmin(admin.ModelAdmin):
    list_display = ("user_id", "full_name", "role", "approval_status", "whatsapp_number", "created_at")
    list_filter = ("role", "approval_status", "is_active")
    search_fields = ("user_id", "full_name", "email", "whatsapp_number")


@admin.register(FeeInvoice)
class FeeInvoiceAdmin(admin.ModelAdmin):
    list_display = ("student", "fee_type", "amount", "paid_amount", "due_date", "status")
    list_filter = ("status",)


@admin.register(AttendanceRecord)
class AttendanceRecordAdmin(admin.ModelAdmin):
    list_display = ("student", "date", "session_name", "status")
    list_filter = ("status", "date")


@admin.register(StudentNotification)
class StudentNotificationAdmin(admin.ModelAdmin):
    list_display = ("student", "category", "title", "is_read", "created_at")
    list_filter = ("category", "is_read")
