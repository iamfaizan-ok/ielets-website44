from django.contrib.auth.hashers import make_password
from django.core import mail
from django.core.cache import cache
from django.test import TestCase, override_settings
from rest_framework import status
from rest_framework.test import APIClient

from accounts.models import EmailOTP

from .models import PrimeHubUser


class PrimeHubEndToEndTests(TestCase):
    def setUp(self):
        cache.clear()
        self.client = APIClient()
        self.admin = PrimeHubUser.create_with_unique_id(
            full_name="Campus Admin",
            raw_password="AdminPassword123",
            email="admin@primehub.local",
            role=PrimeHubUser.Role.ADMIN,
            approval_status=PrimeHubUser.ApprovalStatus.APPROVED,
            is_staff=True,
            is_verified=True,
        )

    @override_settings(
        EMAIL_BACKEND="django.core.mail.backends.locmem.EmailBackend",
        EMAIL_HOST_USER="noreply@primehub.local",
        EMAIL_HOST_PASSWORD="app-password",
    )
    def test_signup_requires_email_otp_before_revealing_unique_4digit_id(self):
        weak = self.client.post(
            "/api/prime-hub/auth/signup/",
            {
                "first_name": "Sara",
                "last_name": "Khan",
                "email": "sara@primehub.local",
                "password": "password",
                "confirm_password": "password",
            },
            format="json",
        )
        self.assertEqual(weak.status_code, status.HTTP_400_BAD_REQUEST)

        res = self.client.post(
            "/api/prime-hub/auth/signup/",
            {
                "first_name": "Sara",
                "last_name": "Khan",
                "email": "sara@primehub.local",
                "password": "SaraPassword123",
                "confirm_password": "SaraPassword123",
            },
            format="json",
        )
        self.assertEqual(res.status_code, status.HTTP_201_CREATED)
        self.assertTrue(res.data["needs_verification"])
        self.assertNotIn("user_id", res.data)
        self.assertEqual(len(mail.outbox), 1)
        self.assertEqual(mail.outbox[0].to, ["sara@primehub.local"])

        # Confirm email with OTP -> now returns unique 4-digit user_id + emails it
        EmailOTP.objects.filter(email="sara@primehub.local").update(
            otp_hash=make_password("4321")
        )
        with self.captureOnCommitCallbacks(execute=True):
            verify = self.client.post(
                "/api/prime-hub/auth/verify-otp/",
                {"email": "sara@primehub.local", "otp": "4321"},
                format="json",
            )
        self.assertEqual(verify.status_code, status.HTTP_200_OK)
        uid = verify.data["user_id"]
        self.assertRegex(uid, r"^\d{4}$")
        self.assertTrue(verify.data["user"]["is_verified"])
        self.assertEqual(verify.data["user"]["approval_status"], "pending")
        self.assertEqual(len(mail.outbox), 2)
        self.assertEqual(mail.outbox[0].to, ["sara@primehub.local"])
        self.assertEqual(mail.outbox[0].subject, "Your Bandora IELTS Email Verification Code")
        self.assertNotIn(uid, mail.outbox[0].body)
        self.assertNotIn("SaraPassword123", mail.outbox[0].body)
        self.assertEqual(mail.outbox[1].to, ["sara@primehub.local"])
        self.assertEqual(mail.outbox[1].subject, "Your Prime IELTS Account ID")
        self.assertIn(f"Your 4-digit Account ID is: {uid}", mail.outbox[1].body)
        self.assertNotIn("SaraPassword123", mail.outbox[1].body)

    def test_login_brute_force_lockout_after_5_failures(self):
        student = PrimeHubUser.create_with_unique_id(
            full_name="Lockout Student",
            raw_password="ValidPass123",
            email="lockout@primehub.local",
            role=PrimeHubUser.Role.STUDENT,
            is_verified=True,
        )
        for _ in range(5):
            fail = self.client.post(
                "/api/prime-hub/auth/login/",
                {"user_id": student.user_id, "password": "WrongPass999", "role": "student"},
                format="json",
            )
            self.assertEqual(fail.status_code, status.HTTP_401_UNAUTHORIZED)

        locked = self.client.post(
            "/api/prime-hub/auth/login/",
            {"user_id": student.user_id, "password": "ValidPass123", "role": "student"},
            format="json",
        )
        self.assertEqual(locked.status_code, status.HTTP_429_TOO_MANY_REQUESTS)

        # Different IP must NOT be locked out (lockout DoS protection)
        other_ip_ok = self.client.post(
            "/api/prime-hub/auth/login/",
            {"user_id": student.user_id, "password": "ValidPass123", "role": "student"},
            format="json",
            HTTP_X_FORWARDED_FOR="203.0.113.99",
        )
        self.assertEqual(other_ip_ok.status_code, status.HTTP_200_OK)

    def test_admin_approve_fee_absent_and_student_notifications_flow(self):
        # 1. Student signs up & verifies email OTP
        signup = self.client.post(
            "/api/prime-hub/auth/signup/",
            {
                "first_name": "Bilal",
                "last_name": "Ahmed",
                "email": "bilal@primehub.local",
                "password": "BilalPassword123",
                "confirm_password": "BilalPassword123",
            },
            format="json",
        )
        self.assertEqual(signup.status_code, status.HTTP_201_CREATED)
        EmailOTP.objects.filter(email="bilal@primehub.local").update(
            otp_hash=make_password("7788")
        )
        verify = self.client.post(
            "/api/prime-hub/auth/verify-otp/",
            {"email": "bilal@primehub.local", "otp": "7788"},
            format="json",
        )
        self.assertEqual(verify.status_code, status.HTTP_200_OK)
        student_uid = verify.data["user_id"]

        # 2. Admin logs in with 4-digit ID
        admin_login = self.client.post(
            "/api/prime-hub/auth/login/",
            {"user_id": self.admin.user_id, "password": "AdminPassword123", "role": "admin"},
            format="json",
        )
        self.assertEqual(admin_login.status_code, status.HTTP_200_OK)
        admin_token = admin_login.data["access"]

        # 3. Admin approves student -> auto account_approved notification
        self.client.credentials(HTTP_AUTHORIZATION=f"Bearer {admin_token}")
        approve = self.client.post(f"/api/prime-hub/admin/students/{student_uid}/approve/")
        self.assertEqual(approve.status_code, status.HTTP_200_OK)
        self.assertEqual(approve.data["student"]["approval_status"], "approved")

        # 4. Admin adds Fee -> auto fee_added notification
        fee = self.client.post(
            "/api/prime-hub/admin/fees/",
            {
                "student_id": student_uid,
                "fee_type": "IELTS Tuition",
                "amount": 60000,
                "due_date": "2026-12-25",
            },
            format="json",
        )
        self.assertEqual(fee.status_code, status.HTTP_201_CREATED)

        # 5. Admin marks Absent -> auto absent_alert notification
        absent = self.client.post(
            "/api/prime-hub/admin/attendance/",
            {
                "student_id": student_uid,
                "date": "2026-12-10",
                "session_name": "Morning Session",
                "status": "absent",
            },
            format="json",
        )
        self.assertEqual(absent.status_code, status.HTTP_200_OK)

        # 6. Student logs in -> triggers 24h-deduped fee_reminder & reads notifications
        self.client.credentials()
        st_login = self.client.post(
            "/api/prime-hub/auth/login/",
            {"user_id": student_uid, "password": "BilalPassword123", "role": "student"},
            format="json",
        )
        self.assertEqual(st_login.status_code, status.HTTP_200_OK)
        st_token = st_login.data["access"]

        self.client.credentials(HTTP_AUTHORIZATION=f"Bearer {st_token}")
        notifs = self.client.get("/api/prime-hub/student/notifications/")
        self.assertEqual(notifs.status_code, status.HTTP_200_OK)
        categories = {n["category"] for n in notifs.data["notifications"]}
        self.assertEqual(
            categories,
            {"account_approved", "fee_added", "absent_alert", "fee_reminder"},
        )
        self.assertEqual(notifs.data["unread_count"], 4)

        read_all = self.client.post("/api/prime-hub/student/notifications/read-all/")
        self.assertEqual(read_all.status_code, status.HTTP_200_OK)
        self.assertEqual(read_all.data["unread_count"], 0)
