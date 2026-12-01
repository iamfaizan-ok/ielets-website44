"""Atomic eligibility, credit-locking, refund, Google user provisioning, and 4-digit Gmail OTP engine."""

from datetime import timedelta
import logging
import secrets
import smtplib

from django.conf import settings
from django.contrib.auth import get_user_model
from django.contrib.auth.hashers import make_password
from django.contrib.auth.password_validation import validate_password
from django.core.exceptions import ValidationError as DjangoValidationError
from django.core.mail import EmailMultiAlternatives
from django.db import transaction
from django.db.models import F
from django.utils import timezone
from rest_framework import status
from rest_framework.exceptions import APIException

from .models import EmailOTP, UserActivityLog, log_user_activity

User = get_user_model()
PRO_DAILY_FAIR_USE_CAP = 50
logger = logging.getLogger(__name__)


def _mask_email(email: str) -> str:
    local, _, domain = email.partition("@")
    if not local or not domain:
        return email
    return f"{local[:3]}***@{domain}"


def validate_balanced_password(password: str, user=None) -> None:
    """Enforces uppercase + lowercase + digit/special alongside Django's configured validators."""
    has_upper = any(c.isupper() for c in password)
    has_lower = any(c.islower() for c in password)
    has_digit_or_special = any(c.isdigit() or not c.isalnum() for c in password)
    if not (has_upper and has_lower and has_digit_or_special):
        raise DjangoValidationError(
            "Password must include at least one uppercase letter, one lowercase letter, and one number or special character."
        )
    validate_password(password, user)


def get_or_create_google_user(id_info: dict) -> User:
    """Finds or provisions a verified User from a validated Google ID token payload."""
    google_sub = id_info["sub"]
    email = id_info["email"].strip().lower()
    first_name = id_info.get("given_name", "")[:150]
    last_name = id_info.get("family_name", "")[:150]

    user = User.objects.filter(google_sub=google_sub).first()
    if user is not None:
        return user

    user = User.objects.filter(email=email).first()
    if user is not None:
        if not user.is_active:
            return user
        if not user.is_verified:
            user.is_verified = True
        user.google_sub = google_sub
        user.save(update_fields=["google_sub", "is_verified"])
        return user

    base = email.split("@")[0][:120]
    username = base
    idx = 1
    while User.objects.filter(username=username).exists():
        username = f"{base}_{idx}"
        idx += 1
    user = User(
        username=username,
        email=email,
        first_name=first_name,
        last_name=last_name,
        google_sub=google_sub,
        is_verified=True,
        is_active=True,
    )
    user.set_unusable_password()
    user.save()
    return user


class PaymentRequiredException(APIException):
    status_code = status.HTTP_402_PAYMENT_REQUIRED
    default_detail = "Insufficient AI credits. Upgrade to Pro or add credits to continue."
    default_code = "payment_required"


def verify_and_deduct_ai_credit(user, request=None, metadata: dict | None = None) -> bool:
    """
    Atomically locks the user row (SELECT FOR UPDATE) to prevent concurrent credit race conditions.
    Returns True if an AI credit was deducted (FREE user), False if covered by active PRO plan.
    """
    today = timezone.now().date()

    with transaction.atomic():
        locked = User.objects.select_for_update().get(pk=user.pk)
        if not locked.is_active:
            raise PermissionError("Account is suspended.")

        # Reset daily fair-use counter on new UTC day
        if locked.daily_ai_reset_date != today:
            locked.daily_ai_count = 0
            locked.daily_ai_reset_date = today
            locked.save(update_fields=["daily_ai_count", "daily_ai_reset_date"])

        if locked.has_active_pro():
            if locked.daily_ai_count >= PRO_DAILY_FAIR_USE_CAP:
                raise PaymentRequiredException("Daily fair-use AI evaluation cap reached.")
            locked.daily_ai_count = F("daily_ai_count") + 1
            locked.save(update_fields=["daily_ai_count"])
            return False

        if locked.ai_credits <= 0:
            raise PaymentRequiredException()

        locked.ai_credits = F("ai_credits") - 1
        locked.daily_ai_count = F("daily_ai_count") + 1
        locked.save(update_fields=["ai_credits", "daily_ai_count"])

    user.refresh_from_db(fields=["ai_credits", "daily_ai_count"])
    log_user_activity(user, UserActivityLog.Action.CREDIT_DEDUCTED, request, metadata)
    return True


def refund_ai_credit(user_id: int, metadata: dict | None = None) -> None:
    """Atomically refunds 1 AI credit when an upstream AI evaluation fails."""
    with transaction.atomic():
        locked = User.objects.select_for_update().get(pk=user_id)
        if not locked.has_active_pro():
            locked.ai_credits = F("ai_credits") + 1
            locked.save(update_fields=["ai_credits"])
            log_user_activity(locked, UserActivityLog.Action.CREDIT_REFUNDED, None, metadata)


class EmailNotConfiguredError(smtplib.SMTPException):
    """Raised when Gmail SMTP credentials are missing on the server."""


def issue_and_send_email_otp(email: str) -> None:
    """Generates a cryptographically secure 4-digit OTP, stores its hash, and emails it via SMTP."""
    if settings.EMAIL_BACKEND == "django.core.mail.backends.smtp.EmailBackend" and (
        not settings.EMAIL_HOST_USER or not settings.EMAIL_HOST_PASSWORD
    ):
        raise EmailNotConfiguredError(
            "Gmail SMTP credentials (EMAIL_HOST_USER / EMAIL_HOST_PASSWORD) are not configured in Backend/.env."
        )

    code = f"{secrets.randbelow(9000) + 1000}"
    EmailOTP.objects.update_or_create(
        email=email,
        defaults={
            "otp_hash": make_password(code),
            "expires_at": timezone.now() + timedelta(minutes=5),
            "attempts": 0,
        },
    )

    if settings.DEBUG:
        logger.info(
            "Dispatching 4-digit OTP via %s:%s to %s",
            settings.EMAIL_HOST,
            settings.EMAIL_PORT,
            _mask_email(email),
        )

    subject = "Your Bandora IELTS 4-Digit Verification Code"
    text_body = (
        f"Your Bandora verification code is: {code}\n\n"
        "This code expires in 5 minutes. If you did not request this, ignore this email."
    )
    html_body = (
        "<div style='font-family:sans-serif;max-width:420px;margin:0 auto;padding:24px;"
        "border:1px solid #e6e1d6;border-radius:16px;background:#faf8f4;'>"
        "<h2 style='color:#113b30;margin:0 0 8px;'>Verify your Bandora account</h2>"
        "<p style='color:#5e6b66;font-size:14px;margin:0 0 20px;'>"
        "Enter this 4-digit code to unlock your IELTS practice tests and lessons:</p>"
        f"<div style='font-size:32px;font-weight:700;letter-spacing:10px;color:#113b30;"
        f"background:#ffffff;border:1px solid #e6e1d6;border-radius:12px;padding:14px;"
        f"text-align:center;'>{code}</div>"
        "<p style='color:#5e6b66;font-size:12px;margin:16px 0 0;'>Expires in 5 minutes.</p>"
        "</div>"
    )
    msg = EmailMultiAlternatives(
        subject=subject,
        body=text_body,
        from_email=settings.DEFAULT_FROM_EMAIL,
        to=[email],
    )
    msg.attach_alternative(html_body, "text/html")
    msg.send(fail_silently=False)
