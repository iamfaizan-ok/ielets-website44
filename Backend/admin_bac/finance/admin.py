from django.contrib import admin

from .models import FeePayment


@admin.register(FeePayment)
class FeePaymentAdmin(admin.ModelAdmin):
    list_display = ("student", "amount", "note", "paid_at")
    search_fields = ("student__name", "student__student_id")
