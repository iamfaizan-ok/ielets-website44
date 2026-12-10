import uuid

from django.contrib.auth import get_user_model
from django.db import transaction
from rest_framework import status
from rest_framework.permissions import AllowAny, IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView
from rest_framework_simplejwt.exceptions import TokenError
from rest_framework_simplejwt.tokens import RefreshToken

from accounts.models import EmailOTP
from accounts.services import dispatch_email_async, send_account_approved_email
from admin_bac.all_students.models import AdminStudent

from .permissions import AdminAuthThrottle, IsAdminStaff

User = get_user_model()


class AdminBacHealthView(APIView):
    permission_classes = [AllowAny]

    def get(self, _request):
        return Response({"status": "ok", "app": "admin_bac"})


class AdminLoginView(APIView):
    permission_classes = [AllowAny]
    throttle_classes = [AdminAuthThrottle]

    def post(self, request):
        identifier = (request.data.get("username") or request.data.get("email") or "").strip()
        password = request.data.get("password") or ""

        if not identifier or not password:
            return Response(
                {"detail": "Username or email and password are required."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        if "@" in identifier:
            user = User.objects.filter(email__iexact=identifier).first()
        else:
            user = User.objects.filter(username__iexact=identifier).first()

        if user is None or not user.check_password(password):
            return Response(
                {"detail": "Invalid admin credentials."},
                status=status.HTTP_401_UNAUTHORIZED,
            )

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
        refresh["sid"] = sid
        access = refresh.access_token
        access["sid"] = sid

        return Response(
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


class AdminLogoutView(APIView):
    permission_classes = [IsAuthenticated]

    def post(self, request):
        refresh_token = (request.data.get("refresh") or "").strip()
        if refresh_token:
            try:
                token = RefreshToken(refresh_token)
                token.blacklist()
            except TokenError:
                pass

        user = request.user
        if hasattr(user, "active_session_id"):
            user.active_session_id = ""
            user.save(update_fields=["active_session_id"])

        return Response({"detail": "Signed out."}, status=status.HTTP_200_OK)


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
    return {
        "id": user.id,
        "student_code": user.student_code or "",
        "name": (user.get_full_name() or "").strip() or user.username,
        "email": user.email,
        "is_verified": bool(user.is_verified),
        "is_approved": bool(user.is_approved),
        "date_joined": user.date_joined.isoformat() if user.date_joined else None,
    }


class PendingStudentListView(APIView):
    """Admin-only list of newly signed-up students awaiting admin approval."""

    permission_classes = [IsAdminStaff]

    def get(self, _request):
        pending_users = (
            User.objects.filter(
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


class ApprovePendingStudentView(APIView):
    """Atomically approves a pending student and emails an approval confirmation."""

    permission_classes = [IsAdminStaff]

    def post(self, _request, pk: int):
        with transaction.atomic():
            user = (
                User.objects.select_for_update()
                .filter(pk=pk, is_staff=False, is_superuser=False)
                .first()
            )
            if user is None:
                return Response({"detail": "Student account not found."}, status=status.HTTP_404_NOT_FOUND)

            was_approved = user.is_approved
            user.is_approved = True
            user.is_active = True
            user.save(update_fields=["is_approved", "is_active"])

            full_name = (user.get_full_name() or "").strip() or user.username
            if user.student_code:
                AdminStudent.objects.get_or_create(
                    student_id=user.student_code,
                    defaults={"name": full_name},
                )

            if not was_approved and user.email:
                target_email = user.email
                student_code = user.student_code or ""
                transaction.on_commit(
                    lambda: dispatch_email_async(
                        send_account_approved_email,
                        target_email,
                        student_code,
                        full_name,
                    )
                )

        return Response({"user": _serialize_pending_user(user)}, status=status.HTTP_200_OK)


class DeletePendingStudentView(APIView):
    """Atomically deletes a non-staff student account and associated auth/activity records."""

    permission_classes = [IsAdminStaff]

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
