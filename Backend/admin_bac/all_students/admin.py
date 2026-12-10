from django.contrib import admin

from .models import AdminStudent


@admin.register(AdminStudent)
class AdminStudentAdmin(admin.ModelAdmin):
    list_display = ("student_id", "name", "course", "standard_fee", "created_at")
    search_fields = ("student_id", "name", "course")
