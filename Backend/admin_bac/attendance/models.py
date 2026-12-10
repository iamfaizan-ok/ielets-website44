from django.db import models

from admin_bac.all_students.models import AdminStudent


class AttendanceRecord(models.Model):
    student = models.ForeignKey(
        AdminStudent,
        on_delete=models.CASCADE,
        related_name="attendance_records",
    )
    date = models.DateField(db_index=True)
    is_present = models.BooleanField(default=False)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        unique_together = ("student", "date")
        ordering = ["-date", "student_id"]

    def __str__(self) -> str:
        status_label = "Present" if self.is_present else "Absent"
        return f"{self.student.name} ({self.date}): {status_label}"
