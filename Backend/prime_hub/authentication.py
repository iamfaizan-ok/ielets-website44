from datetime import datetime, timedelta, timezone as dt_timezone
import uuid

from django.conf import settings
from django.core.cache import cache
import jwt
from rest_framework.authentication import BaseAuthentication
from rest_framework.exceptions import AuthenticationFailed
from rest_framework.permissions import BasePermission

from accounts.permissions import increment_lockout_counter
from .models import PrimeHubUser

ACCESS_LIFETIME = timedelta(minutes=30)
REFRESH_LIFETIME = timedelta(days=7)
LOCKOUT_MAX_ATTEMPTS = 5
LOCKOUT_WINDOW_SECONDS = 15 * 60


def get_client_ip(request) -> str:
    forwarded = request.META.get("HTTP_X_FORWARDED_FOR")
    if forwarded:
        return forwarded.split(",")[0].strip()
    return request.META.get("REMOTE_ADDR") or "unknown"


def _lockout_keys(user_id: str, ip: str) -> tuple[str, str]:
    return (
        f"prime_hub:login_fail:uid:{user_id}",
        f"prime_hub:login_fail:uid_ip:{user_id}:{ip}",
    )


def is_login_locked(user_id: str, ip: str) -> bool:
    _, k_uid_ip = _lockout_keys(user_id, ip)
    try:
        return int(cache.get(k_uid_ip) or 0) >= LOCKOUT_MAX_ATTEMPTS
    except Exception:
        return False


def record_failed_login(user_id: str, ip: str) -> int:
    k_uid, k_uid_ip = _lockout_keys(user_id, ip)
    uid_count = increment_lockout_counter(k_uid, timeout=LOCKOUT_WINDOW_SECONDS)
    increment_lockout_counter(k_uid_ip, timeout=LOCKOUT_WINDOW_SECONDS)
    return uid_count


def clear_failed_logins(user_id: str, ip: str) -> None:
    k_uid, k_uid_ip = _lockout_keys(user_id, ip)
    try:
        cache.delete(k_uid)
        cache.delete(k_uid_ip)
    except Exception:
        pass


def issue_prime_hub_tokens(user: PrimeHubUser) -> dict[str, str]:
    now = datetime.now(dt_timezone.utc)
    access_payload = {
        "type": "prime_hub_access",
        "sub": user.user_id,
        "role": user.role,
        "jti": uuid.uuid4().hex,
        "iat": int(now.timestamp()),
        "exp": int((now + ACCESS_LIFETIME).timestamp()),
    }
    refresh_payload = {
        "type": "prime_hub_refresh",
        "sub": user.user_id,
        "role": user.role,
        "jti": uuid.uuid4().hex,
        "iat": int(now.timestamp()),
        "exp": int((now + REFRESH_LIFETIME).timestamp()),
    }
    return {
        "access": jwt.encode(access_payload, settings.SECRET_KEY, algorithm="HS256"),
        "refresh": jwt.encode(refresh_payload, settings.SECRET_KEY, algorithm="HS256"),
    }


def decode_prime_hub_token(raw_token: str, expected_type: str) -> dict:
    try:
        payload = jwt.decode(raw_token, settings.SECRET_KEY, algorithms=["HS256"])
    except jwt.PyJWTError as exc:
        raise AuthenticationFailed("Invalid or expired Prime Hub token.") from exc

    if payload.get("type") != expected_type:
        raise AuthenticationFailed("Invalid token type.")

    jti = payload.get("jti")
    if jti and cache.get(f"prime_hub:revoked:{jti}"):
        raise AuthenticationFailed("Token has been revoked.")

    return payload


def revoke_prime_hub_token(raw_token: str) -> None:
    if not raw_token:
        return
    try:
        payload = jwt.decode(
            raw_token,
            settings.SECRET_KEY,
            algorithms=["HS256"],
            options={"verify_exp": False},
        )
    except jwt.PyJWTError:
        return
    jti = payload.get("jti")
    if jti:
        cache.set(f"prime_hub:revoked:{jti}", True, timeout=int(REFRESH_LIFETIME.total_seconds()))


class PrimeHubJWTAuthentication(BaseAuthentication):
    def authenticate_header(self, request) -> str:
        return 'Bearer realm="prime-hub"'

    def authenticate(self, request):
        auth_header = request.META.get("HTTP_AUTHORIZATION", "")
        if not auth_header.startswith("Bearer "):
            return None
        raw_token = auth_header.split(" ", 1)[1].strip()
        if not raw_token:
            return None

        payload = decode_prime_hub_token(raw_token, "prime_hub_access")
        user_id = payload.get("sub")
        user = PrimeHubUser.objects.filter(user_id=user_id).first()
        if user is None or not user.is_active:
            raise AuthenticationFailed("Account not found or inactive.")
        return (user, payload)


class IsPrimeHubAuthenticated(BasePermission):
    def has_permission(self, request, view):
        return isinstance(getattr(request, "user", None), PrimeHubUser) and request.user.is_active


class IsPrimeHubAdmin(BasePermission):
    message = "Admin role required."

    def has_permission(self, request, view):
        user = getattr(request, "user", None)
        return isinstance(user, PrimeHubUser) and user.is_active and user.role == PrimeHubUser.Role.ADMIN


class IsPrimeHubStudent(BasePermission):
    message = "Student role required."

    def has_permission(self, request, view):
        user = getattr(request, "user", None)
        return isinstance(user, PrimeHubUser) and user.is_active and user.role == PrimeHubUser.Role.STUDENT
