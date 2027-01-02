"""Dual JWT authentication: Django SimpleJWT + Supabase Auth JWT (HS256/RS256)."""

from functools import lru_cache

from django.conf import settings
from django.contrib.auth import get_user_model
import jwt
from jwt import PyJWKClient
from rest_framework.exceptions import AuthenticationFailed
from rest_framework_simplejwt.authentication import JWTAuthentication
from rest_framework_simplejwt.exceptions import InvalidToken, TokenError

User = get_user_model()


@lru_cache(maxsize=4)
def _get_jwk_client(jwks_uri: str) -> PyJWKClient:
    """Caches PyJWKClient per JWKS URI so its in-memory key cache persists across requests."""
    return PyJWKClient(jwks_uri, cache_keys=True, lifespan=300)


class SupabaseOrSimpleJWTAuthentication(JWTAuthentication):
    """Validates SimpleJWT first; falls back to Supabase HS256/RS256 JWT."""

    def authenticate_header(self, request) -> str:
        return 'Bearer realm="api"'

    def authenticate(self, request):
        header = self.get_header(request)
        raw_token = self.get_raw_token(header) if header is not None else None
        if raw_token is None:
            cookie_token = request.COOKIES.get("access_token")
            if cookie_token:
                raw_token = cookie_token.encode("utf-8")
        if raw_token is None:
            return None

        # 1. Try SimpleJWT
        try:
            validated_token = self.get_validated_token(raw_token)
            user = self.get_user(validated_token)
            if not user.is_active:
                raise AuthenticationFailed("User account is suspended.")
            token_sid = validated_token.get("sid")
            if user.active_session_id and token_sid != user.active_session_id:
                raise AuthenticationFailed(
                    "Session invalidated because your account signed in on another device or was reset."
                )
            if validated_token.get("scope") == "academic_record_only":
                allowed_prefixes = (
                    "/api/accounts/academic-record/",
                    "/api/accounts/student-academic/",
                    "/api/accounts/me/",
                    "/api/accounts/logout/",
                    "/api/accounts/token/refresh/",
                )
                if not any(request.path.startswith(p) for p in allowed_prefixes):
                    raise AuthenticationFailed(
                        "Academic-record-only session cannot access IELTS practice or test endpoints."
                    )
            return user, validated_token
        except (InvalidToken, TokenError):
            pass

        # 2. Fallback to Supabase JWT
        payload = self._decode_supabase_token(raw_token)
        sub = payload.get("sub")
        email = (payload.get("email") or "").strip().lower()
        if not sub or not email:
            raise AuthenticationFailed("Supabase token missing subject or email.")

        email_confirmed = bool(payload.get("email_confirmed_at"))
        user = User.objects.filter(supabase_uid=sub).first()
        if user is None:
            existing = User.objects.filter(email__iexact=email).first()
            if existing is not None:
                if not existing.is_active:
                    raise AuthenticationFailed("User account is suspended.")
                if existing.supabase_uid and existing.supabase_uid != sub:
                    raise AuthenticationFailed("Email is already linked to another Supabase account.")
                if not existing.supabase_uid:
                    if not email_confirmed:
                        raise AuthenticationFailed(
                            "Supabase email must be confirmed before linking to an existing account."
                        )
                    existing.supabase_uid = sub
                    update_fields = ["supabase_uid"]
                    if not existing.is_verified:
                        existing.is_verified = True
                        update_fields.append("is_verified")
                    existing.save(update_fields=update_fields)
                user = existing
            else:
                user = User.objects.create(
                    email=email,
                    username=email.split("@")[0][:120] + f"_{sub[:6]}",
                    supabase_uid=sub,
                    is_verified=email_confirmed,
                )

        if not user.is_active:
            raise AuthenticationFailed("User account is suspended.")

        return user, payload

    def _decode_supabase_token(self, raw_token: bytes) -> dict:
        supabase_secret = getattr(settings, "SUPABASE_JWT_SECRET", "")
        supabase_url = getattr(settings, "SUPABASE_URL", "").rstrip("/")
        if not supabase_secret and not supabase_url:
            raise AuthenticationFailed("Invalid or expired authentication token.")

        decode_kwargs: dict = {"audience": "authenticated"}
        if supabase_url:
            decode_kwargs["issuer"] = f"{supabase_url}/auth/v1"

        try:
            unverified_header = jwt.get_unverified_header(raw_token)
            alg = unverified_header.get("alg")
            if alg == "RS256" and supabase_url:
                jwks_client = _get_jwk_client(f"{supabase_url}/auth/v1/.well-known/jwks.json")
                signing_key = jwks_client.get_signing_key_from_jwt(raw_token).key
                return jwt.decode(
                    raw_token, signing_key, algorithms=["RS256"], **decode_kwargs
                )
            if alg == "HS256" and supabase_secret:
                return jwt.decode(
                    raw_token, supabase_secret, algorithms=["HS256"], **decode_kwargs
                )
            raise AuthenticationFailed("Invalid or expired authentication token.")
        except jwt.PyJWTError as exc:
            raise AuthenticationFailed("Invalid Supabase token.") from exc
