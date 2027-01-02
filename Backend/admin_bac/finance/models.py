from django.db import models

from admin_bac.all_students.models import AdminStudent


class FeePayment(models.Model):
    student = models.ForeignKey(
        AdminStudent,
        on_delete=models.CASCADE,
        related_name="payments",
    )
    amount = models.PositiveIntegerField()
    note = models.CharField(max_length=255, blank=True, default="")
    paid_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["-paid_at", "-id"]
        indexes = [
            models.Index(fields=["student", "-paid_at"]),
        ]

    def __str__(self) -> str:
        return f"{self.student.name} - Rs. {self.amount}"
