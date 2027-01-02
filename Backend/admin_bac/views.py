from datetime import date as dt_date, timedelta
import logging
import time
import uuid

from django.conf import settings
from django.contrib.auth import get_user_model
from django.core.cache import cache
from django.db import transaction
from django.utils import timezone
from rest_framework import status
from rest_framework.permissions import AllowAny, IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView
from rest_framework_simplejwt.exceptions import TokenError
from rest_framework_simplejwt.tokens import RefreshToken

from accounts.models import EmailOTP, get_client_ip
from accounts.permissions import increment_lockout_counter, verify_turnstile_if_required
from accounts.services import dispatch_email_async, send_account_approved_email
from admin_bac.all_students.models import AdminStudent, DEFAULT_STANDARD_FEE

from .permissions import AdminAuthThrottle, AdminMutationThrottle, IsAdminStaff

User = get_user_model()
logger = logging.getLogger(__name__)


class AdminBacHealthView(APIView):
    permission_classes = [AllowAny]

    def get(self, _request):
        return Response({"status": "ok", "app": "admin_bac"})


class AdminLoginView(APIView):
    permission_classes = [AllowAny]
    throttle_classes = [AdminAuthThrottle]

    def post(self, request):
        t0 = time.monotonic()
        identifier = (request.data.get("username") or request.data.get("email") or "").strip()
        password = request.data.get("password") or ""

        if not identifier or not password:
            return Response(
                {"detail": "Username or email and password are required."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        ip = get_client_ip(request) or "unknown"
        ua = (request.META.get("HTTP_USER_AGENT") or "")[:120]
        lock_key = f"admin_bac:login_fail:{identifier.lower()}:{ip}"
        fail_count = int(cache.get(lock_key) or 0)
        if fail_count >= 5:
            logger.warning("Admin login locked (ip=%s ua=%r)", ip, ua)
            return Response(
                {"detail": "Too many failed login attempts. Please wait 10 seconds and try again."},
                status=status.HTTP_429_TOO_MANY_REQUESTS,
            )
        if not verify_turnstile_if_required(request, fail_count):
            return Response(
                {"detail": "Verification challenge required.", "captcha_required": True},
                status=status.HTTP_403_FORBIDDEN,
            )

        user_qs = User.objects.only(
            "id",
            "username",
            "email",
            "first_name",
            "last_name",
            "password",
            "is_active",
            "is_staff",
            "active_session_id",
        )
        if "@" in identifier:
            lowered = identifier.lower()
            user = user_qs.filter(email=lowered).first() or user_qs.filter(
                email__iexact=identifier
            ).first()
        else:
            user = user_qs.filter(username=identifier).first() or user_qs.filter(
                username__iexact=identifier
            ).first()

        if user is None or not user.check_password(password):
            increment_lockout_counter(lock_key, timeout=10)
            logger.warning("Failed admin login attempt (ip=%s ua=%r)", ip, ua)
            return Response(
                {"detail": "Invalid admin credentials."},
                status=status.HTTP_401_UNAUTHORIZED,
            )

        cache.delete(lock_key)

        if not user.is_active:
            return Response(
                {"detail": "This account is suspended."},
                status=status.HTTP_403_FORBIDDEN,
            )

        if not user.is_staff:
            return Response(
                {"detail": "Admin privileges are required to sign in here."},
                status=status.HTTP_403_FORBIDDEN,
            )

        sid = uuid.uuid4().hex
        if hasattr(user, "active_session_id"):
            user.active_session_id = sid
            user.save(update_fields=["active_session_id"])

        refresh = RefreshToken.for_user(user)
        refresh.set_exp(lifetime=timedelta(hours=12))
        refresh["sid"] = sid
        access = refresh.access_token
        access["sid"] = sid

        response = Response(
            {
                "access": str(access),
                "refresh": str(refresh),
                "user": {
                    "id": user.id,
                    "username": user.username,
                    "email": user.email,
                    "full_name": user.get_full_name() or user.username,
                    "is_staff": user.is_staff,
                },
            },
            status=status.HTTP_200_OK,
        )
        response.set_cookie(
            "refresh_token",
            str(refresh),
            max_age=12 * 3600,
            httponly=True,
            secure=not settings.DEBUG,
            samesite="Lax",
        )
        logger.debug("Admin login ok (user_id=%s auth_ms=%d)", user.id, int((time.monotonic() - t0) * 1000))
        return response


class AdminLogoutView(APIView):
    permission_classes = [IsAuthenticated]

    def post(self, request):
        refresh_token = (
            request.data.get("refresh") or request.COOKIES.get("refresh_token") or ""
        ).strip()
        if refresh_token:
            try:
                token = RefreshToken(refresh_token)
                token.blacklist()
            except TokenError:
                pass

        user = request.user
        if hasattr(user, "active_session_id"):
            user.active_session_id = f"revoked:{uuid.uuid4().hex}"
            user.save(update_fields=["active_session_id"])

        response = Response({"detail": "Signed out."}, status=status.HTTP_200_OK)
        response.delete_cookie("refresh_token")
        return response


class AdminMeView(APIView):
    permission_classes = [IsAdminStaff]

    def get(self, request):
        user = request.user
        return Response(
            {
                "id": user.id,
                "username": user.username,
                "email": user.email,
                "full_name": user.get_full_name() or user.username,
                "is_staff": user.is_staff,
            }
        )


def _serialize_pending_user(user) -> dict:
    admission = getattr(user, "admission_form", None)
    if admission is None:
        admission_status = {
            "has_form": False,
            "is_complete": False,
            "missing_count": 25,
        }
    else:
        missing = admission.missing_required_fields()
        admission_status = {
            "has_form": True,
            "is_complete": len(missing) == 0,
            "missing_count": len(missing),
        }
    return {
        "id": user.id,
        "student_code": user.student_code or "",
        "name": (user.get_full_name() or "").strip() or user.username,
        "email": user.email,
        "is_verified": bool(user.is_verified),
        "is_approved": bool(user.is_approved),
        "date_joined": user.date_joined.isoformat() if user.date_joined else None,
        "admission_status": admission_status,
    }


class PendingStudentListView(APIView):
    """Admin-only list of newly signed-up students awaiting admin approval."""

    permission_classes = [IsAdminStaff]

    def get(self, _request):
        pending_users = (
            User.objects.select_related("admission_form")
            .filter(
                is_staff=False,
                is_superuser=False,
                is_verified=True,
                is_approved=False,
                student_code__isnull=False,
            )
            .exclude(student_code="")
            .order_by("-date_joined")
        )
        serialized = [_serialize_pending_user(u) for u in pending_users]
        return Response({"users": serialized, "count": len(serialized)})


class PendingStudentAdmissionFormView(APIView):
    """Admin-only preview of a student's submitted Admission Form."""

    permission_classes = [IsAdminStaff]

    def get(self, _request, pk: int):
        from accounts.models import AdmissionForm
        from accounts.serializers import AdmissionFormSerializer

        student_user = get_object_or_404(User, pk=pk, is_staff=False, is_superuser=False)
        admission = AdmissionForm.objects.filter(user=student_user).first()
        if admission is None:
            return Response(
                {
                    "has_form": False,
                    "is_complete": False,
                    "missing_fields": ["admission_form"],
                    "form": None,
                },
                status=status.HTTP_200_OK,
            )
        missing = admission.missing_required_fields()
        return Response(
            {
                "has_form": True,
                "is_complete": len(missing) == 0,
                "missing_fields": missing,
                "form": AdmissionFormSerializer(admission).data,
            },
            status=status.HTTP_200_OK,
        )


ALLOWED_VERIFICATION_COURSES = ("IELTS", "PTE", "Duolingo", "Spoken English")
ALLOWED_VERIFICATION_SHIFTS = ("Morning", "Evening")
LEGACY_COURSE_ALIASES = {"English Spoken": "Spoken English"}


class ApprovePendingStudentView(APIView):
    """Atomically approves a pending student, enrolls into All Students/Finance, and emails approval."""

    permission_classes = [IsAdminStaff]
    throttle_classes = [AdminMutationThrottle]

    def post(self, request, pk: int):
        data = request.data if isinstance(request.data, dict) else {}

        raw_name = data.get("name")
        if raw_name is not None and not str(raw_name).strip():
            return Response(
                {"detail": "Student name cannot be empty."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        raw_start_date = data.get("start_date")
        if raw_start_date is not None and str(raw_start_date).strip():
            try:
                resolved_start_date = dt_date.fromisoformat(str(raw_start_date).strip())
            except ValueError:
                return Response(
                    {"detail": "Invalid start_date format (expected YYYY-MM-DD)."},
                    status=status.HTTP_400_BAD_REQUEST,
                )
        else:
            resolved_start_date = timezone.localdate()

        raw_course = data.get("course")
        if raw_course is not None and str(raw_course).strip():
            resolved_course = str(raw_course).strip()
            resolved_course = LEGACY_COURSE_ALIASES.get(resolved_course, resolved_course)
            if resolved_course not in ALLOWED_VERIFICATION_COURSES:
                return Response(
                    {
                        "detail": "Course must be one of: IELTS, PTE, Duolingo, Spoken English.",
                    },
                    status=status.HTTP_400_BAD_REQUEST,
                )
        else:
            resolved_course = "IELTS"

        raw_fees = data.get("fees")
        if raw_fees is not None and str(raw_fees).strip() != "":
            try:
                resolved_fees = int(raw_fees)
            except (TypeError, ValueError):
                return Response(
                    {"detail": "Fees must be a valid whole number."},
                    status=status.HTTP_400_BAD_REQUEST,
                )
            if resolved_fees <= 0:
                return Response(
                    {"detail": "Fees must be greater than 0."},
                    status=status.HTTP_400_BAD_REQUEST,
                )
        else:
            resolved_fees = DEFAULT_STANDARD_FEE

        raw_shift = data.get("shift")
        if raw_shift is not None and str(raw_shift).strip():
            resolved_shift = str(raw_shift).strip().title()
            if resolved_shift not in ALLOWED_VERIFICATION_SHIFTS:
                return Response(
                    {"detail": "Shift must be either Morning or Evening."},
                    status=status.HTTP_400_BAD_REQUEST,
                )
        else:
            resolved_shift = "Morning"

        with transaction.atomic():
            user = (
                User.objects.select_for_update()
                .filter(pk=pk, is_staff=False, is_superuser=False)
                .first()
            )
            if user is None:
                return Response({"detail": "Student account not found."}, status=status.HTTP_404_NOT_FOUND)

            existing_name = (user.get_full_name() or "").strip() or user.username
            resolved_name = str(raw_name).strip() if raw_name is not None else existing_name

            was_approved = user.is_approved
            user.is_approved = True
            user.is_active = True
            update_fields = ["is_approved", "is_active"]
            if raw_name is not None:
                parts = resolved_name.split(None, 1)
                user.first_name = parts[0][:150]
                user.last_name = parts[1][:150] if len(parts) > 1 else ""
                update_fields.extend(["first_name", "last_name"])
            user.save(update_fields=update_fields)

            if user.student_code:
                AdminStudent.objects.update_or_create(
                    student_id=user.student_code,
                    defaults={
                        "name": resolved_name,
                        "course": resolved_course,
                        "shift": resolved_shift,
                        "standard_fee": resolved_fees,
                        "status": AdminStudent.Status.ACTIVE,
                        "start_date": resolved_start_date,
                        "enrolled_at": resolved_start_date,
                        "linked_user_email": user.email or "",
                    },
                )

            if not was_approved and user.email:
                target_email = user.email
                student_code = user.student_code or ""
                transaction.on_commit(
                    lambda: dispatch_email_async(
                        send_account_approved_email,
                        target_email,
                        student_code,
                        resolved_name,
                    )
                )

        return Response(
            {
                "user": _serialize_pending_user(user),
                "enrollment": {
                    "name": resolved_name,
                    "start_date": resolved_start_date.isoformat(),
                    "course": resolved_course,
                    "fees": resolved_fees,
                },
            },
            status=status.HTTP_200_OK,
        )


class DeletePendingStudentView(APIView):
    """Atomically deletes a non-staff student account and associated auth/activity records."""

    permission_classes = [IsAdminStaff]
    throttle_classes = [AdminMutationThrottle]

    def delete(self, _request, pk: int):
        with transaction.atomic():
            user = (
                User.objects.select_for_update()
                .filter(pk=pk, is_staff=False, is_superuser=False)
                .first()
            )
            if user is None:
                return Response({"detail": "Student account not found."}, status=status.HTTP_404_NOT_FOUND)

            if user.email:
                EmailOTP.objects.filter(email__iexact=user.email).delete()
            user.delete()

        return Response(status=status.HTTP_204_NO_CONTENT)
