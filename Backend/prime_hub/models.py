import re
import secrets

from django.contrib.auth.hashers import check_password, make_password
from django.db import IntegrityError, models, transaction


def normalize_whatsapp_number(raw: str | None) -> str:
    if not raw:
        return ""
    digits = re.sub(r"\D+", "", raw)
    if digits.startswith("00"):
        digits = digits[2:]
    if digits.startswith("0") and len(digits) == 11:
        digits = "92" + digits[1:]
    elif digits.startswith("3") and len(digits) == 10:
        digits = "92" + digits
    return digits[:20]


def generate_unique_user_id() -> str:
    """Cryptographically random 4-digit ID (1000-9999) checked inside an atomic block."""
    existing = set(PrimeHubUser.objects.select_for_update().values_list("user_id", flat=True))
    for _ in range(200):
        candidate = str(1000 + secrets.randbelow(9000))
        if candidate not in existing:
            return candidate
    raise RuntimeError("Unable to allocate a unique 4-digit user_id.")


class PrimeHubUser(models.Model):
    class Role(models.TextChoices):
        STUDENT = "student", "Student"
        ADMIN = "admin", "Admin"

    class ApprovalStatus(models.TextChoices):
        PENDING = "pending", "Pending"
        APPROVED = "approved", "Approved"
        REJECTED = "rejected", "Rejected"

    user_id = models.CharField(
        max_length=10, primary_key=True, unique=True, db_index=True
    )
    full_name = models.CharField(max_length=150)
    email = models.EmailField(null=True, blank=True, db_index=True)
    whatsapp_number = models.CharField(max_length=20, blank=True, default="")
    role = models.CharField(max_length=10, choices=Role.choices, default=Role.STUDENT)
    approval_status = models.CharField(
        max_length=12, choices=ApprovalStatus.choices, default=ApprovalStatus.PENDING, db_index=True
    )
    password = models.CharField(max_length=255)
    is_active = models.BooleanField(default=True)
    is_staff = models.BooleanField(default=False)
    is_verified = models.BooleanField(default=False)
    created_at = models.DateTimeField(auto_now_add=True)

    USERNAME_FIELD = "user_id"

    class Meta:
        ordering = ["-created_at"]

    @property
    def is_authenticated(self) -> bool:
        return True

    @property
    def is_anonymous(self) -> bool:
        return False

    def set_password(self, raw_password: str) -> None:
        self.password = make_password(raw_password)

    def check_password(self, raw_password: str) -> bool:
        return check_password(raw_password, self.password)

    @classmethod
    def create_with_unique_id(
        cls,
        *,
        full_name: str,
        raw_password: str,
        email: str | None = None,
        whatsapp_number: str | None = None,
        role: str = Role.STUDENT,
        approval_status: str = ApprovalStatus.PENDING,
        is_staff: bool = False,
        is_verified: bool = True,
    ) -> "PrimeHubUser":
        normalized_wa = normalize_whatsapp_number(whatsapp_number)
        cleaned_email = email.strip().lower() if email and email.strip() else None
        for _ in range(10):
            try:
                with transaction.atomic():
                    uid = generate_unique_user_id()
                    user = cls(
                        user_id=uid,
                        full_name=full_name.strip(),
                        email=cleaned_email,
                        whatsapp_number=normalized_wa,
                        role=role,
                        approval_status=approval_status,
                        is_staff=is_staff,
                        is_verified=is_verified,
                    )
                    user.set_password(raw_password)
                    user.save()
                    return user
            except IntegrityError:
                continue
        raise RuntimeError("Failed to create PrimeHubUser due to ID collision.")

    def __str__(self) -> str:
        return f"{self.full_name} ({self.user_id})"


class FeeInvoice(models.Model):
    class Status(models.TextChoices):
        UNPAID = "unpaid", "Unpaid"
        PARTIAL = "partial", "Partial"
        PAID = "paid", "Paid"

    student = models.ForeignKey(
        PrimeHubUser, on_delete=models.CASCADE, related_name="fee_invoices"
    )
    fee_type = models.CharField(max_length=100, default="Tuition Fee")
    amount = models.PositiveIntegerField()
    paid_amount = models.PositiveIntegerField(default=0)
    due_date = models.DateField()
    status = models.CharField(
        max_length=10, choices=Status.choices, default=Status.UNPAID, db_index=True
    )
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["-created_at"]

    def save(self, *args, **kwargs):
        if self.paid_amount >= self.amount:
            self.status = self.Status.PAID
        elif self.paid_amount > 0:
            self.status = self.Status.PARTIAL
        else:
            self.status = self.Status.UNPAID
        super().save(*args, **kwargs)


class AttendanceRecord(models.Model):
    class Status(models.TextChoices):
        PRESENT = "present", "Present"
        ABSENT = "absent", "Absent"
        LATE = "late", "Late"

    student = models.ForeignKey(
        PrimeHubUser, on_delete=models.CASCADE, related_name="attendance_records"
    )
    date = models.DateField(db_index=True)
    session_name = models.CharField(max_length=100, default="Morning Session")
    status = models.CharField(max_length=10, choices=Status.choices)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["-date", "-created_at"]
        constraints = [
            models.UniqueConstraint(
                fields=["student", "date", "session_name"],
                name="uniq_prime_hub_attendance",
            )
        ]


class StudentNotification(models.Model):
    class Category(models.TextChoices):
        ACCOUNT_APPROVED = "account_approved", "Account Approved"
        FEE_ADDED = "fee_added", "Fee Added"
        FEE_REMINDER = "fee_reminder", "Fee Reminder"
        ABSENT_ALERT = "absent_alert", "Absent Alert"

    student = models.ForeignKey(
        PrimeHubUser, on_delete=models.CASCADE, related_name="notifications"
    )
    category = models.CharField(max_length=24, choices=Category.choices)
    title = models.CharField(max_length=150)
    message = models.TextField()
    is_read = models.BooleanField(default=False, db_index=True)
    dedupe_key = models.CharField(max_length=120, blank=True, default="", db_index=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["-created_at"]
        indexes = [models.Index(fields=["student", "is_read"])]
