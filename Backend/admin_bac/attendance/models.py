from django.db import models
from django.utils import timezone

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
        indexes = [
            models.Index(fields=["student", "-date"]),
            models.Index(fields=["date", "student"]),
        ]

    def __str__(self) -> str:
        status_label = "Present" if self.is_present else "Absent"
        return f"{self.student.name} ({self.date}): {status_label}"


def default_open_windows() -> list[dict[str, str]]:
    return [{"start": "00:00", "end": "23:59"}]


class AttendanceSettings(models.Model):
    """Singleton configuration for attendance open time slots and message delay."""

    open_windows = models.JSONField(default=default_open_windows)
    message_delay_minutes = models.PositiveSmallIntegerField(default=30)
    updated_at = models.DateTimeField(auto_now=True)

    def is_open_now(self, now_dt=None) -> bool:
        now_hhmm = timezone.localtime(now_dt).strftime("%H:%M")
        for slot in self.open_windows or []:
            start = str(slot.get("start") or "")
            end = str(slot.get("end") or "")
            if start and end and start <= now_hhmm <= end:
                return True
        return False

    @classmethod
    def get_solo(cls) -> "AttendanceSettings":
        obj, _ = cls.objects.get_or_create(
            pk=1,
            defaults={
                "open_windows": default_open_windows(),
                "message_delay_minutes": 30,
            },
        )
        return obj
