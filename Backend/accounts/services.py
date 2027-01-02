"""Atomic eligibility, credit-locking, refund, Google user provisioning, and 4-digit Gmail OTP engine."""

from concurrent.futures import ThreadPoolExecutor
from datetime import timedelta
from email.utils import parseaddr
from html import escape
import logging
import os
import secrets
import smtplib
import sys
import threading

import requests

from django.conf import settings
from django.contrib.auth import get_user_model
from django.contrib.auth.hashers import make_password
from django.contrib.auth.password_validation import validate_password
from django.core.exceptions import ValidationError as DjangoValidationError
from django.core.mail import EmailMultiAlternatives
from django.db import close_old_connections, transaction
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
    if user.email and user.student_code:
        dispatch_email_async(
            send_student_id_email, user.email, user.student_code, f"{first_name} {last_name}".strip()
        )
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


_EMAIL_EXECUTOR = ThreadPoolExecutor(max_workers=4, thread_name_prefix="prime-email")
_EMAIL_SEMAPHORE = threading.BoundedSemaphore(64)


def dispatch_email_async(fn, *args, **kwargs) -> None:
    """Runs SMTP dispatch in a bounded background executor (synchronous during tests)."""
    if (
        "test" in sys.argv
        or settings.EMAIL_BACKEND == "django.core.mail.backends.locmem.EmailBackend"
    ):
        fn(*args, **kwargs)
        return

    if not _EMAIL_SEMAPHORE.acquire(blocking=False):
        logger.warning("Email executor queue full; dropping non-critical background email.")
        return

    def _runner():
        fn_name = getattr(fn, "__qualname__", repr(fn))
        try:
            result = fn(*args, **kwargs)
            logger.info("Background email dispatch succeeded (%s -> %s).", fn_name, result)
        except Exception as exc:
            logger.exception(
                "Background email dispatch failed (%s, %s: %s).",
                fn_name,
                type(exc).__name__,
                exc,
            )
        finally:
            close_old_connections()
            _EMAIL_SEMAPHORE.release()

    _EMAIL_EXECUTOR.submit(_runner)


def _get_http_email_provider() -> tuple[str, str] | None:
    if (
        "test" in sys.argv
        or settings.EMAIL_BACKEND == "django.core.mail.backends.locmem.EmailBackend"
    ):
        return None
    if brevo_key := os.getenv("BREVO_API_KEY", "").strip():
        return ("brevo", brevo_key)
    if resend_key := os.getenv("RESEND_API_KEY", "").strip():
        return ("resend", resend_key)
    return None


def _is_email_configured() -> bool:
    if _get_http_email_provider() is not None:
        return True
    if settings.EMAIL_BACKEND == "django.core.mail.backends.smtp.EmailBackend":
        return bool(settings.EMAIL_HOST_USER and settings.EMAIL_HOST_PASSWORD)
    return True


def _send_email_message(
    to_email: str,
    subject: str,
    text_body: str,
    html_body: str,
    reply_to: str | None = None,
) -> int:
    provider = _get_http_email_provider()
    if provider is not None:
        name, api_key = provider
        sender_name, sender_email = parseaddr(settings.DEFAULT_FROM_EMAIL)
        sender_email = sender_email or settings.EMAIL_HOST_USER or "noreply@bandora.local"
        sender_name = sender_name or "Bandora IELTS"

        if name == "brevo":
            payload: dict = {
                "sender": {"name": sender_name, "email": sender_email},
                "to": [{"email": to_email}],
                "subject": subject,
                "textContent": text_body,
                "htmlContent": html_body,
            }
            if reply_to:
                payload["replyTo"] = {"email": reply_to}
            resp = requests.post(
                "https://api.brevo.com/v3/smtp/email",
                json=payload,
                headers={"api-key": api_key, "Accept": "application/json"},
                timeout=settings.EMAIL_TIMEOUT,
            )
        else:
            payload = {
                "from": f"{sender_name} <{sender_email}>",
                "to": [to_email],
                "subject": subject,
                "text": text_body,
                "html": html_body,
            }
            if reply_to:
                payload["reply_to"] = reply_to
            resp = requests.post(
                "https://api.resend.com/emails",
                json=payload,
                headers={"Authorization": f"Bearer {api_key}"},
                timeout=settings.EMAIL_TIMEOUT,
            )

        if resp.status_code >= 400:
            raise RuntimeError(f"{name} API returned {resp.status_code}: {resp.text[:300]}")
        return 1

    msg = EmailMultiAlternatives(
        subject=subject,
        body=text_body,
        from_email=settings.DEFAULT_FROM_EMAIL,
        to=[to_email],
        reply_to=[reply_to] if reply_to else None,
    )
    msg.attach_alternative(html_body, "text/html")
    return msg.send(fail_silently=False)


def issue_and_send_email_otp(email: str, full_name: str = "") -> None:
    """Generates a cryptographically secure 4-digit OTP, stores its hash, and emails it via HTTPS API or SMTP."""
    if not _is_email_configured():
        raise EmailNotConfiguredError(
            "Email delivery is not configured (set BREVO_API_KEY / RESEND_API_KEY or SMTP credentials)."
        )

    code = f"{secrets.randbelow(9000) + 1000}"
    EmailOTP.objects.update_or_create(
        email=email,
        defaults={
            "otp_hash": make_password(code),
            "expires_at": timezone.now() + timedelta(minutes=10),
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

    display_name = full_name.strip() or "Student"
    safe_name = escape(display_name)
    subject = "Your Bandora IELTS Email Verification Code"
    text_body = (
        f"Hi {display_name},\n\n"
        f"Use this 4-digit code to verify your email address: {code}\n\n"
        "This verification code is for confirming your email and expires in 10 minutes.\n"
        "After you verify your email, we will send your 4-digit Account ID to this same email address for signing in.\n\n"
        "If you did not request this, you can ignore this email."
    )
    html_body = (
        "<div style='font-family:sans-serif;max-width:460px;margin:0 auto;padding:24px;"
        "border:1px solid #e6e1d6;border-radius:16px;background:#faf8f4;'>"
        "<h2 style='color:#991623;margin:0 0 8px;'>Verify Your Email Address</h2>"
        f"<p style='color:#334155;font-size:14px;margin:0 0 14px;'>Hi {safe_name},</p>"
        "<p style='color:#334155;font-size:14px;margin:0 0 16px;'>"
        "Use this 4-digit code to verify your email address:</p>"
        f"<div style='font-size:32px;font-weight:700;letter-spacing:10px;color:#991623;"
        f"background:#ffffff;border:1px solid #e6e1d6;border-radius:12px;padding:14px;"
        f"text-align:center;'>{code}</div>"
        "<p style='color:#475569;font-size:13px;margin:16px 0 8px;'>"
        "This verification code is for confirming your email and expires in 10 minutes. "
        "After you verify your email, we will send your 4-digit Account ID to this same email address for signing in.</p>"
        "<p style='color:#64748b;font-size:12px;margin:8px 0 0;'>"
        "If you did not request this, you can ignore this email.</p>"
        "</div>"
    )
    def _send_otp_email():
        res = _send_email_message(
            to_email=email,
            subject=subject,
            text_body=text_body,
            html_body=html_body,
        )
        logger.info(
            "OTP email dispatched (to=%s, subject=%r, result=%s).",
            _mask_email(email),
            subject,
            res,
        )
        return res

    dispatch_email_async(_send_otp_email)


def send_student_id_email(email: str, student_code: str, full_name: str = "") -> bool:
    """Emails the newly verified user's permanent 4-digit Account ID."""
    if not email or not student_code:
        logger.error("Cannot send Account ID email: missing email or student_code.")
        return False
    if not _is_email_configured():
        logger.error("Cannot send Account ID email to %s: email credentials missing.", _mask_email(email))
        return False

    display_name = full_name.strip() or "Student"
    safe_name = escape(display_name)
    safe_code = escape(student_code)
    subject = "Your Prime IELTS Account ID"
    text_body = (
        f"Hi {display_name},\n\n"
        "Thank you for confirming your email address.\n\n"
        f"Your 4-digit Account ID is: {student_code}\n\n"
        "Please keep this Account ID for signing in to your Prime IELTS College student portal.\n\n"
        "If you did not create this account, you can ignore this email."
    )
    html_body = (
        "<div style='font-family:sans-serif;max-width:460px;margin:0 auto;padding:24px;"
        "border:1px solid #e6e1d6;border-radius:16px;background:#faf8f4;'>"
        "<h2 style='color:#991623;margin:0 0 8px;'>Your Prime IELTS Account ID</h2>"
        f"<p style='color:#334155;font-size:14px;margin:0 0 12px;'>Hi {safe_name},</p>"
        "<p style='color:#334155;font-size:14px;margin:0 0 16px;'>"
        "Thank you for confirming your email address. Your 4-digit Account ID is:</p>"
        f"<div style='font-size:32px;font-weight:700;letter-spacing:10px;color:#991623;"
        f"background:#ffffff;border:1px solid #e6e1d6;border-radius:12px;padding:14px;"
        f"text-align:center;'>{safe_code}</div>"
        "<p style='color:#475569;font-size:13px;margin:16px 0 8px;'>"
        "Please keep this Account ID for signing in to your Prime IELTS College student portal.</p>"
        "<p style='color:#64748b;font-size:12px;margin:8px 0 0;'>"
        "If you did not create this account, you can ignore this email.</p>"
        "</div>"
    )
    _send_email_message(
        to_email=email,
        subject=subject,
        text_body=text_body,
        html_body=html_body,
        reply_to=settings.EMAIL_HOST_USER or None,
    )
    logger.info("Dispatched Permanent 4-Digit Account ID email to %s", _mask_email(email))
    return True


def send_account_approved_email(email: str, student_code: str = "", full_name: str = "") -> bool:
    """Notifies a user via email that an administrator has approved their account."""
    if not email:
        logger.error("Cannot send account approval email: missing email.")
        return False
    if not _is_email_configured():
        logger.error("Cannot send account approval email to %s: email credentials missing.", _mask_email(email))
        return False

    display_name = full_name.strip() or "Student"
    safe_name = escape(display_name)
    subject = "Your Bandora IELTS Account Has Been Approved"
    id_line = (
        f"You can now log in using your 4-digit Account ID ({student_code}) and password.\n\n"
        if student_code
        else "You can now log in using your account credentials.\n\n"
    )
    text_body = (
        f"Hi {display_name},\n\n"
        "Good news! Your Bandora IELTS account has been approved by an administrator.\n\n"
        f"{id_line}"
        "Welcome to Prime IELTS College."
    )
    id_html = (
        f"<p style='color:#334155;font-size:14px;margin:0 0 16px;'>"
        f"You can now log in using your 4-digit Account ID (<strong>{escape(student_code)}</strong>) and password.</p>"
        if student_code
        else "<p style='color:#334155;font-size:14px;margin:0 0 16px;'>You can now log in using your account credentials.</p>"
    )
    html_body = (
        "<div style='font-family:sans-serif;max-width:460px;margin:0 auto;padding:24px;"
        "border:1px solid #e6e1d6;border-radius:16px;background:#faf8f4;'>"
        "<h2 style='color:#991623;margin:0 0 8px;'>Account Approved</h2>"
        f"<p style='color:#334155;font-size:14px;margin:0 0 12px;'>Hi {safe_name},</p>"
        "<p style='color:#334155;font-size:14px;margin:0 0 14px;'>"
        "Good news! Your Bandora IELTS account has been approved by an administrator.</p>"
        f"{id_html}"
        "<p style='color:#64748b;font-size:12px;margin:0;'>Welcome to Prime IELTS College.</p>"
        "</div>"
    )
    _send_email_message(
        to_email=email,
        subject=subject,
        text_body=text_body,
        html_body=html_body,
    )
    logger.info("Dispatched account approval email to %s", _mask_email(email))
    return True


def send_contact_inquiry_email(name: str, sender_email: str, message: str) -> int:
    """Deliver a student 'Let's Connect' inquiry to the configured college inbox."""
    recipient = (
        getattr(settings, "CONTACT_RECIPIENT_EMAIL", "") or "fa4756309@gmail.com"
    ).strip()
    safe_name = escape(name.strip())
    safe_email = escape(sender_email.strip())
    safe_message = escape(message.strip()).replace("\n", "<br/>")
    subject = f"Prime IELTS College Inquiry from {name.strip()}"
    text_body = (
        f"New inquiry from Prime IELTS College (Let's Connect)\n\n"
        f"Name: {name.strip()}\n"
        f"Email: {sender_email.strip()}\n\n"
        f"Message:\n{message.strip()}\n"
    )
    html_body = (
        "<div style='font-family:sans-serif;max-width:520px;margin:0 auto;padding:24px;"
        "border:1px solid #e6e1d6;border-radius:16px;background:#faf8f4;'>"
        "<h2 style='color:#991623;margin:0 0 12px;'>New Let's Connect Inquiry</h2>"
        f"<p style='color:#0f172a;font-size:14px;margin:0 0 6px;'><strong>Name:</strong> {safe_name}</p>"
        f"<p style='color:#0f172a;font-size:14px;margin:0 0 12px;'><strong>Email:</strong> {safe_email}</p>"
        "<div style='padding:12px 14px;border-radius:10px;background:#ffffff;border:1px solid #e2e8f0;color:#334155;font-size:14px;line-height:1.5;'>"
        f"{safe_message}"
        "</div>"
        "</div>"
    )
    res = _send_email_message(
        to_email=recipient,
        subject=subject,
        text_body=text_body,
        html_body=html_body,
        reply_to=sender_email.strip(),
    )
    logger.info("Dispatched contact inquiry email from %s", _mask_email(sender_email))
    return res
