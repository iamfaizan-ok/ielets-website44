"""Security and unit tests for accounts authentication (SimpleJWT + Supabase JWT)."""

from datetime import datetime, timedelta, timezone
from unittest.mock import MagicMock, patch

from cryptography.hazmat.primitives.asymmetric import rsa
from django.contrib.auth import get_user_model
from django.test import TestCase, override_settings
import jwt
from rest_framework.exceptions import AuthenticationFailed
from rest_framework.test import APIClient, APIRequestFactory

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


class LoginPerformanceContractTests(TestCase):
    def setUp(self):
        self.client = APIClient()
        self.user = User.objects.create_user(
            username="fastlogin",
            email="fastlogin@example.com",
            password="StrongPassword123!",
            is_verified=True,
        )

    def test_login_returns_user_profile_to_avoid_second_roundtrip(self):
        res = self.client.post(
            "/api/accounts/login/",
            {"email": "fastlogin@example.com", "password": "StrongPassword123!"},
            format="json",
        )
        self.assertEqual(res.status_code, 200)
        self.assertIn("access", res.data)
        self.assertIn("refresh", res.data)
        self.assertIn("user", res.data)
        self.assertEqual(res.data["user"]["email"], "fastlogin@example.com")

    @override_settings(SUPABASE_URL=SUPABASE_TEST_URL, SUPABASE_JWT_SECRET=SUPABASE_TEST_SECRET)
    def test_suspended_user_is_not_mutated_before_rejection(self):
        suspended = User.objects.create_user(
            username="susp_nomutate",
            email="susp_nomutate@example.com",
            password="StrongPassword123!",
            is_active=False,
            is_verified=False,
        )
        token = _make_hs256_token(sub="supa-new-uid", email="susp_nomutate@example.com")
        auth = SupabaseOrSimpleJWTAuthentication()
        req = APIRequestFactory().get("/api/accounts/me/", HTTP_AUTHORIZATION=f"Bearer {token}")
        with self.assertRaises(AuthenticationFailed):
            auth.authenticate(req)
        suspended.refresh_from_db()
        self.assertIsNone(suspended.supabase_uid)
        self.assertFalse(suspended.is_verified)

    def test_token_refresh_endpoint_has_auth_rate_throttle(self):
        from .views import ThrottledTokenRefreshView
        from .permissions import AuthIPRateThrottle

        self.assertIn(AuthIPRateThrottle, ThrottledTokenRefreshView.throttle_classes)

    def test_single_active_session_invalidates_previous_device_token(self):
        login1 = self.client.post(
            "/api/accounts/login/",
            {"email": "fastlogin@example.com", "password": "StrongPassword123!"},
            format="json",
        )
        self.assertEqual(login1.status_code, 200)
        token1 = login1.data["access"]
        refresh1 = login1.data["refresh"]

        login2 = self.client.post(
            "/api/accounts/login/",
            {"email": "fastlogin@example.com", "password": "StrongPassword123!"},
            format="json",
        )
        self.assertEqual(login2.status_code, 200)
        token2 = login2.data["access"]

        # Device 2 works
        self.client.credentials(HTTP_AUTHORIZATION=f"Bearer {token2}")
        self.assertEqual(self.client.get("/api/accounts/me/").status_code, 200)

        # Device 1 access & refresh are invalidated
        self.client.credentials(HTTP_AUTHORIZATION=f"Bearer {token1}")
        self.assertEqual(self.client.get("/api/accounts/me/").status_code, 401)
        self.client.credentials()
        ref_res = self.client.post("/api/accounts/token/refresh/", {"refresh": refresh1}, format="json")
        self.assertEqual(ref_res.status_code, 401)

    def test_admin_can_reset_user_active_session_and_non_admin_blocked(self):
        login = self.client.post(
            "/api/accounts/login/",
            {"email": "fastlogin@example.com", "password": "StrongPassword123!"},
            format="json",
        )
        token = login.data["access"]

        # Non-admin user blocked
        self.client.credentials(HTTP_AUTHORIZATION=f"Bearer {token}")
        self.assertEqual(
            self.client.post(f"/api/accounts/admin/reset-session/{self.user.id}/").status_code,
            403,
        )

        # Staff admin can reset session
        admin = User.objects.create_user(
            username="secadmin",
            email="secadmin@example.com",
            password="StrongPassword123!",
            is_staff=True,
            is_verified=True,
        )
        self.client.force_authenticate(user=admin)
        reset_res = self.client.post(f"/api/accounts/admin/reset-session/{self.user.id}/")
        self.assertEqual(reset_res.status_code, 200)

        # Original student token is now rejected
        self.client.force_authenticate(user=None)
        self.client.credentials(HTTP_AUTHORIZATION=f"Bearer {token}")
        self.assertEqual(self.client.get("/api/accounts/me/").status_code, 401)


def _submit_test_admission(client: APIClient, email: str, full_name: str = "Ayesha Malik") -> str:
    res = client.post(
        "/api/accounts/admission-form/",
        {
            "full_name": full_name,
            "date_of_birth": "2002-05-14",
            "gender": "Female",
            "cnic_or_passport": "35202-1234567-1",
            "mobile_whatsapp": "03001234567",
            "email": email,
            "occupation": "Student",
            "current_address": "Model Town, Lahore",
            "course": "IELTS",
            "preferred_shift": "Morning",
            "preferred_class_timing": "9:00 AM - 11:00 AM",
            "admission_date": "2027-01-02",
            "study_destination": "UK",
            "purpose": "Study",
            "target_band": "7.5",
            "parent_name": "Tariq Malik",
            "parent_relationship": "Father",
            "parent_contact": "03007654321",
            "parent_occupation": "Business",
            "parent_address": "",
            "last_qualification": "BS",
            "school_college": "Punjab University",
            "currently_studying_working": "Studying",
            "ielts_pte_taken_before": False,
            "previous_test_type": "",
            "previous_score": "",
            "declaration_accepted": True,
            "student_signature": full_name,
            "declaration_date": "2027-01-02",
        },
        format="json",
    )
    assert res.status_code == 201, res.data
    return res.data["admission_token"]


class TwoStepSignupAndAccountIdEmailTests(TestCase):
    def setUp(self):
        self.client = APIClient()

    @override_settings(
        EMAIL_BACKEND="django.core.mail.backends.locmem.EmailBackend",
        EMAIL_HOST_USER="fa4756309@gmail.com",
        EMAIL_HOST_PASSWORD="app-password",
        DEFAULT_FROM_EMAIL="Bandora IELTS <fa4756309@gmail.com>",
    )
    def test_signup_blocked_without_admission_form(self):
        res = self.client.post(
            "/api/accounts/signup/",
            {
                "email": "blocked@example.com",
                "password": "StrongPassword123!",
                "confirm_password": "StrongPassword123!",
            },
            format="json",
        )
        self.assertEqual(res.status_code, 400)
        self.assertFalse(User.objects.filter(email="blocked@example.com").exists())

    @override_settings(
        EMAIL_BACKEND="django.core.mail.backends.locmem.EmailBackend",
        EMAIL_HOST_USER="fa4756309@gmail.com",
        EMAIL_HOST_PASSWORD="app-password",
        DEFAULT_FROM_EMAIL="Bandora IELTS <fa4756309@gmail.com>",
    )
    def test_signup_sends_only_otp_and_verify_otp_sends_permanent_account_id(self):
        from django.contrib.auth.hashers import make_password
        from django.core import mail
        from .models import AdmissionForm, EmailOTP

        token = _submit_test_admission(self.client, "student@example.com", "Ayesha Malik")
        signup_res = self.client.post(
            "/api/accounts/signup/",
            {
                "email": "student@example.com",
                "password": "StrongPassword123!",
                "confirm_password": "StrongPassword123!",
                "admission_token": token,
            },
            format="json",
        )
        self.assertEqual(signup_res.status_code, 201)
        # User must NOT be saved in DB until OTP verification succeeds
        self.assertFalse(User.objects.filter(email="student@example.com").exists())

        # Email 1: OTP only — must go strictly to student@example.com (never sender/admin)
        self.assertEqual(len(mail.outbox), 1)
        email1 = mail.outbox[0]
        self.assertEqual(email1.to, ["student@example.com"])
        self.assertNotIn("fa4756309@gmail.com", email1.to)
        self.assertEqual(email1.subject, "Your Bandora IELTS Email Verification Code")
        self.assertNotIn("StrongPassword123!", email1.body)

        # Verify OTP -> creates verified User in DB and triggers Email 2 via transaction.on_commit
        EmailOTP.objects.filter(email="student@example.com").update(otp_hash=make_password("7391"))
        with self.captureOnCommitCallbacks(execute=True):
            verify_res = self.client.post(
                "/api/accounts/verify-otp/",
                {"email": "student@example.com", "otp": "7391"},
                format="json",
            )
        self.assertEqual(verify_res.status_code, 200)
        self.assertTrue(verify_res.data["valid"])
        user = User.objects.get(email="student@example.com")
        self.assertTrue(user.is_verified)
        self.assertRegex(user.student_code, r"^\d{4}$")
        self.assertEqual(verify_res.data["student_code"], user.student_code)
        self.assertEqual(verify_res.data["email"], "student@example.com")

        # Email 2: Permanent 4-Digit Account ID delivered strictly to student@example.com
        self.assertEqual(len(mail.outbox), 2)
        email2 = mail.outbox[1]
        self.assertEqual(email2.to, ["student@example.com"])
        self.assertNotIn("fa4756309@gmail.com", email2.to)
        self.assertEqual(email2.subject, "Your Prime IELTS Account ID")
        self.assertIn(f"Your 4-digit Account ID is: {user.student_code}", email2.body)
        self.assertNotIn("StrongPassword123!", email2.body)

    @override_settings(
        EMAIL_BACKEND="django.core.mail.backends.locmem.EmailBackend",
        EMAIL_HOST_USER="fa4756309@gmail.com",
        EMAIL_HOST_PASSWORD="app-password",
        DEFAULT_FROM_EMAIL="Bandora IELTS <fa4756309@gmail.com>",
    )
    def test_abandoned_signup_does_not_save_user_and_allows_retry_and_rejects_typo_domain(self):
        # 1. Typo domain (@gamil.com) is rejected without creating any User
        typo_res = self.client.post(
            "/api/accounts/signup/",
            {
                "first_name": "Faizan",
                "last_name": "Aslam",
                "email": "fa4756309@gamil.com",
                "password": "StrongPassword123!",
                "confirm_password": "StrongPassword123!",
            },
            format="json",
        )
        self.assertEqual(typo_res.status_code, 400)
        self.assertFalse(User.objects.filter(email="fa4756309@gamil.com").exists())

        # 2. First signup with valid email stages in cache only (not saved in DB)
        retry_token = _submit_test_admission(self.client, "retry.user@example.com", "Faizan Aslam")
        first_res = self.client.post(
            "/api/accounts/signup/",
            {
                "email": "retry.user@example.com",
                "password": "StrongPassword123!",
                "confirm_password": "StrongPassword123!",
                "admission_token": retry_token,
            },
            format="json",
        )
        self.assertEqual(first_res.status_code, 201)
        self.assertFalse(User.objects.filter(email="retry.user@example.com").exists())

        # 3. Retrying signup with the same unverified email succeeds (does not say already registered)
        retry_res = self.client.post(
            "/api/accounts/signup/",
            {
                "email": "retry.user@example.com",
                "password": "NewStrongPassword123!",
                "confirm_password": "NewStrongPassword123!",
                "admission_token": retry_token,
            },
            format="json",
        )
        self.assertEqual(retry_res.status_code, 201)
        self.assertFalse(User.objects.filter(email="retry.user@example.com").exists())


class StudentAcademicSelfReportTests(TestCase):
    def setUp(self):
        self.client = APIClient()
        self.student1 = User.objects.create_user(
            username="acad_s1",
            email="s1@example.com",
            password="StrongPassword123!",
            first_name="Ali",
            last_name="Raza",
            is_verified=True,
            is_approved=True,
        )
        self.student2 = User.objects.create_user(
            username="acad_s2",
            email="s2@example.com",
            password="StrongPassword123!",
            first_name="Sara",
            last_name="Khan",
            is_verified=True,
            is_approved=True,
        )

    def test_unauthenticated_blocked_and_student_only_sees_own_finance_and_attendance(self):
        from datetime import date
        from admin_bac.all_students.models import AdminStudent
        from admin_bac.attendance.models import AttendanceRecord
        from admin_bac.finance.models import FeePayment

        self.assertEqual(self.client.get("/api/accounts/student-academic/").status_code, 401)

        enroll1, _ = AdminStudent.objects.update_or_create(
            student_id=self.student1.student_code,
            defaults={
                "name": "Ali Raza",
                "course": "IELTS",
                "standard_fee": 60000,
                "start_date": date(2026, 12, 11),
            },
        )
        FeePayment.objects.create(student=enroll1, amount=25000, note="1st installment")
        AttendanceRecord.objects.create(student=enroll1, date=date(2026, 12, 10), is_present=True)
        AttendanceRecord.objects.create(student=enroll1, date=date(2026, 12, 11), is_present=False)

        enroll2, _ = AdminStudent.objects.update_or_create(
            student_id=self.student2.student_code,
            defaults={
                "name": "Sara Khan",
                "course": "PTE",
                "standard_fee": 45000,
            },
        )
        FeePayment.objects.create(student=enroll2, amount=45000, note="Full")

        # Authenticate as student1 and attempt ?student_id override -> must still only return student1
        self.client.force_authenticate(user=self.student1)
        res = self.client.get(
            f"/api/accounts/student-academic/?student_id={self.student2.student_code}"
        )
        self.assertEqual(res.status_code, 200)
        self.assertEqual(res.data["student"]["student_code"], self.student1.student_code)
        self.assertEqual(res.data["finance"]["total_fee"], 60000)
        self.assertEqual(res.data["finance"]["paid_amount"], 25000)
        self.assertEqual(res.data["finance"]["remaining_balance"], 35000)
        self.assertEqual(res.data["finance"]["payment_status"], "Partial")
        self.assertEqual(res.data["finance"]["course"], "IELTS")
        self.assertEqual(res.data["attendance"]["total_sessions"], 2)
        self.assertEqual(res.data["attendance"]["present_count"], 1)
        self.assertEqual(res.data["attendance"]["absent_count"], 1)
        self.assertEqual(res.data["attendance"]["attendance_percentage"], 50)

    def test_student_code_login_locks_out_after_5_failed_attempts(self):
        from django.core.cache import cache

        cache.clear()
        for _ in range(5):
            res = self.client.post(
                "/api/accounts/login/",
                {"student_code": self.student1.student_code, "password": "WrongPassword!999"},
                format="json",
            )
            self.assertEqual(res.status_code, 401)

        locked = self.client.post(
            "/api/accounts/login/",
            {"student_code": self.student1.student_code, "password": "StrongPassword123!"},
            format="json",
        )
        self.assertEqual(locked.status_code, 429)
        cache.clear()

    def test_increment_lockout_counter_is_atomic_and_fails_open(self):
        from django.core.cache import cache
        from .permissions import increment_lockout_counter

        cache.clear()
        self.assertEqual(increment_lockout_counter("test:lock:1", timeout=60), 1)
        self.assertEqual(increment_lockout_counter("test:lock:1", timeout=60), 2)
        with patch("accounts.permissions.cache.add", side_effect=ConnectionError("redis down")):
            self.assertEqual(increment_lockout_counter("test:lock:down", timeout=60), 0)
        cache.clear()

    def test_sliding_window_throttle_lua_and_fail_open(self):
        from unittest.mock import MagicMock, patch
        from rest_framework.test import APIRequestFactory
        from .permissions import AuthIPRateThrottle

        throttle = AuthIPRateThrottle()
        req = APIRequestFactory().post("/api/accounts/login/")
        mock_conn = MagicMock()
        # Simulate blocked response from Lua: [0, oldest_ts]
        mock_conn.eval.return_value = [0, 1000.0]
        with patch("accounts.permissions._get_redis_conn", return_value=mock_conn), patch(
            "accounts.permissions.time.time", return_value=1010.0
        ):
            self.assertFalse(throttle.allow_request(req, None))
            self.assertGreater(throttle.wait(), 0)

        # Fail-open when Redis raises ConnectionError
        mock_conn.eval.side_effect = ConnectionError("redis down")
        with patch("accounts.permissions._get_redis_conn", return_value=mock_conn):
            self.assertTrue(throttle.allow_request(req, None))

    def test_health_and_readiness_endpoints(self):
        health = self.client.get("/api/health/")
        self.assertEqual(health.status_code, 200)
        self.assertEqual(health.json(), {"status": "ok"})

        ready = self.client.get("/api/ready/")
        self.assertEqual(ready.status_code, 200)
        self.assertEqual(ready.json()["db"], "ok")

    @override_settings(TURNSTILE_SECRET_KEY="test-turnstile-secret")
    def test_turnstile_challenge_enforced_after_3_failures_when_configured(self):
        from django.core.cache import cache
        from .permissions import verify_turnstile_if_required

        cache.clear()
        req = self.client.post(
            "/api/accounts/login/",
            {"student_code": self.student1.student_code, "password": "x"},
            format="json",
        ).wsgi_request
        # Below threshold (0 failures): no challenge required
        self.assertTrue(verify_turnstile_if_required(req, failure_count=0))
        # At threshold (3 failures) without token: challenge required -> False
        self.assertFalse(verify_turnstile_if_required(req, failure_count=3))
        cache.clear()

    def test_duplicate_email_signup_never_overwrites_existing_user(self):
        unverified = User.objects.create_user(
            username="dup_unverified",
            email="dupuser@example.com",
            password="OriginalPassword123!",
            first_name="Original",
            is_verified=False,
        )
        res = self.client.post(
            "/api/accounts/signup/",
            {
                "first_name": "Attacker",
                "last_name": "Name",
                "email": "DupUser@Example.com",
                "password": "AttackerPassword999!",
                "confirm_password": "AttackerPassword999!",
            },
            format="json",
        )
        self.assertEqual(res.status_code, 400)
        unverified.refresh_from_db()
        self.assertTrue(unverified.check_password("OriginalPassword123!"))
        self.assertEqual(unverified.first_name, "Original")

    def test_two_user_private_api_headers_prevent_cdn_and_cross_user_leakage(self):
        self.client.force_authenticate(user=self.student1)
        res1 = self.client.get("/api/accounts/me/")
        self.assertEqual(res1.status_code, 200)
        self.assertEqual(res1.data["email"], self.student1.email)
        self.assertEqual(res1["Cache-Control"], "private, no-store")
        self.assertEqual(res1.get("Pragma"), "no-cache")
        vary = res1.get("Vary", "")
        self.assertIn("Authorization", vary)
        self.assertIn("Cookie", vary)

        self.client.force_authenticate(user=self.student2)
        res2 = self.client.get("/api/accounts/me/")
        self.assertEqual(res2.status_code, 200)
        self.assertEqual(res2.data["email"], self.student2.email)
        self.assertNotEqual(res1.data["email"], res2.data["email"])

    def test_get_client_ip_ignores_spoofed_xff_by_default(self):
        from rest_framework.test import APIRequestFactory
        from .models import get_client_ip

        factory = APIRequestFactory()
        req = factory.post(
            "/api/accounts/login/",
            REMOTE_ADDR="198.51.100.10",
            HTTP_X_FORWARDED_FOR="1.2.3.4, 198.51.100.20",
        )
        with override_settings(TRUSTED_PROXY_COUNT=0):
            self.assertEqual(get_client_ip(req), "198.51.100.10")
        with override_settings(TRUSTED_PROXY_COUNT=1):
            self.assertEqual(get_client_ip(req), "198.51.100.20")

    def test_password_reset_request_enforces_60s_per_email_cooldown(self):
        from django.core import mail
        from django.core.cache import cache

        cache.clear()
        mail.outbox.clear()
        res1 = self.client.post(
            "/api/accounts/password-reset/",
            {"email": self.student1.email},
            format="json",
        )
        res2 = self.client.post(
            "/api/accounts/password-reset/",
            {"email": self.student1.email},
            format="json",
        )
        self.assertEqual(res1.status_code, 200)
        self.assertEqual(res2.status_code, 200)
        # Second request within 60s must NOT dispatch a second email
        self.assertEqual(len(mail.outbox), 1)
        cache.clear()

    def test_academic_record_login_scope_and_idor_isolation(self):
        from django.core.cache import cache

        cache.clear()
        self.student1.is_verified = True
        self.student1.is_approved = True
        self.student1.save(update_fields=["is_verified", "is_approved"])

        login_res = self.client.post(
            "/api/accounts/academic-record/login/",
            {"identifier": self.student1.email, "password": "StrongPassword123!"},
            format="json",
        )
        self.assertEqual(login_res.status_code, 200)
        self.assertEqual(login_res.data.get("scope"), "academic_record_only")
        token = login_res.data["access"]
        self.client.credentials(HTTP_AUTHORIZATION=f"Bearer {token}")

        # Allowed on academic-record endpoint & strictly scoped to student1
        rec_res = self.client.get(
            f"/api/accounts/academic-record/?student_id={self.student2.id}"
        )
        self.assertEqual(rec_res.status_code, 200)
        self.assertEqual(rec_res.data["student"]["email"], self.student1.email)
        self.assertIn("mock_progress", rec_res.data)

        # Blocked on IELTS evaluation/practice endpoints
        blocked_res = self.client.get("/api/evaluations/history/")
        self.assertEqual(blocked_res.status_code, 401)
        self.client.credentials()
