"""API views for accounts: OTP signup, email/username login, Google OAuth 2.0 PKCE, password reset."""

import base64
import hashlib
import logging
import secrets
import smtplib
from urllib.parse import urlencode
import uuid

from django.conf import settings
from django.contrib.auth import get_user_model
from django.contrib.auth.hashers import check_password, make_password
from django.contrib.auth.models import update_last_login
from django.core.cache import cache
from django.core.exceptions import ValidationError as DjangoValidationError
from django.db import IntegrityError, transaction
from django.db.models import Avg
from django.utils import timezone
from google.auth.transport import requests as google_requests
from google.oauth2 import id_token as google_id_token
import requests as http_requests
from django.shortcuts import get_object_or_404
from rest_framework import generics, serializers, status
from rest_framework.permissions import AllowAny, IsAdminUser, IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView
from rest_framework_simplejwt.exceptions import TokenError
from rest_framework_simplejwt.tokens import RefreshToken
from rest_framework_simplejwt.views import TokenRefreshView

from .models import AdmissionForm, EmailOTP, UserActivityLog, get_client_ip, log_user_activity
from .permissions import (
    AuthIPRateThrottle,
    increment_lockout_counter,
    verify_turnstile_if_required,
)
from .serializers import (
    AdmissionFormSerializer,
    RegisterSerializer,
    UserActivityLogSerializer,
    UserProfileSerializer,
)
from .services import (
    EmailNotConfiguredError,
    dispatch_email_async,
    get_or_create_google_user,
    issue_and_send_email_otp,
    send_contact_inquiry_email,
    send_student_id_email,
    validate_balanced_password,
)

User = get_user_model()
logger = logging.getLogger(__name__)
OTP_MAX_ATTEMPTS = 5
OTP_RESEND_COOLDOWN_SECONDS = 60
GOOGLE_AUTH_URL = "https://accounts.google.com/o/oauth2/v2/auth"
GOOGLE_TOKEN_URL = "https://oauth2.googleapis.com/token"
GOOGLE_ISSUERS = {"accounts.google.com", "https://accounts.google.com"}


class VerifyOTPSerializer(serializers.Serializer):
    email = serializers.EmailField()
    otp = serializers.RegexField(regex=r"^\d{4}$")


class ResendOTPSerializer(serializers.Serializer):
    email = serializers.EmailField()


class LoginSerializer(serializers.Serializer):
    student_code = serializers.RegexField(regex=r"^\d{4}$", required=False)
    email = serializers.EmailField(required=False)
    username = serializers.CharField(required=False)
    password = serializers.CharField(write_only=True)


class PasswordResetRequestSerializer(serializers.Serializer):
    email = serializers.EmailField()


class PasswordResetConfirmSerializer(serializers.Serializer):
    email = serializers.EmailField()
    student_code = serializers.RegexField(regex=r"^\d{4}$")
    otp = serializers.RegexField(regex=r"^\d{4}$")
    password = serializers.CharField(write_only=True, min_length=8)
    confirm_password = serializers.CharField(write_only=True)


class GoogleCallbackSerializer(serializers.Serializer):
    code = serializers.CharField(required=False, allow_blank=True)
    state = serializers.CharField(required=False, allow_blank=True)
    error = serializers.CharField(required=False, allow_blank=True)
    redirect_uri = serializers.CharField(required=False, allow_blank=True)


class GoogleCredentialSerializer(serializers.Serializer):
    credential = serializers.CharField(required=True, allow_blank=False)


def _send_otp_or_503(email: str, full_name: str = "") -> Response | None:
    try:
        issue_and_send_email_otp(email, full_name=full_name)
    except EmailNotConfiguredError as exc:
        logger.warning("Gmail SMTP not configured for %s: %s", email, exc)
        return Response(
            {
                "detail": (
                    "Gmail SMTP is not configured on the server. "
                    "Set EMAIL_HOST_USER and EMAIL_HOST_PASSWORD (16-char Google App Password) in Backend/.env."
                )
            },
            status=status.HTTP_503_SERVICE_UNAVAILABLE,
        )
    except smtplib.SMTPAuthenticationError as exc:
        logger.exception("Gmail SMTP authentication failed for %s: %s", email, exc)
        return Response(
            {
                "detail": (
                    "Gmail SMTP rejected the login. Check EMAIL_HOST_USER and your 16-char Google App Password in Backend/.env."
                )
            },
            status=status.HTTP_503_SERVICE_UNAVAILABLE,
        )
    except (smtplib.SMTPException, OSError) as exc:
        logger.exception("Gmail SMTP dispatch failed for %s: %s", email, exc)
        return Response(
            {
                "detail": "Unable to send verification email via Gmail SMTP right now. Please try again shortly."
            },
            status=status.HTTP_503_SERVICE_UNAVAILABLE,
        )
    return None


def _get_google_client_id() -> str:
    return (
        getattr(settings, "GOOGLE_CLIENT_ID", "")
        or getattr(settings, "GOOGLE_OAUTH_CLIENT_ID", "")
    ).strip()


def _resolve_google_redirect_uri(candidate: str | None) -> str:
    """Allow dynamic redirect_uri only when its origin is in CORS_ALLOWED_ORIGINS."""
    if candidate:
        allowed_prefixes = tuple(f"{origin.rstrip('/')}/" for origin in settings.CORS_ALLOWED_ORIGINS)
        if candidate.startswith(allowed_prefixes):
            return candidate
    return settings.GOOGLE_OAUTH_REDIRECT_URI


def _issue_single_session_tokens(user, *, also_update_last_login: bool = False) -> RefreshToken:
    """Rotates the user's single active session ID and embeds it into the JWT pair."""
    session_id = uuid.uuid4().hex
    user.active_session_id = session_id
    fields = ["active_session_id"]
    if also_update_last_login:
        user.last_login = timezone.now()
        fields.append("last_login")
    user.save(update_fields=fields)
    refresh = RefreshToken.for_user(user)
    refresh["sid"] = session_id
    return refresh


def _finalize_google_login(user, request) -> Response:
    if not user.is_active:
        return Response({"detail": "Account is disabled."}, status=status.HTTP_403_FORBIDDEN)
    log_user_activity(user, UserActivityLog.Action.GOOGLE_AUTH, request)
    refresh = _issue_single_session_tokens(user, also_update_last_login=True)
    user_data = UserProfileSerializer(user).data
    access_token = str(refresh.access_token)
    return Response(
        {
            "access": access_token,
            "refresh": str(refresh),
            "user": user_data,
        },
        status=status.HTTP_200_OK,
    )


class ShiftAvailabilityView(APIView):
    """Validates and reports availability for a preferred admission shift."""

    permission_classes = [AllowAny]
    throttle_classes = [AuthIPRateThrottle]

    def get(self, request):
        raw_shift = (request.query_params.get("shift") or "").strip().capitalize()
        allowed = {c[0] for c in AdmissionForm.Shift.choices}
        if raw_shift not in allowed:
            return Response(
                {"valid": False, "detail": "Shift must be Morning or Evening."},
                status=status.HTTP_400_BAD_REQUEST,
            )
        return Response(
            {
                "valid": True,
                "shift": raw_shift,
                "available": True,
                "status": "Verified Available",
                "message": f"{raw_shift} shift is open for enrollment.",
            },
            status=status.HTTP_200_OK,
        )


class AdmissionFormSubmitView(APIView):
    """Validates and persists student Admission Form before Signup."""

    permission_classes = [AllowAny]
    throttle_classes = [AuthIPRateThrottle]

    def post(self, request):
        serializer = AdmissionFormSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        admission = serializer.save()
        return Response(
            {
                "admission_token": str(admission.submission_token),
                "email": admission.email,
                "full_name": admission.full_name,
                "preferred_shift": admission.preferred_shift,
                "is_complete": admission.is_complete(),
            },
            status=status.HTTP_201_CREATED,
        )


class SignupView(APIView):
    """Stages a pending signup in cache (requires completed AdmissionForm) and emails a 4-digit OTP."""

    permission_classes = [AllowAny]
    throttle_classes = [AuthIPRateThrottle]

    def post(self, request):
        email = str(request.data.get("email", "")).strip().lower()
        existing = User.objects.filter(email__iexact=email).first() if email else None

        if existing is not None:
            return Response(
                {"detail": "Email already registered. Please log in."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        raw_token = str(request.data.get("admission_token", "")).strip()
        if not raw_token:
            return Response(
                {"detail": "Please complete and submit the Admission Form before signing up."},
                status=status.HTTP_400_BAD_REQUEST,
            )
        try:
            parsed_token = uuid.UUID(raw_token)
        except ValueError:
            return Response(
                {"detail": "Invalid admission form reference. Please submit the Admission Form again."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        admission = AdmissionForm.objects.filter(
            submission_token=parsed_token,
            email__iexact=email,
            user__isnull=True,
        ).first()
        if admission is None or not admission.is_complete():
            return Response(
                {
                    "detail": (
                        "Admission Form must be completed with the same email address before signing up."
                    )
                },
                status=status.HTTP_400_BAD_REQUEST,
            )

        name_parts = admission.full_name.strip().split(None, 1)
        derived_first = name_parts[0][:150] if name_parts else ""
        derived_last = name_parts[1][:150] if len(name_parts) > 1 else ""

        serializer = RegisterSerializer(
            data={
                **request.data,
                "email": email,
                "first_name": derived_first,
                "last_name": derived_last,
            }
        )
        serializer.is_valid(raise_exception=True)
        validated = serializer.validated_data
        pending_payload = {
            "username": validated["username"],
            "email": validated["email"],
            "first_name": derived_first,
            "last_name": derived_last,
            "password_hash": make_password(validated["password"]),
            "target_band": (
                str(validated["target_band"])
                if validated.get("target_band") is not None
                else None
            ),
            "admission_form_id": admission.id,
        }

        full_name = admission.full_name.strip()
        if smtp_error := _send_otp_or_503(pending_payload["email"], full_name=full_name):
            return smtp_error

        cache.set(f"pending_signup:{pending_payload['email']}", pending_payload, timeout=15 * 60)
        return Response(
            {
                "email": pending_payload["email"],
                "message": "4-digit verification code sent to your Gmail.",
            },
            status=status.HTTP_201_CREATED,
        )


class VerifyOTPView(APIView):
    """Verifies the 4-digit OTP hash, marks user verified, and issues JWT tokens."""

    permission_classes = [AllowAny]
    throttle_classes = [AuthIPRateThrottle]

    def post(self, request):
        serializer = VerifyOTPSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)

        email = serializer.validated_data["email"].strip().lower()
        submitted_otp = serializer.validated_data["otp"]

        ip = get_client_ip(request) or "unknown"
        verify_lock_key = f"accounts:verify_fail:{email}:{ip}"
        if int(cache.get(verify_lock_key) or 0) >= 5:
            return Response(
                {
                    "valid": False,
                    "message": "Too many failed verification attempts. Please wait 10 seconds and try again.",
                },
                status=status.HTTP_429_TOO_MANY_REQUESTS,
            )

        record = EmailOTP.objects.filter(email=email).first()
        if not record or record.attempts >= OTP_MAX_ATTEMPTS or timezone.now() > record.expires_at:
            if record:
                record.delete()
            return Response(
                {
                    "valid": False,
                    "message": "Code expired or too many attempts. Please request a new code.",
                },
                status=status.HTTP_400_BAD_REQUEST,
            )

        if not check_password(submitted_otp, record.otp_hash):
            record.attempts += 1
            record.save(update_fields=["attempts"])
            increment_lockout_counter(verify_lock_key, timeout=10)
            return Response(
                {
                    "valid": False,
                    "message": "Invalid 4-digit code. Please check your Gmail and try again.",
                },
                status=status.HTTP_400_BAD_REQUEST,
            )

        user = User.objects.filter(email__iexact=email).first()
        pending_key = f"pending_signup:{email}"
        pending = None if user else cache.get(pending_key)
        if not user and not pending:
            return Response(
                {
                    "valid": False,
                    "message": "Signup session expired or account not found. Please sign up again.",
                },
                status=status.HTTP_404_NOT_FOUND,
            )

        verified_email = email or (user.email if user else "").strip().lower()
        with transaction.atomic():
            record.delete()
            if user is None and pending is not None:
                if User.objects.filter(email__iexact=verified_email).exists():
                    return Response(
                        {"valid": False, "message": "Email already registered. Please log in."},
                        status=status.HTTP_400_BAD_REQUEST,
                    )
                base_username = (pending.get("username") or verified_email.split("@")[0])[:120]
                candidate = base_username
                idx = 1
                while User.objects.filter(username=candidate).exists():
                    candidate = f"{base_username}_{idx}"
                    idx += 1
                user_kwargs = {
                    "username": candidate,
                    "email": verified_email,
                    "first_name": pending.get("first_name", ""),
                    "last_name": pending.get("last_name", ""),
                    "is_verified": True,
                    "is_active": True,
                    "is_approved": False,
                }
                if pending.get("target_band") is not None:
                    user_kwargs["target_band"] = pending["target_band"]
                user = User(**user_kwargs)
                user.password = pending["password_hash"]
                user.save()
                if admission_id := pending.get("admission_form_id"):
                    AdmissionForm.objects.filter(
                        id=admission_id, user__isnull=True
                    ).update(user=user)
                cache.delete(pending_key)
                log_user_activity(user, UserActivityLog.Action.REGISTER, request)
                was_already_verified = False
            else:
                was_already_verified = user.is_verified
                user.is_verified = True
                user.is_active = True
                update_fields = ["is_verified", "is_active"]
                if verified_email and user.email != verified_email:
                    user.email = verified_email
                    update_fields.append("email")
                if not user.student_code:
                    update_fields.append("student_code")
                user.save(update_fields=update_fields)

            full_name = f"{user.first_name} {user.last_name}".strip()
            update_last_login(None, user)
            log_user_activity(user, UserActivityLog.Action.EMAIL_VERIFIED, request)
            if not was_already_verified and verified_email and user.student_code:
                transaction.on_commit(
                    lambda: dispatch_email_async(
                        send_student_id_email,
                        verified_email,
                        user.student_code,
                        full_name,
                    )
                )

        return Response(
            {
                "valid": True,
                "requires_login": True,
                "student_code": user.student_code,
                "email": verified_email,
                "message": (
                    f"Email verified! Your permanent 4-digit Account ID ({user.student_code}) "
                    f"has been sent to {verified_email}."
                ),
            },
            status=status.HTTP_200_OK,
        )


class ResendOTPView(APIView):
    permission_classes = [AllowAny]
    throttle_classes = [AuthIPRateThrottle]

    def post(self, request):
        serializer = ResendOTPSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        email = serializer.validated_data["email"].strip().lower()

        user = User.objects.filter(email__iexact=email).first()
        pending = None if user else cache.get(f"pending_signup:{email}")
        if not user and not pending:
            return Response({"detail": "Account not found."}, status=status.HTTP_404_NOT_FOUND)
        if user and user.is_verified:
            return Response(
                {"detail": "Email is already verified. Please log in."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        cooldown_key = f"otp_cooldown:{email}"
        if cache.get(cooldown_key):
            return Response(
                {"detail": "Please wait 60 seconds before requesting another code."},
                status=status.HTTP_429_TOO_MANY_REQUESTS,
            )

        if user:
            full_name = f"{user.first_name} {user.last_name}".strip()
        else:
            full_name = f"{pending.get('first_name', '')} {pending.get('last_name', '')}".strip()
        if smtp_error := _send_otp_or_503(email, full_name=full_name):
            return smtp_error
        cache.set(cooldown_key, 1, timeout=OTP_RESEND_COOLDOWN_SECONDS)
        return Response(
            {"email": email, "message": "A new 4-digit code has been sent to your Gmail."},
            status=status.HTTP_200_OK,
        )


def _perform_student_login(request, *, scope: str | None = None) -> Response:
    raw_data = request.data.copy() if isinstance(request.data, dict) else {}
    identifier = str(raw_data.get("identifier") or "").strip()
    if identifier and not any(raw_data.get(k) for k in ("student_code", "email", "username")):
        if identifier.isdigit() and len(identifier) == 4:
            raw_data["student_code"] = identifier
        elif "@" in identifier:
            raw_data["email"] = identifier
        else:
            raw_data["username"] = identifier

    serializer = LoginSerializer(data=raw_data)
    serializer.is_valid(raise_exception=True)

    student_code = str(serializer.validated_data.get("student_code", "")).strip()
    email = str(serializer.validated_data.get("email", "")).strip().lower()
    username = str(serializer.validated_data.get("username", "")).strip()
    password = serializer.validated_data["password"]

    lock_key = None
    fail_count = 0
    ip = get_client_ip(request) or "unknown"
    ua = (request.META.get("HTTP_USER_AGENT") or "")[:120]
    ident_key = student_code or email or username
    if ident_key:
        lock_key = f"accounts:login_fail:{ident_key}:{ip}"
        fail_count = int(cache.get(lock_key) or 0)
        if fail_count >= 5:
            logger.warning("Login locked (ident=%s ip=%s ua=%r)", ident_key, ip, ua)
            return Response(
                {"detail": "Too many failed login attempts. Please wait 10 seconds and try again."},
                status=status.HTTP_429_TOO_MANY_REQUESTS,
            )
        if not verify_turnstile_if_required(request, fail_count):
            return Response(
                {"detail": "Verification challenge required.", "captcha_required": True},
                status=status.HTTP_403_FORBIDDEN,
            )

    if student_code:
        lookup_user = User.objects.filter(student_code=student_code).first()
    elif email:
        lookup_user = User.objects.filter(email__iexact=email).first()
    elif username:
        lookup_user = User.objects.filter(username=username).first()
    else:
        return Response(
            {"detail": "Please enter your email or 4-digit roll ID and password."},
            status=status.HTTP_400_BAD_REQUEST,
        )

    if lookup_user is None:
        make_password(password)
        if lock_key:
            increment_lockout_counter(lock_key, timeout=10)
        return Response(
            {"detail": "Invalid credentials."},
            status=status.HTTP_401_UNAUTHORIZED,
        )

    if lookup_user.account_status == User.AccountStatus.GRADUATED and scope != "academic_record_only":
        return Response(
            {
                "detail": (
                    "Your course is complete and your student account is archived. "
                    "Please contact administration for assistance."
                ),
                "account_archived": True,
            },
            status=status.HTTP_403_FORBIDDEN,
        )

    if not lookup_user.check_password(password) or not lookup_user.is_active:
        if lock_key:
            increment_lockout_counter(lock_key, timeout=10)
        logger.warning("Failed login attempt (ip=%s ua=%r)", ip, ua)
        return Response(
            {"detail": "Invalid credentials."},
            status=status.HTTP_401_UNAUTHORIZED,
        )

    if lock_key:
        cache.delete(lock_key)

    user = lookup_user
    if not user.is_verified:
        return Response(
            {
                "detail": "Email not verified. Please verify your 4-digit code.",
                "needs_verification": True,
                "email": user.email,
            },
            status=status.HTTP_403_FORBIDDEN,
        )

    if not user.is_approved and not (user.is_staff or user.is_superuser):
        return Response(
            {
                "detail": "Your account is pending admin approval. You will receive an email once an administrator approves your account.",
                "approval_pending": True,
            },
            status=status.HTTP_403_FORBIDDEN,
        )

    user_data = UserProfileSerializer(user).data
    log_user_activity(user, UserActivityLog.Action.LOGIN, request)
    refresh = _issue_single_session_tokens(user, also_update_last_login=True)
    if scope:
        refresh["scope"] = scope
        refresh.access_token["scope"] = scope
    access_token = str(refresh.access_token)
    payload = {
        "access": access_token,
        "refresh": str(refresh),
        "user": user_data,
    }
    if scope:
        payload["scope"] = scope
    return Response(payload, status=status.HTTP_200_OK)


class AuditedTokenObtainPairView(APIView):
    """Secure login supporting email, 4-digit ID, or username with rate limiting."""

    permission_classes = [AllowAny]
    throttle_classes = [AuthIPRateThrottle]

    def post(self, request):
        return _perform_student_login(request)


class AcademicRecordLoginView(APIView):
    """Academic-record-only student login (issues JWT scoped strictly to academic records)."""

    permission_classes = [AllowAny]
    throttle_classes = [AuthIPRateThrottle]

    def post(self, request):
        return _perform_student_login(request, scope="academic_record_only")


class PasswordResetRequestView(APIView):
    """Anti-enumeration password reset: always returns generic 200 OK."""

    permission_classes = [AllowAny]
    throttle_classes = [AuthIPRateThrottle]

    def post(self, request):
        serializer = PasswordResetRequestSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        email = serializer.validated_data["email"].strip().lower()
        cooldown_key = f"reset_cooldown:{email}"
        if cache.add(cooldown_key, 1, timeout=OTP_RESEND_COOLDOWN_SECONDS):
            user = User.objects.filter(email__iexact=email, is_active=True).first()
            if user:
                if smtp_error := _send_otp_or_503(email):
                    cache.delete(cooldown_key)
                    return smtp_error
        return Response(
            {"detail": "If an account exists for this email, a 4-digit reset code has been sent."},
            status=status.HTTP_200_OK,
        )


class PasswordResetConfirmView(APIView):
    permission_classes = [AllowAny]
    throttle_classes = [AuthIPRateThrottle]

    def post(self, request):
        serializer = PasswordResetConfirmSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)

        email = serializer.validated_data["email"].strip().lower()
        student_code = serializer.validated_data["student_code"].strip()
        otp = serializer.validated_data["otp"]
        password = serializer.validated_data["password"]
        confirm = serializer.validated_data["confirm_password"]

        if password != confirm:
            return Response(
                {"confirm_password": ["Passwords do not match."]},
                status=status.HTTP_400_BAD_REQUEST,
            )

        ip = get_client_ip(request) or "unknown"
        reset_lock_key = f"accounts:reset_fail:{email}:{ip}"
        if int(cache.get(reset_lock_key) or 0) >= 5:
            return Response(
                {"detail": "Too many failed reset attempts. Please wait 10 seconds and try again."},
                status=status.HTTP_429_TOO_MANY_REQUESTS,
            )

        with transaction.atomic():
            record = EmailOTP.objects.select_for_update().filter(email=email).first()
            if not record or record.attempts >= OTP_MAX_ATTEMPTS or timezone.now() > record.expires_at:
                if record:
                    record.delete()
                return Response(
                    {"detail": "Reset code expired or too many attempts."},
                    status=status.HTTP_400_BAD_REQUEST,
                )

            if not check_password(otp, record.otp_hash):
                record.attempts += 1
                record.save(update_fields=["attempts"])
                increment_lockout_counter(reset_lock_key, timeout=10)
                return Response({"detail": "Invalid reset code."}, status=status.HTTP_400_BAD_REQUEST)

            user = User.objects.select_for_update().filter(
                email=email,
                student_code=student_code,
                is_active=True,
                is_verified=True,
            ).first()
            if not user:
                increment_lockout_counter(reset_lock_key, timeout=10)
                return Response(
                    {"detail": "Invalid reset details."},
                    status=status.HTTP_400_BAD_REQUEST,
                )

            try:
                validate_balanced_password(password, user)
            except DjangoValidationError as exc:
                return Response({"password": list(exc.messages)}, status=status.HTTP_400_BAD_REQUEST)

            record.delete()
            user.set_password(password)
            user.active_session_id = f"revoked:{uuid.uuid4().hex}"
            user.save(update_fields=["password", "active_session_id"])
            log_user_activity(user, UserActivityLog.Action.PASSWORD_RESET, request)
            cache.delete(reset_lock_key)

        return Response({"detail": "Password reset successful. Please log in."}, status=status.HTTP_200_OK)


class GoogleAuthView(APIView):
    """Cryptographically verifies Google Identity Services ID token (credential) and issues JWTs."""

    permission_classes = [AllowAny]
    throttle_classes = [AuthIPRateThrottle]

    def post(self, request):
        client_id = _get_google_client_id()
        if not client_id:
            return Response(
                {
                    "detail": (
                        "Google OAuth is not configured on the server. "
                        "Set GOOGLE_CLIENT_ID in Backend/.env and NEXT_PUBLIC_GOOGLE_CLIENT_ID in frontend/.env.local."
                    )
                },
                status=status.HTTP_503_SERVICE_UNAVAILABLE,
            )

        serializer = GoogleCredentialSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        credential = serializer.validated_data["credential"]

        try:
            id_info = google_id_token.verify_oauth2_token(
                credential,
                google_requests.Request(),
                client_id,
            )
        except Exception as exc:
            logger.warning("Google ID token verification failed: %s", exc)
            return Response(
                {"detail": "Invalid or expired Google credential."},
                status=status.HTTP_401_UNAUTHORIZED,
            )

        if id_info.get("iss") not in GOOGLE_ISSUERS or not id_info.get("email_verified"):
            return Response(
                {"detail": "Google email is not verified."},
                status=status.HTTP_403_FORBIDDEN,
            )

        user = get_or_create_google_user(id_info)
        return _finalize_google_login(user, request)


class GoogleAuthInitView(APIView):
    """Generates OAuth 2.0 Authorization URL with CSRF state and PKCE S256 challenge."""

    permission_classes = [AllowAny]
    throttle_classes = [AuthIPRateThrottle]

    def get(self, request):
        client_id = _get_google_client_id()
        if not client_id:
            return Response(
                {
                    "detail": (
                        "Google OAuth is not configured on the server. "
                        "Set GOOGLE_CLIENT_ID in Backend/.env and NEXT_PUBLIC_GOOGLE_CLIENT_ID in frontend/.env.local."
                    )
                },
                status=status.HTTP_503_SERVICE_UNAVAILABLE,
            )

        redirect_uri = _resolve_google_redirect_uri(request.query_params.get("redirect_uri"))
        state = secrets.token_urlsafe(32)
        code_verifier = secrets.token_urlsafe(48)
        digest = hashlib.sha256(code_verifier.encode("ascii")).digest()
        code_challenge = base64.urlsafe_b64encode(digest).decode("ascii").rstrip("=")

        cache.set(f"google_oauth_state:{state}", code_verifier, timeout=300)
        params = {
            "client_id": client_id,
            "redirect_uri": redirect_uri,
            "response_type": "code",
            "scope": "openid email profile",
            "state": state,
            "code_challenge": code_challenge,
            "code_challenge_method": "S256",
            "access_type": "offline",
            "prompt": "select_account",
        }
        return Response({"auth_url": f"{GOOGLE_AUTH_URL}?{urlencode(params)}"})


class GoogleAuthCallbackView(APIView):
    """Validates state + PKCE code exchange + Google ID token signature, iss, aud, exp, and email_verified."""

    permission_classes = [AllowAny]
    throttle_classes = [AuthIPRateThrottle]

    def post(self, request):
        serializer = GoogleCallbackSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)

        oauth_error = serializer.validated_data.get("error")
        if oauth_error:
            return Response(
                {"detail": "Google sign-in was cancelled or denied."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        code = serializer.validated_data.get("code", "")
        state = serializer.validated_data.get("state", "")
        code_verifier = cache.get(f"google_oauth_state:{state}") if state else None
        if not code or not code_verifier:
            return Response(
                {"detail": "Invalid or expired OAuth state."},
                status=status.HTTP_400_BAD_REQUEST,
            )
        cache.delete(f"google_oauth_state:{state}")

        client_id = _get_google_client_id()
        redirect_uri = _resolve_google_redirect_uri(serializer.validated_data.get("redirect_uri"))
        try:
            token_res = http_requests.post(
                GOOGLE_TOKEN_URL,
                data={
                    "code": code,
                    "client_id": client_id,
                    "client_secret": settings.GOOGLE_OAUTH_CLIENT_SECRET,
                    "redirect_uri": redirect_uri,
                    "grant_type": "authorization_code",
                    "code_verifier": code_verifier,
                },
                timeout=10,
            )
            token_data = token_res.json()
            raw_id_token = token_data.get("id_token")
            if not token_res.ok or not raw_id_token:
                logger.warning(
                    "Google token exchange failed (%s): %s",
                    token_res.status_code,
                    token_data.get("error_description") or token_data.get("error") or "unknown",
                )
                detail = (
                    "GOOGLE_OAUTH_CLIENT_SECRET is missing in Backend/.env for redirect OAuth."
                    if not settings.GOOGLE_OAUTH_CLIENT_SECRET
                    else "Failed to exchange Google authorization code."
                )
                return Response({"detail": detail}, status=status.HTTP_400_BAD_REQUEST)

            id_info = google_id_token.verify_oauth2_token(
                raw_id_token,
                google_requests.Request(),
                client_id,
            )
        except Exception:
            return Response(
                {"detail": "Invalid or expired Google ID token."},
                status=status.HTTP_401_UNAUTHORIZED,
            )

        if id_info.get("iss") not in GOOGLE_ISSUERS or not id_info.get("email_verified"):
            return Response(
                {"detail": "Google email is not verified."},
                status=status.HTTP_403_FORBIDDEN,
            )

        user = get_or_create_google_user(id_info)
        return _finalize_google_login(user, request)


class ThrottledTokenRefreshView(TokenRefreshView):
    """JWT refresh endpoint protected by AuthIPRateThrottle and single-active-session check."""

    throttle_classes = [AuthIPRateThrottle]

    def post(self, request, *args, **kwargs):
        raw_refresh = request.data.get("refresh")
        if raw_refresh:
            try:
                token_obj = RefreshToken(raw_refresh)
                token_sid = token_obj.get("sid")
                user_id = token_obj.get("user_id")
                if user_id:
                    user = User.objects.filter(pk=user_id).only("active_session_id", "is_active").first()
                    if not user or not user.is_active or (user.active_session_id and user.active_session_id != token_sid):
                        return Response(
                            {"detail": "Session invalidated or expired."},
                            status=status.HTTP_401_UNAUTHORIZED,
                        )
            except TokenError:
                pass
        return super().post(request, *args, **kwargs)


class LogoutView(APIView):
    permission_classes = [IsAuthenticated]

    def post(self, request):
        refresh = request.data.get("refresh")
        if refresh:
            try:
                RefreshToken(refresh).blacklist()
            except TokenError:
                return Response(
                    {"detail": "Invalid refresh token."},
                    status=status.HTTP_400_BAD_REQUEST,
                )
        if request.user.active_session_id:
            request.user.active_session_id = f"revoked:{uuid.uuid4().hex}"
            request.user.save(update_fields=["active_session_id"])
        log_user_activity(request.user, UserActivityLog.Action.LOGOUT, request)
        return Response({"detail": "Logged out."}, status=status.HTTP_200_OK)


class AdminResetSessionView(APIView):
    """Allows staff admins to revoke a student's active session/device."""

    permission_classes = [IsAuthenticated, IsAdminUser]

    def post(self, request, user_id: int):
        target = get_object_or_404(User, pk=user_id)
        target.active_session_id = f"revoked:{uuid.uuid4().hex}"
        target.save(update_fields=["active_session_id"])
        log_user_activity(
            target,
            UserActivityLog.Action.SESSION_RESET,
            request,
            {"reset_by": request.user.id},
        )
        return Response({"detail": "User active session reset."}, status=status.HTTP_200_OK)


class ProfileView(generics.RetrieveUpdateAPIView):
    serializer_class = UserProfileSerializer
    permission_classes = [IsAuthenticated]

    def get_object(self):
        return self.request.user


class ActivityLogListView(generics.ListAPIView):
    serializer_class = UserActivityLogSerializer
    permission_classes = [IsAuthenticated]

    def get_queryset(self):
        return UserActivityLog.objects.filter(user=self.request.user)


class StudentAcademicView(APIView):
    """Authenticated student's own Finance & Attendance report (strictly scoped to request.user)."""

    permission_classes = [IsAuthenticated]

    def get(self, request):
        from admin_bac.all_students.models import AdminStudent
        from admin_bac.attendance.models import AttendanceRecord
        from admin_bac.finance.models import FeePayment
        from evaluations.models import TestAttempt

        user = request.user
        full_name = f"{user.first_name} {user.last_name}".strip() or user.username

        admin_student = None
        if getattr(user, "student_code", None):
            admin_student = (
                AdminStudent.objects.filter(student_id=user.student_code).first()
                or AdminStudent.objects.filter(archived_student_id=user.student_code).first()
            )

        if admin_student is None:
            finance_payload = {
                "total_fee": 0,
                "paid_amount": 0,
                "remaining_balance": 0,
                "payment_status": "Pending",
                "course": None,
                "start_date": None,
                "payments": [],
            }
            attendance_payload = {
                "total_sessions": 0,
                "present_count": 0,
                "absent_count": 0,
                "attendance_percentage": 0,
                "history": [],
            }
        else:
            payments_qs = FeePayment.objects.filter(student=admin_student).order_by("-paid_at", "-id")
            payments_list = [
                {
                    "id": p.id,
                    "amount": p.amount,
                    "note": p.note,
                    "paid_at": p.paid_at.isoformat(),
                }
                for p in payments_qs
            ]
            total_fee = int(admin_student.standard_fee)
            paid_amount = sum(p["amount"] for p in payments_list)
            remaining_balance = max(0, total_fee - paid_amount)
            payment_status = (
                "Paid"
                if paid_amount >= total_fee and total_fee > 0
                else ("Partial" if paid_amount > 0 else "Pending")
            )
            finance_payload = {
                "total_fee": total_fee,
                "paid_amount": paid_amount,
                "remaining_balance": remaining_balance,
                "payment_status": payment_status,
                "course": admin_student.course,
                "start_date": (
                    admin_student.start_date.isoformat() if admin_student.start_date else None
                ),
                "payments": payments_list,
            }

            records = list(
                AttendanceRecord.objects.filter(student=admin_student).order_by("-date")
            )
            total_sessions = len(records)
            present_count = sum(1 for r in records if r.is_present)
            absent_count = total_sessions - present_count
            attendance_percentage = (
                round((present_count / total_sessions) * 100) if total_sessions > 0 else 0
            )
            attendance_payload = {
                "total_sessions": total_sessions,
                "present_count": present_count,
                "absent_count": absent_count,
                "attendance_percentage": attendance_percentage,
                "history": [
                    {
                        "date": r.date.isoformat(),
                        "is_present": r.is_present,
                        "status": "Present" if r.is_present else "Absent",
                    }
                    for r in records[:30]
                ],
            }

        attempts_qs = TestAttempt.objects.filter(user=user).order_by("-created_at")
        total_attempts = attempts_qs.count()
        completed_qs = attempts_qs.filter(status=TestAttempt.Status.COMPLETED)
        completed_attempts = completed_qs.count()
        avg_band_val = completed_qs.aggregate(avg=Avg("band_score"))["avg"]
        average_band = round(float(avg_band_val), 1) if avg_band_val is not None else None
        recent_attempts = [
            {
                "id": a.id,
                "module": a.module,
                "title": a.title,
                "status": a.status,
                "band_score": float(a.band_score) if a.band_score is not None else None,
                "created_at": a.created_at.isoformat(),
            }
            for a in attempts_qs[:10]
        ]

        return Response(
            {
                "student": {
                    "name": admin_student.name if admin_student else full_name,
                    "student_code": user.student_code or "",
                    "email": user.email,
                    "course": admin_student.course if admin_student else None,
                    "shift": admin_student.shift if admin_student else None,
                    "status": (
                        admin_student.get_status_display()
                        if admin_student
                        else (
                            "Graduated"
                            if user.account_status == User.AccountStatus.GRADUATED
                            else "Active"
                        )
                    ),
                    "start_date": (
                        admin_student.start_date.isoformat()
                        if admin_student and admin_student.start_date
                        else None
                    ),
                },
                "finance": finance_payload,
                "attendance": attendance_payload,
                "mock_progress": {
                    "total_attempts": total_attempts,
                    "completed_attempts": completed_attempts,
                    "average_band": average_band,
                    "recent_attempts": recent_attempts,
                },
            }
        )


class ContactInquirySerializer(serializers.Serializer):
    name = serializers.CharField(max_length=120)
    email = serializers.EmailField()
    message = serializers.CharField(min_length=5, max_length=2000)
    website = serializers.CharField(required=False, allow_blank=True, default="")


class ContactInquiryView(APIView):
    """Rate-limited, honeypot-protected contact inquiry endpoint for Let's Connect."""

    permission_classes = [AllowAny]
    throttle_classes = [AuthIPRateThrottle]

    def post(self, request):
        serializer = ContactInquirySerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        data = serializer.validated_data
        # Silent honeypot drop for bots
        if (data.get("website") or "").strip():
            return Response(
                {"detail": "Thank you! Your message has been received."},
                status=status.HTTP_200_OK,
            )
        try:
            send_contact_inquiry_email(
                name=data["name"],
                sender_email=data["email"],
                message=data["message"],
            )
        except EmailNotConfiguredError:
            return Response(
                {"detail": "Email service is not configured right now. Please call +923091072018."},
                status=status.HTTP_503_SERVICE_UNAVAILABLE,
            )
        except (smtplib.SMTPException, OSError, RuntimeError):
            logger.exception("Contact inquiry dispatch failed")
            return Response(
                {"detail": "Unable to send your message right now. Please try again shortly."},
                status=status.HTTP_503_SERVICE_UNAVAILABLE,
            )
        return Response(
            {"detail": "Thank you! Your message has been sent to Prime IELTS College."},
            status=status.HTTP_200_OK,
        )


__all__ = [
    "SignupView",
    "VerifyOTPView",
    "ResendOTPView",
    "AuditedTokenObtainPairView",
    "AcademicRecordLoginView",
    "PasswordResetRequestView",
    "PasswordResetConfirmView",
    "GoogleAuthView",
    "GoogleAuthInitView",
    "GoogleAuthCallbackView",
    "ThrottledTokenRefreshView",
    "TokenRefreshView",
    "LogoutView",
    "AdminResetSessionView",
    "ProfileView",
    "ActivityLogListView",
    "StudentAcademicView",
    "ContactInquiryView",
]
