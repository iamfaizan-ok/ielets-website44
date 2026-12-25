from django.contrib.auth import get_user_model
from django.test import TestCase
from rest_framework import status
from rest_framework.test import APIClient

User = get_user_model()


class AdminBacSecurityAndApiTests(TestCase):
    def setUp(self):
        self.client = APIClient()
        self.admin_password = "StrongAdminPassword!123"
        self.student_password = "StrongStudentPassword!123"

        self.admin_user = User.objects.create_user(
            username="admin_staff",
            email="admin@primeielts.local",
            password=self.admin_password,
            is_staff=True,
        )
        self.student_user = User.objects.create_user(
            username="normal_student",
            email="student@primeielts.local",
            password=self.student_password,
            is_staff=False,
        )

    def _login_admin(self) -> tuple[str, str]:
        res = self.client.post(
            "/api/admin-bac/auth/login/",
            {"username": "admin_staff", "password": self.admin_password},
            format="json",
        )
        self.assertEqual(res.status_code, status.HTTP_200_OK)
        return res.data["access"], res.data["refresh"]

    def test_unauthenticated_requests_rejected(self):
        for path in (
            "/api/admin-bac/auth/me/",
            "/api/admin-bac/all-students/",
            "/api/admin-bac/finance/",
            "/api/admin-bac/attendance/",
        ):
            res = self.client.get(path)
            self.assertEqual(res.status_code, status.HTTP_401_UNAUTHORIZED)

    def test_non_staff_user_cannot_login_or_access_admin_apis(self):
        res = self.client.post(
            "/api/admin-bac/auth/login/",
            {"username": "normal_student", "password": self.student_password},
            format="json",
        )
        self.assertEqual(res.status_code, status.HTTP_403_FORBIDDEN)

        self.client.force_authenticate(user=self.student_user)
        for path in (
            "/api/admin-bac/auth/me/",
            "/api/admin-bac/all-students/",
            "/api/admin-bac/finance/",
            "/api/admin-bac/attendance/",
        ):
            res = self.client.get(path)
            self.assertEqual(res.status_code, status.HTTP_403_FORBIDDEN)

    def test_students_finance_attendance_and_logout_flow(self):
        access, refresh = self._login_admin()
        self.client.credentials(HTTP_AUTHORIZATION=f"Bearer {access}")

        # 1. Create student
        create_res = self.client.post(
            "/api/admin-bac/all-students/",
            {"name": "Ali Khan", "studentId": "#1234", "course": "IELTS Academic"},
            format="json",
        )
        self.assertEqual(create_res.status_code, status.HTTP_201_CREATED)
        student_pk = create_res.data["id"]
        self.assertEqual(create_res.data["studentId"], "1234")
        self.assertEqual(create_res.data["feeStatus"], "Pending")

        # 2. Update student
        patch_res = self.client.patch(
            f"/api/admin-bac/all-students/{student_pk}/",
            {"name": "Ali Raza", "studentId": "1234", "course": "PTE Academic"},
            format="json",
        )
        self.assertEqual(patch_res.status_code, status.HTTP_200_OK)
        self.assertEqual(patch_res.data["name"], "Ali Raza")
        self.assertEqual(patch_res.data["course"], "PTE Academic")

        # 3. Record partial & full finance payments (and reject overpayment / <= 0)
        bad_zero = self.client.post(
            "/api/admin-bac/finance/payments/",
            {"student_id": student_pk, "amount": 0},
            format="json",
        )
        self.assertEqual(bad_zero.status_code, status.HTTP_400_BAD_REQUEST)

        pay1 = self.client.post(
            "/api/admin-bac/finance/payments/",
            {"student_id": student_pk, "amount": 25000, "note": "1st installment"},
            format="json",
        )
        self.assertEqual(pay1.status_code, status.HTTP_201_CREATED)
        self.assertEqual(pay1.data["finance"]["paid_amount"], 25000)
        self.assertEqual(pay1.data["finance"]["balance_due"], 35000)
        self.assertEqual(pay1.data["finance"]["fee_status"], "Partial")
        self.assertEqual(pay1.data["student"]["paidAmount"], 25000)
        self.assertEqual(pay1.data["student"]["feeStatus"], "Submitted")

        overpay = self.client.post(
            "/api/admin-bac/finance/payments/",
            {"student_id": student_pk, "amount": 40000},
            format="json",
        )
        self.assertEqual(overpay.status_code, status.HTTP_400_BAD_REQUEST)

        pay2 = self.client.post(
            "/api/admin-bac/finance/payments/",
            {"student_id": student_pk, "amount": 35000, "note": "Final installment"},
            format="json",
        )
        self.assertEqual(pay2.status_code, status.HTTP_201_CREATED)
        self.assertEqual(pay2.data["finance"]["paid_amount"], 60000)
        self.assertEqual(pay2.data["finance"]["balance_due"], 0)
        self.assertEqual(pay2.data["finance"]["fee_status"], "Paid")
        self.assertEqual(pay2.data["student"]["paidAmount"], 60000)
        self.assertEqual(pay2.data["student"]["feeStatus"], "Paid")

        # 4. Attendance: past day locked, today toggles cleanly
        locked_res = self.client.post(
            "/api/admin-bac/attendance/toggle/",
            {"student_id": student_pk, "day_index": 1},
            format="json",
        )
        self.assertEqual(locked_res.status_code, status.HTTP_400_BAD_REQUEST)

        today_res = self.client.post(
            "/api/admin-bac/attendance/toggle/",
            {"student_id": student_pk, "day_index": 3},
            format="json",
        )
        self.assertEqual(today_res.status_code, status.HTTP_200_OK)
        self.assertEqual(today_res.data["student"]["attendance"][3], True)

        # 5. Delete student
        del_res = self.client.delete(f"/api/admin-bac/all-students/{student_pk}/")
        self.assertEqual(del_res.status_code, status.HTTP_204_NO_CONTENT)

        # 6. Logout invalidates active session
        logout_res = self.client.post(
            "/api/admin-bac/auth/logout/",
            {"refresh": refresh},
            format="json",
        )
        self.assertEqual(logout_res.status_code, status.HTTP_200_OK)


class StudentVerificationFlowTests(TestCase):
    def setUp(self):
        self.client = APIClient()
        self.admin_password = "StrongAdminPassword!123"
        self.admin_user = User.objects.create_user(
            username="verify_admin",
            email="verifyadmin@primeielts.local",
            password=self.admin_password,
            is_staff=True,
        )
        self.non_staff = User.objects.create_user(
            username="regular_student",
            email="regular@primeielts.local",
            password="StrongPassword123!",
            is_staff=False,
        )

    def _auth_admin(self):
        res = self.client.post(
            "/api/admin-bac/auth/login/",
            {"email": "verifyadmin@primeielts.local", "password": self.admin_password},
            format="json",
        )
        self.assertEqual(res.status_code, status.HTTP_200_OK)
        self.client.credentials(HTTP_AUTHORIZATION=f"Bearer {res.data['access']}")

    def test_verification_endpoints_require_staff_admin(self):
        self.assertEqual(self.client.get("/api/admin-bac/verification/").status_code, 401)
        self.client.force_authenticate(user=self.non_staff)
        self.assertEqual(self.client.get("/api/admin-bac/verification/").status_code, 403)
        self.assertEqual(
            self.client.post(f"/api/admin-bac/verification/{self.non_staff.id}/approve/").status_code,
            403,
        )
        self.assertEqual(
            self.client.delete(f"/api/admin-bac/verification/{self.non_staff.id}/").status_code,
            403,
        )

    def test_signup_blocked_until_admin_approves_then_can_login_and_delete(self):
        from django.contrib.auth.hashers import make_password
        from django.core import mail
        from django.core.cache import cache
        from django.test import override_settings
        from accounts.models import EmailOTP

        cache.clear()

        with override_settings(
            EMAIL_BACKEND="django.core.mail.backends.locmem.EmailBackend",
            EMAIL_HOST_USER="noreply@primeielts.local",
            EMAIL_HOST_PASSWORD="app-password",
        ):
            signup = self.client.post(
                "/api/accounts/signup/",
                {
                    "first_name": "Zainab",
                    "last_name": "Tariq",
                    "email": "zainab@example.com",
                    "password": "StrongPassword123!",
                    "confirm_password": "StrongPassword123!",
                },
                format="json",
            )
            self.assertEqual(signup.status_code, 201)
            student = User.objects.get(email="zainab@example.com")
            self.assertFalse(student.is_approved)

            EmailOTP.objects.filter(email="zainab@example.com").update(otp_hash=make_password("2468"))
            with self.captureOnCommitCallbacks(execute=True):
                verify = self.client.post(
                    "/api/accounts/verify-otp/",
                    {"email": "zainab@example.com", "otp": "2468"},
                    format="json",
                )
            self.assertEqual(verify.status_code, 200)

            # Login blocked before admin approval
            blocked_login = self.client.post(
                "/api/accounts/login/",
                {"student_code": student.student_code, "password": "StrongPassword123!"},
                format="json",
            )
            self.assertEqual(blocked_login.status_code, 403)
            self.assertTrue(blocked_login.data.get("approval_pending"))

            # Create an unverified OTP-pending user -> must NOT appear in verification queue
            User.objects.create_user(
                username="unverified_pending",
                email="otppending@example.com",
                password="StrongPassword123!",
                is_verified=False,
                is_approved=False,
            )

            # Admin lists pending users -> only OTP-verified user with ID appears
            self._auth_admin()
            pending_res = self.client.get("/api/admin-bac/verification/")
            self.assertEqual(pending_res.status_code, 200)
            self.assertEqual(pending_res.data["count"], 1)
            self.assertEqual(pending_res.data["users"][0]["name"], "Zainab Tariq")
            self.assertEqual(pending_res.data["users"][0]["student_code"], student.student_code)

            # Admin approves with custom Name, Start Date, Course, and Fees -> sends approval email and enables login
            mail.outbox.clear()
            with self.captureOnCommitCallbacks(execute=True):
                approve_res = self.client.post(
                    f"/api/admin-bac/verification/{student.id}/approve/",
                    {
                        "name": "Zainab Khan",
                        "start_date": "2026-12-15",
                        "course": "PTE",
                        "fees": 45000,
                    },
                    format="json",
                )
            self.assertEqual(approve_res.status_code, 200)
            student.refresh_from_db()
            self.assertTrue(student.is_approved)
            self.assertEqual(len(mail.outbox), 1)
            self.assertEqual(mail.outbox[0].to, ["zainab@example.com"])
            self.assertEqual(mail.outbox[0].subject, "Your Bandora IELTS Account Has Been Approved")
            self.assertNotIn("StrongPassword123!", mail.outbox[0].body)

            # Approved student is now visible in All Students & Finance with exact admin-set details
            all_students_res = self.client.get("/api/admin-bac/all-students/")
            self.assertEqual(all_students_res.status_code, 200)
            matched = [
                s
                for s in all_students_res.data["students"]
                if s["studentId"] == student.student_code and s["name"] == "Zainab Khan"
            ]
            self.assertEqual(len(matched), 1)
            self.assertEqual(matched[0]["course"], "PTE")
            self.assertEqual(matched[0]["standardFee"], 45000)
            self.assertEqual(matched[0]["startDate"], "2026-12-15")

            # Student Status detail returns login time, performance, attendance, finance for this student only
            self._auth_admin()
            status_res = self.client.get(f"/api/admin-bac/all-students/{matched[0]['id']}/status/")
            self.assertEqual(status_res.status_code, 200)
            self.assertEqual(status_res.data["account"]["email"], "zainab@example.com")
            self.assertIsNotNone(status_res.data["account"]["last_login"])
            self.assertEqual(status_res.data["finance"]["standard_fee"], 45000)
            self.assertIn("performance", status_res.data)
            self.assertIn("attendance", status_res.data)
            self.assertIn("finance", status_res.data)

            # Approved user can now log in
            self.client.credentials()
            ok_login = self.client.post(
                "/api/accounts/login/",
                {"student_code": student.student_code, "password": "StrongPassword123!"},
                format="json",
            )
            self.assertEqual(ok_login.status_code, 200)

            # Create a second pending user and delete via admin endpoint
            second = User.objects.create_user(
                username="delete_me",
                email="deleteme@example.com",
                password="StrongPassword123!",
                is_approved=False,
            )
            EmailOTP.objects.create(email="deleteme@example.com", otp_hash="hash", expires_at=student.date_joined)
            self._auth_admin()
            del_res = self.client.delete(f"/api/admin-bac/verification/{second.id}/")
            self.assertEqual(del_res.status_code, 204)
            self.assertFalse(User.objects.filter(pk=second.id).exists())
            self.assertFalse(EmailOTP.objects.filter(email="deleteme@example.com").exists())

    def test_attendance_settings_requires_admin_and_persists_slots_and_delay(self):
        self.assertEqual(self.client.get("/api/admin-bac/attendance/settings/").status_code, 401)
        self.client.force_authenticate(user=self.non_staff)
        self.assertEqual(self.client.get("/api/admin-bac/attendance/settings/").status_code, 403)
        self.client.force_authenticate(user=None)

        self._auth_admin()
        get_res = self.client.get("/api/admin-bac/attendance/settings/")
        self.assertEqual(get_res.status_code, 200)
        self.assertEqual(get_res.data["message_delay_minutes"], 30)

        bad_slot = self.client.put(
            "/api/admin-bac/attendance/settings/",
            {
                "open_windows": [{"start": "18:00", "end": "09:00"}],
                "message_delay_minutes": 40,
            },
            format="json",
        )
        self.assertEqual(bad_slot.status_code, 400)

        ok_save = self.client.put(
            "/api/admin-bac/attendance/settings/",
            {
                "open_windows": [
                    {"start": "08:00", "end": "12:00"},
                    {"start": "14:00", "end": "18:30"},
                ],
                "message_delay_minutes": 60,
            },
            format="json",
        )
        self.assertEqual(ok_save.status_code, 200)
        self.assertEqual(len(ok_save.data["open_windows"]), 2)
        self.assertEqual(ok_save.data["message_delay_minutes"], 60)

        # Verify attendance toggle enforces configured open_windows
        from unittest.mock import patch
        from datetime import datetime, timezone as dt_tz
        from admin_bac.all_students.models import AdminStudent

        st = AdminStudent.objects.create(name="Window Test", student_id="9988")
        # 10:00 (inside 08:00-12:00) -> allowed
        with patch("admin_bac.attendance.models.timezone.localtime", return_value=datetime(2026, 12, 11, 10, 0, tzinfo=dt_tz.utc)):
            open_res = self.client.post("/api/admin-bac/attendance/toggle/", {"student_id": st.id, "day_index": 3}, format="json")
            self.assertEqual(open_res.status_code, 200)
        # 13:00 (between 12:00 and 14:00) -> closed (400)
        with patch("admin_bac.attendance.models.timezone.localtime", return_value=datetime(2026, 12, 11, 13, 0, tzinfo=dt_tz.utc)):
            closed_res = self.client.post("/api/admin-bac/attendance/toggle/", {"student_id": st.id, "day_index": 3}, format="json")
            self.assertEqual(closed_res.status_code, 400)

    def test_rolling_four_days_edit_and_student_sync(self):
        from django.core.cache import cache
        from admin_bac.all_students.models import AdminStudent
        from admin_bac.all_students.serializers import rolling_four_days

        cache.clear()

        days = rolling_four_days()
        student_user = User.objects.create_user(
            username="roll_stu",
            email="roll_stu@example.com",
            password="StrongPassword123!",
            is_verified=True,
            is_approved=True,
        )
        admin_student = AdminStudent.objects.create(
            name="Rolling Student",
            student_id=student_user.student_code,
        )

        # Unauthenticated & non-staff blocked
        self.assertEqual(
            self.client.post("/api/admin-bac/attendance/rolling/", {}, format="json").status_code,
            401,
        )
        self.client.force_authenticate(user=self.non_staff)
        self.assertEqual(
            self.client.post("/api/admin-bac/attendance/rolling/", {}, format="json").status_code,
            403,
        )
        self.client.force_authenticate(user=None)

        # Admin edits all 4 days (including past 3 days)
        self._auth_admin()
        payload = {
            "student_id": admin_student.id,
            "records": [
                {"date": days[0].isoformat(), "present": True},
                {"date": days[1].isoformat(), "present": False},
                {"date": days[2].isoformat(), "present": True},
                {"date": days[3].isoformat(), "present": False},
            ],
        }
        save_res = self.client.post("/api/admin-bac/attendance/rolling/", payload, format="json")
        self.assertEqual(save_res.status_code, 200)
        self.assertEqual(save_res.data["attendance"]["present_count"], 2)
        self.assertEqual(save_res.data["attendance"]["absent_count"], 2)
        self.assertEqual(
            save_res.data["attendance"]["rolling_days"],
            payload["records"],
        )

        # Student Academic report reflects exact updated DB attendance
        self.client.credentials()
        self.client.force_authenticate(user=student_user)
        stu_res = self.client.get("/api/accounts/student-academic/")
        self.assertEqual(stu_res.status_code, 200)
        self.assertEqual(stu_res.data["attendance"]["present_count"], 2)
        self.assertEqual(stu_res.data["attendance"]["absent_count"], 2)
        self.assertEqual(stu_res.data["attendance"]["attendance_percentage"], 50)

        # Deleting enrolled student from All Students also deletes accounts.User & blocks future login
        deleted_code = student_user.student_code
        self.client.force_authenticate(user=None)
        self._auth_admin()
        del_enrolled = self.client.delete(f"/api/admin-bac/all-students/{admin_student.id}/")
        self.assertEqual(del_enrolled.status_code, 204)
        self.assertFalse(AdminStudent.objects.filter(pk=admin_student.id).exists())
        self.assertFalse(User.objects.filter(pk=student_user.pk).exists())

        self.client.credentials()
        self.client.force_authenticate(user=None)
        login_after_del = self.client.post(
            "/api/accounts/login/",
            {"student_code": deleted_code, "password": "StrongPassword123!"},
            format="json",
        )
        self.assertEqual(login_after_del.status_code, 401)
