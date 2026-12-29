from datetime import date as dt_date
import logging
import re

from django.contrib.auth.hashers import check_password
from django.db import IntegrityError, transaction
from django.utils import timezone
from rest_framework import status
from rest_framework.permissions import AllowAny
from rest_framework.response import Response
from rest_framework.views import APIView

from accounts.models import EmailOTP
from accounts.permissions import AuthIPRateThrottle
from accounts.services import (
    dispatch_email_async,
    issue_and_send_email_otp,
    send_student_id_email,
)

from .authentication import (
    IsPrimeHubAdmin,
    IsPrimeHubAuthenticated,
    IsPrimeHubStudent,
    PrimeHubJWTAuthentication,
    clear_failed_logins,
    decode_prime_hub_token,
    get_client_ip,
    is_login_locked,
    issue_prime_hub_tokens,
    record_failed_login,
    revoke_prime_hub_token,
)
from .models import AttendanceRecord, FeeInvoice, PrimeHubUser, StudentNotification
from .notifications import create_notification, maybe_create_fee_reminder
from .serializers import (
    AttendanceRecordSerializer,
    FeeInvoiceSerializer,
    PrimeHubUserSerializer,
    StudentNotificationSerializer,
)

FOUR_DIGIT_RE = re.compile(r"^\d{4}$")
OTP_EXPIRY_MINUTES = 10
OTP_MAX_ATTEMPTS = 5
OTP_RESEND_COOLDOWN_SECONDS = 60
logger = logging.getLogger(__name__)


def _send_prime_hub_otp(email: str, full_name: str = "") -> None:
    issue_and_send_email_otp(email, full_name=full_name)


def _validate_strong_password(password: str) -> str | None:
    if len(password) < 8:
        return "Password must be at least 8 characters long."
    if not re.search(r"[A-Za-z]", password) or not re.search(r"\d", password):
        return "Password must include both letters and numbers."
    return None


class PrimeHubSignupView(APIView):
    authentication_classes = []
    permission_classes = [AllowAny]
    throttle_classes = [AuthIPRateThrottle]

    def post(self, request):
        first_name = (request.data.get("first_name") or "").strip()
        last_name = (request.data.get("last_name") or "").strip()
        full_name = (request.data.get("full_name") or f"{first_name} {last_name}").strip()
        email = (request.data.get("email") or "").strip().lower()
        whatsapp_number = (request.data.get("whatsapp_number") or "").strip()
        password = request.data.get("password") or ""
        confirm_password = request.data.get("confirm_password") or ""

        if len(full_name) < 2:
            return Response(
                {"detail": "First and last name are required."},
                status=status.HTTP_400_BAD_REQUEST,
            )
        if not email or "@" not in email:
            return Response(
                {"detail": "A valid email address is required."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        pw_error = _validate_strong_password(password)
        if pw_error:
            return Response({"detail": pw_error}, status=status.HTTP_400_BAD_REQUEST)

        if password != confirm_password:
            return Response(
                {"detail": "Passwords do not match."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        existing = PrimeHubUser.objects.filter(email__iexact=email).first()
        if existing is not None:
            return Response(
                {"detail": "An account with this email already exists. Please log in or verify your email."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        try:
            with transaction.atomic():
                PrimeHubUser.create_with_unique_id(
                    full_name=full_name,
                    raw_password=password,
                    email=email,
                    whatsapp_number=whatsapp_number,
                    role=PrimeHubUser.Role.STUDENT,
                    approval_status=PrimeHubUser.ApprovalStatus.PENDING,
                    is_verified=False,
                )
        except IntegrityError:
            return Response(
                {"detail": "An account with this email already exists. Please log in or verify your email."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        _send_prime_hub_otp(email, full_name=full_name)
        return Response(
            {
                "needs_verification": True,
                "email": email,
                "message": "A 4-digit verification code has been sent to your email.",
            },
            status=status.HTTP_201_CREATED,
        )


class PrimeHubVerifyOtpView(APIView):
    authentication_classes = []
    permission_classes = [AllowAny]
    throttle_classes = [AuthIPRateThrottle]

    def post(self, request):
        email = (request.data.get("email") or "").strip().lower()
        otp = (request.data.get("otp") or "").strip()

        if not email or not FOUR_DIGIT_RE.match(otp):
            return Response(
                {"detail": "Valid email and 4-digit verification code are required."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        record = EmailOTP.objects.filter(email=email).first()
        if not record or record.attempts >= OTP_MAX_ATTEMPTS or timezone.now() > record.expires_at:
            if record:
                record.delete()
            return Response(
                {"detail": "Verification code is invalid or expired. Please request a new code."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        if not check_password(otp, record.otp_hash):
            record.attempts += 1
            record.save(update_fields=["attempts"])
            return Response(
                {"detail": "Incorrect verification code."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        user = PrimeHubUser.objects.filter(email__iexact=email).first()
        if user is None:
            return Response(
                {"detail": "Account not found."},
                status=status.HTTP_404_NOT_FOUND,
            )

        verified_email = email or (user.email or "").strip().lower()
        with transaction.atomic():
            was_already_verified = user.is_verified
            user.is_verified = True
            update_fields = ["is_verified"]
            if verified_email and user.email != verified_email:
                user.email = verified_email
                update_fields.append("email")
            user.save(update_fields=update_fields)
            record.delete()
            if not was_already_verified and verified_email:
                transaction.on_commit(
                    lambda: dispatch_email_async(
                        send_student_id_email,
                        verified_email,
                        user.user_id,
                        user.full_name,
                    )
                )

        tokens = issue_prime_hub_tokens(user)
        return Response(
            {
                "user_id": user.user_id,
                "user": PrimeHubUserSerializer(user).data,
                **tokens,
            },
            status=status.HTTP_200_OK,
        )


class PrimeHubResendOtpView(APIView):
    authentication_classes = []
    permission_classes = [AllowAny]
    throttle_classes = [AuthIPRateThrottle]

    def post(self, request):
        email = (request.data.get("email") or "").strip().lower()
        if not email or "@" not in email:
            return Response(
                {"detail": "A valid email address is required."},
                status=status.HTTP_400_BAD_REQUEST,
            )
        user = PrimeHubUser.objects.filter(email__iexact=email, is_verified=False).first()
        if user is None:
            return Response(
                {"detail": "If an unverified account exists, a code has been sent."},
                status=status.HTTP_200_OK,
            )

        existing = EmailOTP.objects.filter(email=email).first()
        if existing and (timezone.now() - existing.created_at).total_seconds() < OTP_RESEND_COOLDOWN_SECONDS:
            return Response(
                {"detail": "Please wait 60 seconds before requesting another code."},
                status=status.HTTP_429_TOO_MANY_REQUESTS,
            )

        _send_prime_hub_otp(email, full_name=user.full_name)
        return Response(
            {"detail": "Verification code resent to your email."},
            status=status.HTTP_200_OK,
        )


class PrimeHubLoginView(APIView):
    authentication_classes = []
    permission_classes = [AllowAny]
    throttle_classes = [AuthIPRateThrottle]

    def post(self, request):
        user_id = (request.data.get("user_id") or "").strip()
        password = request.data.get("password") or ""
        role = (request.data.get("role") or "student").strip().lower()

        if not FOUR_DIGIT_RE.match(user_id):
            return Response(
                {"detail": "User ID must be a 4-digit number (e.g., 4829)."},
                status=status.HTTP_400_BAD_REQUEST,
            )
        if not password:
            return Response(
                {"detail": "Password is required."},
                status=status.HTTP_400_BAD_REQUEST,
            )
        if role not in (PrimeHubUser.Role.STUDENT, PrimeHubUser.Role.ADMIN):
            return Response(
                {"detail": "Invalid role selected."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        ip = get_client_ip(request)
        if is_login_locked(user_id, ip):
            return Response(
                {
                    "detail": "Too many failed login attempts. Please wait 15 minutes before trying again."
                },
                status=status.HTTP_429_TOO_MANY_REQUESTS,
            )

        user = PrimeHubUser.objects.filter(user_id=user_id).first()
        if user is None or not user.check_password(password):
            record_failed_login(user_id, ip)
            return Response(
                {"detail": "Invalid 4-digit User ID or password."},
                status=status.HTTP_401_UNAUTHORIZED,
            )

        if not user.is_active:
            return Response(
                {"detail": "This account has been deactivated."},
                status=status.HTTP_403_FORBIDDEN,
            )

        if not user.is_verified:
            return Response(
                {
                    "detail": "Please confirm your email first.",
                    "needs_verification": True,
                    "email": user.email or "",
                },
                status=status.HTTP_403_FORBIDDEN,
            )

        if user.role != role:
            record_failed_login(user_id, ip)
            return Response(
                {"detail": f"This 4-digit ID belongs to a {user.role} account, not {role}."},
                status=status.HTTP_403_FORBIDDEN,
            )

        clear_failed_logins(user_id, ip)
        if user.role == PrimeHubUser.Role.STUDENT:
            maybe_create_fee_reminder(user)

        tokens = issue_prime_hub_tokens(user)
        return Response(
            {
                "user": PrimeHubUserSerializer(user).data,
                **tokens,
            },
            status=status.HTTP_200_OK,
        )


class PrimeHubRefreshView(APIView):
    authentication_classes = []
    permission_classes = [AllowAny]
    throttle_classes = [AuthIPRateThrottle]

    def post(self, request):
        raw_refresh = (request.data.get("refresh") or "").strip()
        if not raw_refresh:
            return Response(
                {"detail": "Refresh token is required."},
                status=status.HTTP_400_BAD_REQUEST,
            )
        payload = decode_prime_hub_token(raw_refresh, "prime_hub_refresh")
        user = PrimeHubUser.objects.filter(user_id=payload.get("sub")).first()
        if user is None or not user.is_active:
            return Response(
                {"detail": "Account not found or inactive."},
                status=status.HTTP_401_UNAUTHORIZED,
            )
        revoke_prime_hub_token(raw_refresh)
        return Response(issue_prime_hub_tokens(user), status=status.HTTP_200_OK)


class PrimeHubLogoutView(APIView):
    authentication_classes = [PrimeHubJWTAuthentication]
    permission_classes = [AllowAny]
    throttle_classes = [AuthIPRateThrottle]

    def post(self, request):
        auth_header = request.META.get("HTTP_AUTHORIZATION", "")
        if auth_header.startswith("Bearer "):
            revoke_prime_hub_token(auth_header.split(" ", 1)[1].strip())
        refresh = (request.data.get("refresh") or "").strip()
        if refresh:
            revoke_prime_hub_token(refresh)
        return Response({"detail": "Signed out."}, status=status.HTTP_200_OK)


class PrimeHubMeView(APIView):
    authentication_classes = [PrimeHubJWTAuthentication]
    permission_classes = [IsPrimeHubAuthenticated]

    def get(self, request):
        return Response(PrimeHubUserSerializer(request.user).data)


class AdminStudentListView(APIView):
    authentication_classes = [PrimeHubJWTAuthentication]
    permission_classes = [IsPrimeHubAdmin]

    def get(self, _request):
        students = PrimeHubUser.objects.filter(role=PrimeHubUser.Role.STUDENT).prefetch_related(
            "fee_invoices", "attendance_records"
        )
        payload = []
        for s in students:
            data = PrimeHubUserSerializer(s).data
            data["fee_invoices"] = FeeInvoiceSerializer(s.fee_invoices.all(), many=True).data
            data["attendance_records"] = AttendanceRecordSerializer(
                list(s.attendance_records.all())[:10], many=True
            ).data
            payload.append(data)
        return Response({"students": payload})


class AdminApproveStudentView(APIView):
    authentication_classes = [PrimeHubJWTAuthentication]
    permission_classes = [IsPrimeHubAdmin]

    def post(self, _request, user_id: str):
        student = PrimeHubUser.objects.filter(
            user_id=user_id, role=PrimeHubUser.Role.STUDENT
        ).first()
        if student is None:
            return Response({"detail": "Student not found."}, status=status.HTTP_404_NOT_FOUND)

        student.approval_status = PrimeHubUser.ApprovalStatus.APPROVED
        student.save(update_fields=["approval_status"])

        create_notification(
            student=student,
            category=StudentNotification.Category.ACCOUNT_APPROVED,
            title="Account Approved",
            message=(
                f"Welcome {student.full_name}! Your Prime Hub account ({student.user_id}) "
                "has been approved by administration."
            ),
            dedupe_key=f"account_approved:{student.user_id}",
        )
        maybe_create_fee_reminder(student)

        return Response({"student": PrimeHubUserSerializer(student).data})


class AdminFeeCreateView(APIView):
    authentication_classes = [PrimeHubJWTAuthentication]
    permission_classes = [IsPrimeHubAdmin]

    def post(self, request):
        student_uid = (request.data.get("student_id") or "").strip()
        fee_type = (request.data.get("fee_type") or "Tuition Fee").strip() or "Tuition Fee"
        raw_due_date = (request.data.get("due_date") or "").strip()

        try:
            amount = int(request.data.get("amount"))
            paid_amount = int(request.data.get("paid_amount") or 0)
        except (TypeError, ValueError):
            return Response(
                {"detail": "Amount must be a valid positive integer."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        if amount <= 0 or paid_amount < 0:
            return Response(
                {"detail": "Amount must be positive and paid amount cannot be negative."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        try:
            due_date = dt_date.fromisoformat(raw_due_date) if raw_due_date else timezone.localdate()
        except ValueError:
            return Response(
                {"detail": "Invalid due_date format (expected YYYY-MM-DD)."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        student = PrimeHubUser.objects.filter(
            user_id=student_uid, role=PrimeHubUser.Role.STUDENT
        ).first()
        if student is None:
            return Response({"detail": "Student not found."}, status=status.HTTP_404_NOT_FOUND)

        invoice = FeeInvoice.objects.create(
            student=student,
            fee_type=fee_type,
            amount=amount,
            paid_amount=min(paid_amount, amount),
            due_date=due_date,
        )

        if student.approval_status == PrimeHubUser.ApprovalStatus.APPROVED:
            create_notification(
                student=student,
                category=StudentNotification.Category.FEE_ADDED,
                title="New Fee Added",
                message=f"New Fee Added: PKR {invoice.amount:,} due on {invoice.due_date.isoformat()}",
            )

        return Response(
            {"invoice": FeeInvoiceSerializer(invoice).data},
            status=status.HTTP_201_CREATED,
        )


class AdminAttendanceMarkView(APIView):
    authentication_classes = [PrimeHubJWTAuthentication]
    permission_classes = [IsPrimeHubAdmin]

    def post(self, request):
        student_uid = (request.data.get("student_id") or "").strip()
        raw_date = (request.data.get("date") or "").strip()
        session_name = (request.data.get("session_name") or "Morning Session").strip() or "Morning Session"
        att_status = (request.data.get("status") or "").strip().lower()

        if att_status not in (
            AttendanceRecord.Status.PRESENT,
            AttendanceRecord.Status.ABSENT,
            AttendanceRecord.Status.LATE,
        ):
            return Response(
                {"detail": "Status must be 'present', 'absent', or 'late'."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        try:
            target_date = dt_date.fromisoformat(raw_date) if raw_date else timezone.localdate()
        except ValueError:
            return Response(
                {"detail": "Invalid date format (expected YYYY-MM-DD)."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        student = PrimeHubUser.objects.filter(
            user_id=student_uid, role=PrimeHubUser.Role.STUDENT
        ).first()
        if student is None:
            return Response({"detail": "Student not found."}, status=status.HTTP_404_NOT_FOUND)

        try:
            record, _created = AttendanceRecord.objects.update_or_create(
                student=student,
                date=target_date,
                session_name=session_name,
                defaults={"status": att_status},
            )
        except IntegrityError:
            return Response(
                {"detail": "Duplicate attendance record conflict."},
                status=status.HTTP_409_CONFLICT,
            )

        if att_status == AttendanceRecord.Status.ABSENT:
            create_notification(
                student=student,
                category=StudentNotification.Category.ABSENT_ALERT,
                title="Absence Alert",
                message=f"Absence Alert: Marked Absent on {target_date.isoformat()}",
                dedupe_key=f"absent:{student.user_id}:{target_date.isoformat()}:{session_name}",
            )

        return Response(
            {"attendance": AttendanceRecordSerializer(record).data},
            status=status.HTTP_200_OK,
        )


class StudentOverviewView(APIView):
    authentication_classes = [PrimeHubJWTAuthentication]
    permission_classes = [IsPrimeHubStudent]

    def get(self, request):
        student = request.user
        return Response(
            {
                "user": PrimeHubUserSerializer(student).data,
                "fee_invoices": FeeInvoiceSerializer(student.fee_invoices.all(), many=True).data,
                "attendance_records": AttendanceRecordSerializer(
                    student.attendance_records.all()[:20], many=True
                ).data,
            }
        )


class StudentNotificationListView(APIView):
    authentication_classes = [PrimeHubJWTAuthentication]
    permission_classes = [IsPrimeHubStudent]

    def get(self, request):
        qs = request.user.notifications.all()[:30]
        unread_count = request.user.notifications.filter(is_read=False).count()
        return Response(
            {
                "unread_count": unread_count,
                "notifications": StudentNotificationSerializer(qs, many=True).data,
            }
        )


class StudentNotificationReadAllView(APIView):
    authentication_classes = [PrimeHubJWTAuthentication]
    permission_classes = [IsPrimeHubStudent]

    def post(self, request):
        updated = request.user.notifications.filter(is_read=False).update(is_read=True)
        return Response({"marked_read": updated, "unread_count": 0})
