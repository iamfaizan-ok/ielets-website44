"""Accounts models: custom User, subscription expiry, fair-use caps, and audit log."""

import secrets

from django.contrib.auth.models import AbstractUser
from django.db import models
from django.utils import timezone


class User(AbstractUser):
    class PlanTier(models.TextChoices):
        FREE = "FREE", "Free"
        PRO = "PRO", "Pro"

    class AccountStatus(models.TextChoices):
        ACTIVE = "active", "Active"
        GRADUATED = "graduated", "Graduated"

    email = models.EmailField(unique=True)
    supabase_uid = models.CharField(
        max_length=64, unique=True, null=True, blank=True, db_index=True
    )
    google_sub = models.CharField(
        max_length=64, unique=True, null=True, blank=True, db_index=True
    )
    plan_tier = models.CharField(
        max_length=10, choices=PlanTier.choices, default=PlanTier.FREE
    )
    pro_expires_at = models.DateTimeField(null=True, blank=True)
    ai_credits = models.PositiveIntegerField(default=3)
    daily_ai_count = models.PositiveIntegerField(default=0)
    daily_ai_reset_date = models.DateField(null=True, blank=True)
    target_band = models.DecimalField(max_digits=2, decimal_places=1, default=7.5)
    is_verified = models.BooleanField(default=False)
    is_approved = models.BooleanField(default=True, db_index=True)
    account_status = models.CharField(
        max_length=16,
        choices=AccountStatus.choices,
        default=AccountStatus.ACTIVE,
        db_index=True,
    )
    active_session_id = models.CharField(
        max_length=64, blank=True, default="", db_index=True
    )
    student_code = models.CharField(
        max_length=4, unique=True, null=True, blank=True, db_index=True
    )

    def save(self, *args, **kwargs):
        if not self.student_code and self.account_status != self.AccountStatus.GRADUATED:
            existing = set(
                User.objects.exclude(pk=self.pk)
                .exclude(student_code__isnull=True)
                .values_list("student_code", flat=True)
            )
            for _ in range(200):
                candidate = str(1000 + secrets.randbelow(9000))
                if candidate not in existing:
                    self.student_code = candidate
                    break
        super().save(*args, **kwargs)

    def has_active_pro(self) -> bool:
        if self.plan_tier != self.PlanTier.PRO:
            return False
        if self.pro_expires_at and self.pro_expires_at <= timezone.now():
            return False
        return True

    def has_ai_access(self) -> bool:
        return self.is_active and (self.has_active_pro() or self.ai_credits > 0)

    def __str__(self) -> str:
        return f"{self.username} ({self.plan_tier})"


class UserActivityLog(models.Model):
    class Action(models.TextChoices):
        REGISTER = "REGISTER", "Register"
        EMAIL_VERIFIED = "EMAIL_VERIFIED", "Email Verified"
        LOGIN = "LOGIN", "Login"
        GOOGLE_AUTH = "GOOGLE_AUTH", "Google OAuth"
        PASSWORD_RESET = "PASSWORD_RESET", "Password Reset"
        LOGOUT = "LOGOUT", "Logout"
        SUBMIT_TEST = "SUBMIT_TEST", "Submit Test"
        CREDIT_DEDUCTED = "CREDIT_DEDUCTED", "AI Credit Deducted"
        CREDIT_REFUNDED = "CREDIT_REFUNDED", "AI Credit Refunded"
        AI_EVAL_FAILED = "AI_EVAL_FAILED", "AI Evaluation Failed"
        PLAN_UPGRADED = "PLAN_UPGRADED", "Plan Upgraded"
        EXAM_WARNING = "EXAM_WARNING", "Exam Warning"
        SESSION_RESET = "SESSION_RESET", "Session Reset"
        GRADUATED = "GRADUATED", "Graduated / Alumni"
        RESTORED = "RESTORED", "Restored to Active"
        SHIFT_UPDATED = "SHIFT_UPDATED", "Shift Updated"

    user = models.ForeignKey(
        User, on_delete=models.CASCADE, related_name="activity_logs", db_index=True
    )
    action = models.CharField(max_length=32, choices=Action.choices)
    ip_address = models.GenericIPAddressField(null=True, blank=True)
    metadata = models.JSONField(default=dict, blank=True)
    created_at = models.DateTimeField(auto_now_add=True, db_index=True)

    class Meta:
        ordering = ["-created_at"]
        indexes = [models.Index(fields=["user", "-created_at"])]

    def __str__(self) -> str:
        return f"{self.user_id} · {self.action} @ {self.created_at:%Y-%m-%d %H:%M}"


class EmailOTP(models.Model):
    email = models.EmailField(unique=True, db_index=True)
    otp_hash = models.CharField(max_length=255)
    expires_at = models.DateTimeField()
    attempts = models.PositiveSmallIntegerField(default=0)
    created_at = models.DateTimeField(auto_now=True)

    def __str__(self) -> str:
        return f"OTP({self.email}, attempts={self.attempts})"


def get_client_ip(request) -> str | None:
    if request is None:
        return None
    from django.conf import settings

    trusted = int(getattr(settings, "TRUSTED_PROXY_COUNT", 0) or 0)
    forwarded = request.META.get("HTTP_X_FORWARDED_FOR")
    if trusted > 0 and forwarded:
        hops = [h.strip() for h in forwarded.split(",") if h.strip()]
        if hops:
            return hops[-trusted] if len(hops) >= trusted else hops[0]
    return request.META.get("REMOTE_ADDR")


def log_user_activity(user: User, action: str, request=None, metadata: dict | None = None) -> None:
    UserActivityLog.objects.create(
        user=user,
        action=action,
        ip_address=get_client_ip(request),
        metadata=metadata or {},
    )
