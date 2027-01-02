from django.conf import settings
from django.db import models
from django.db.models.signals import post_save
from django.dispatch import receiver

DEFAULT_STANDARD_FEE = 60000


class AdminStudent(models.Model):
    class Status(models.TextChoices):
        ACTIVE = "active", "Active"
        GRADUATED = "graduated", "Graduated"

    class Shift(models.TextChoices):
        MORNING = "Morning", "Morning"
        EVENING = "Evening", "Evening"

    name = models.CharField(max_length=150)
    student_id = models.CharField(
        max_length=32, unique=True, null=True, blank=True, db_index=True
    )
    archived_student_id = models.CharField(max_length=32, blank=True, default="", db_index=True)
    linked_user_email = models.EmailField(blank=True, default="")
    course = models.CharField(max_length=100, default="IELTS Academic")
    shift = models.CharField(
        max_length=16, choices=Shift.choices, default=Shift.MORNING, db_index=True
    )
    standard_fee = models.PositiveIntegerField(default=DEFAULT_STANDARD_FEE)
    status = models.CharField(
        max_length=16, choices=Status.choices, default=Status.ACTIVE, db_index=True
    )
    start_date = models.DateField(null=True, blank=True)
    enrolled_at = models.DateField(null=True, blank=True, db_index=True)
    graduated_at = models.DateField(null=True, blank=True, db_index=True)
    graduation_notes = models.CharField(max_length=500, blank=True, default="")
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["-created_at", "-id"]
        indexes = [
            models.Index(fields=["status", "shift", "-created_at"]),
            models.Index(fields=["status", "-graduated_at"]),
        ]

    def save(self, *args, **kwargs):
        if not self.enrolled_at:
            self.enrolled_at = self.start_date or (
                self.created_at.date() if self.created_at else None
            )
        super().save(*args, **kwargs)

    @property
    def display_student_id(self) -> str:
        return self.student_id or self.archived_student_id or ""

    def __str__(self) -> str:
        return f"{self.name} (#{self.display_student_id})"


@receiver(post_save, sender=settings.AUTH_USER_MODEL)
def sync_approved_user_to_admin_student(sender, instance, **kwargs):
    """Ensure every active, verified, approved student User has an AdminStudent record."""
    if (
        not instance.is_active
        or not instance.is_verified
        or not instance.is_approved
        or instance.is_staff
        or instance.is_superuser
        or getattr(instance, "account_status", "active") != "active"
        or not instance.student_code
    ):
        return

    full_name = f"{instance.first_name} {instance.last_name}".strip() or instance.username
    AdminStudent.objects.get_or_create(
        student_id=instance.student_code,
        defaults={
            "name": full_name[:150],
            "linked_user_email": instance.email or "",
            "course": "IELTS",
            "standard_fee": DEFAULT_STANDARD_FEE,
            "status": AdminStudent.Status.ACTIVE,
        },
    )
