from django.db import models

DEFAULT_STANDARD_FEE = 60000


class AdminStudent(models.Model):
    name = models.CharField(max_length=150)
    student_id = models.CharField(max_length=32, unique=True, db_index=True)
    course = models.CharField(max_length=100, default="IELTS Academic")
    standard_fee = models.PositiveIntegerField(default=DEFAULT_STANDARD_FEE)
    start_date = models.DateField(null=True, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["-created_at", "-id"]

    def __str__(self) -> str:
        return f"{self.name} (#{self.student_id})"
