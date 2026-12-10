from django.contrib import admin

from .models import AttendanceRecord


@admin.register(AttendanceRecord)
class AttendanceRecordAdmin(admin.ModelAdmin):
    list_display = ("student", "date", "is_present", "updated_at")
    list_filter = ("date", "is_present")
    search_fields = ("student__name", "student__student_id")
