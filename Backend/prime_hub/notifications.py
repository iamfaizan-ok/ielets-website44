from datetime import timedelta
import logging
import threading

from django.conf import settings
from django.core.mail import send_mail
from django.utils import timezone

from .models import FeeInvoice, PrimeHubUser, StudentNotification

logger = logging.getLogger(__name__)


def _dispatch_external_notification(student: PrimeHubUser, title: str, message: str) -> None:
    """Non-blocking background dispatch hook for optional email / WhatsApp."""
    def _send():
        if student.email and settings.EMAIL_HOST_USER:
            try:
                send_mail(
                    subject=f"Prime Hub: {title}",
                    message=message,
                    from_email=settings.DEFAULT_FROM_EMAIL,
                    recipient_list=[student.email],
                    fail_silently=True,
                )
            except Exception as exc:  # pragma: no cover - best-effort async hook
                logger.warning("Prime Hub email dispatch skipped: %s", exc)

    threading.Thread(target=_send, daemon=True).start()


def create_notification(
    student: PrimeHubUser,
    category: str,
    title: str,
    message: str,
    dedupe_key: str = "",
) -> StudentNotification | None:
    if dedupe_key:
        cutoff = timezone.now() - timedelta(hours=24)
        if StudentNotification.objects.filter(
            student=student, dedupe_key=dedupe_key, created_at__gte=cutoff
        ).exists():
            return None

    notif = StudentNotification.objects.create(
        student=student,
        category=category,
        title=title,
        message=message,
        dedupe_key=dedupe_key,
    )
    _dispatch_external_notification(student, title, message)
    return notif


def maybe_create_fee_reminder(student: PrimeHubUser) -> StudentNotification | None:
    if student.approval_status != PrimeHubUser.ApprovalStatus.APPROVED:
        return None
    unpaid = student.fee_invoices.exclude(status=FeeInvoice.Status.PAID).order_by("due_date")
    if not unpaid.exists():
        return None

    total_due = sum(max(0, inv.amount - inv.paid_amount) for inv in unpaid)
    earliest = unpaid.first()
    today_str = timezone.localdate().isoformat()
    return create_notification(
        student=student,
        category=StudentNotification.Category.FEE_REMINDER,
        title="Fee Payment Reminder",
        message=(
            f"You have PKR {total_due:,} in pending fees "
            f"(next due on {earliest.due_date.isoformat()})."
        ),
        dedupe_key=f"fee_reminder:{student.user_id}:{today_str}",
    )
