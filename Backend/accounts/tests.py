"""Security and unit tests for accounts authentication (SimpleJWT + Supabase JWT)."""

from datetime import datetime, timedelta, timezone
from unittest.mock import MagicMock, patch

from cryptography.hazmat.primitives.asymmetric import rsa
from django.contrib.auth import get_user_model
from django.test import TestCase, override_settings
import jwt
from rest_framework.exceptions import AuthenticationFailed
from rest_framework.test import APIRequestFactory

from .authentication import SupabaseOrSimpleJWTAuthentication, _get_jwk_client

User = get_user_model()

SUPABASE_TEST_URL = "https://projref.supabase.co"
SUPABASE_TEST_ISS = f"{SUPABASE_TEST_URL}/auth/v1"
SUPABASE_TEST_SECRET = "test-supabase-hs256-secret-key-at-least-32-bytes"


def _make_hs256_token(
    *,
    sub: str = "supa-uid-123",
    email: str = "user@example.com",
    iss: str = SUPABASE_TEST_ISS,
    aud: str = "authenticated",
    email_confirmed_at: str | None = "2026-01-01T00:00:00Z",
    extra: dict | None = None,
    secret: str = SUPABASE_TEST_SECRET,
) -> str:
    now = datetime.now(timezone.utc)
    payload: dict = {
        "sub": sub,
        "email": email,
        "aud": aud,
        "iss": iss,
        "iat": int(now.timestamp()),
        "exp": int((now + timedelta(minutes=10)).timestamp()),
    }
    if email_confirmed_at is not None:
        payload["email_confirmed_at"] = email_confirmed_at
    if extra:
        payload.update(extra)
    return jwt.encode(payload, secret, algorithm="HS256")


class SupabaseJWTAuthenticationTests(TestCase):
    def setUp(self):
        _get_jwk_client.cache_clear()
        self.factory = APIRequestFactory()
        self.auth = SupabaseOrSimpleJWTAuthentication()

    def _authenticate_token(self, token: str):
        request = self.factory.get("/api/accounts/me/", HTTP_AUTHORIZATION=f"Bearer {token}")
        return self.auth.authenticate(request)

    @override_settings(SUPABASE_URL=SUPABASE_TEST_URL, SUPABASE_JWT_SECRET=SUPABASE_TEST_SECRET)
    def test_rejects_linking_existing_user_without_email_confirmed_at(self):
        existing = User.objects.create_user(
            username="existing_user",
            email="existing@example.com",
            password="StrongPassword123!",
        )
        token = _make_hs256_token(
            sub="supa-new-uid",
            email="existing@example.com",
            email_confirmed_at=None,
        )

        with self.assertRaises(AuthenticationFailed):
            self._authenticate_token(token)

        existing.refresh_from_db()
        self.assertIsNone(existing.supabase_uid)

    @override_settings(SUPABASE_URL=SUPABASE_TEST_URL, SUPABASE_JWT_SECRET=SUPABASE_TEST_SECRET)
    def test_rejects_user_metadata_email_verified_spoof_without_email_confirmed_at(self):
        existing = User.objects.create_user(
            username="spoof_target",
            email="spoof@example.com",
            password="StrongPassword123!",
        )
        token = _make_hs256_token(
            sub="supa-attacker-uid",
            email="spoof@example.com",
            email_confirmed_at=None,
            extra={"user_metadata": {"email_verified": True}},
        )

        with self.assertRaises(AuthenticationFailed):
            self._authenticate_token(token)

        existing.refresh_from_db()
        self.assertIsNone(existing.supabase_uid)

    @override_settings(SUPABASE_URL=SUPABASE_TEST_URL, SUPABASE_JWT_SECRET=SUPABASE_TEST_SECRET)
    def test_links_existing_user_when_email_confirmed_at_present(self):
        existing = User.objects.create_user(
            username="verified_link",
            email="link@example.com",
            password="StrongPassword123!",
        )
        token = _make_hs256_token(
            sub="supa-verified-uid",
            email="LINK@example.com",
            email_confirmed_at="2026-01-01T00:00:00Z",
        )

        user, _ = self._authenticate_token(token)
        self.assertEqual(user.id, existing.id)
        existing.refresh_from_db()
        self.assertEqual(existing.supabase_uid, "supa-verified-uid")

    @override_settings(SUPABASE_URL=SUPABASE_TEST_URL, SUPABASE_JWT_SECRET=SUPABASE_TEST_SECRET)
    def test_rejects_mismatched_supabase_uid_for_same_email(self):
        User.objects.create_user(
            username="bound_user",
            email="bound@example.com",
            password="StrongPassword123!",
            supabase_uid="original-uid",
        )
        token = _make_hs256_token(
            sub="different-uid",
            email="bound@example.com",
            email_confirmed_at="2026-01-01T00:00:00Z",
        )

        with self.assertRaises(AuthenticationFailed):
            self._authenticate_token(token)

    @override_settings(SUPABASE_URL=SUPABASE_TEST_URL, SUPABASE_JWT_SECRET=SUPABASE_TEST_SECRET)
    def test_rejects_invalid_issuer_when_supabase_url_configured(self):
        token = _make_hs256_token(
            sub="supa-uid-bad-iss",
            email="badiss@example.com",
            iss="https://evil.example.com/auth/v1",
        )

        with self.assertRaises(AuthenticationFailed):
            self._authenticate_token(token)

    @override_settings(SUPABASE_URL=SUPABASE_TEST_URL, SUPABASE_JWT_SECRET="")
    def test_rs256_validates_issuer_and_caches_jwks_client(self):
        private_key = rsa.generate_private_key(public_exponent=65537, key_size=2048)
        public_key = private_key.public_key()
        now = datetime.now(timezone.utc)
        token = jwt.encode(
            {
                "sub": "rs256-uid-1",
                "email": "rs256@example.com",
                "aud": "authenticated",
                "iss": SUPABASE_TEST_ISS,
                "email_confirmed_at": "2026-01-01T00:00:00Z",
                "iat": int(now.timestamp()),
                "exp": int((now + timedelta(minutes=10)).timestamp()),
            },
            private_key,
            algorithm="RS256",
            headers={"kid": "test-kid"},
        )

        mock_client = MagicMock()
        mock_client.get_signing_key_from_jwt.return_value = MagicMock(key=public_key)

        with patch("accounts.authentication.PyJWKClient", return_value=mock_client) as jwk_cls:
            user1, _ = self._authenticate_token(token)
            user2, _ = self._authenticate_token(token)

        self.assertEqual(user1.id, user2.id)
        self.assertEqual(user1.supabase_uid, "rs256-uid-1")
        # PyJWKClient must be cached across requests instead of re-instantiated every request
        self.assertEqual(jwk_cls.call_count, 1)

    @override_settings(SUPABASE_URL=SUPABASE_TEST_URL, SUPABASE_JWT_SECRET=SUPABASE_TEST_SECRET)
    def test_rejects_suspended_user(self):
        User.objects.create_user(
            username="suspended_supa",
            email="suspended@example.com",
            password="StrongPassword123!",
            supabase_uid="supa-suspended-uid",
            is_active=False,
        )
        token = _make_hs256_token(sub="supa-suspended-uid", email="suspended@example.com")

        with self.assertRaises(AuthenticationFailed):
            self._authenticate_token(token)

    @override_settings(SUPABASE_URL=SUPABASE_TEST_URL, SUPABASE_JWT_SECRET=SUPABASE_TEST_SECRET)
    def test_rejects_alg_none_token(self):
        now = datetime.now(timezone.utc)
        token = jwt.encode(
            {
                "sub": "alg-none-uid",
                "email": "none@example.com",
                "aud": "authenticated",
                "iss": SUPABASE_TEST_ISS,
                "iat": int(now.timestamp()),
                "exp": int((now + timedelta(minutes=10)).timestamp()),
            },
            key="",
            algorithm="none",
        )
        with self.assertRaises(AuthenticationFailed):
            self._authenticate_token(token)
