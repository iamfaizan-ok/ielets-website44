from django.db import models

DEFAULT_STANDARD_FEE = 60000


class AdminStudent(models.Model):
    class Status(models.TextChoices):
        ACTIVE = "active", "Active"
        GRADUATED = "graduated", "Graduated"

    name = models.CharField(max_length=150)
    student_id = models.CharField(
        max_length=32, unique=True, null=True, blank=True, db_index=True
    )
    archived_student_id = models.CharField(max_length=32, blank=True, default="", db_index=True)
    linked_user_email = models.EmailField(blank=True, default="")
    course = models.CharField(max_length=100, default="IELTS Academic")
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
