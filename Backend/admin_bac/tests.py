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

    def test_admin_login_locks_out_after_5_failed_attempts(self):
        from django.core.cache import cache

        cache.clear()
        for _ in range(5):
            res = self.client.post(
                "/api/admin-bac/auth/login/",
                {"username": "admin_staff", "password": "WrongPassword!"},
                format="json",
            )
            self.assertEqual(res.status_code, status.HTTP_401_UNAUTHORIZED)

        locked = self.client.post(
            "/api/admin-bac/auth/login/",
            {"username": "admin_staff", "password": self.admin_password},
            format="json",
        )
        self.assertEqual(locked.status_code, status.HTTP_429_TOO_MANY_REQUESTS)
        cache.clear()

    def test_admin_refresh_lifetime_max_1_day_and_logout_revokes_access_token(self):
        from django.core.cache import cache
        from rest_framework_simplejwt.tokens import RefreshToken

        cache.clear()
        access, refresh = self._login_admin()
        token_obj = RefreshToken(refresh)
        lifetime_seconds = int(token_obj["exp"]) - int(token_obj["iat"])
        self.assertLessEqual(lifetime_seconds, 24 * 3600)

        self.client.credentials(HTTP_AUTHORIZATION=f"Bearer {access}")
        logout_res = self.client.post("/api/admin-bac/auth/logout/", {"refresh": refresh}, format="json")
        self.assertEqual(logout_res.status_code, status.HTTP_200_OK)

        # Previously captured access token must be immediately rejected after logout
        me_res = self.client.get("/api/admin-bac/auth/me/")
        self.assertEqual(me_res.status_code, status.HTTP_401_UNAUTHORIZED)
        self.client.credentials()
        cache.clear()

    def test_approved_verified_user_auto_syncs_to_admin_students(self):
        from accounts.services import get_or_create_google_user
        from admin_bac.all_students.models import AdminStudent

        user = get_or_create_google_user(
            {
                "sub": "google-sub-sync-123",
                "email": "autosync@example.com",
                "given_name": "Auto",
                "family_name": "Sync",
            }
        )
        self.assertTrue(user.student_code)
        self.assertTrue(
            AdminStudent.objects.filter(
                student_id=user.student_code, status=AdminStudent.Status.ACTIVE
            ).exists()
        )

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

        # 5. Delete student (requires password re-auth)
        del_res = self.client.delete(
            f"/api/admin-bac/all-students/{student_pk}/",
            {"confirm_password": self.admin_password},
            format="json",
        )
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
            adm_res = self.client.post(
                "/api/accounts/admission-form/",
                {
                    "full_name": "Zainab Tariq",
                    "date_of_birth": "2002-05-14",
                    "gender": "Female",
                    "cnic_or_passport": "35202-1234567-1",
                    "mobile_whatsapp": "03001234567",
                    "email": "zainab@example.com",
                    "occupation": "Student",
                    "current_address": "Model Town, Lahore",
                    "course": "IELTS",
                    "preferred_shift": "Morning",
                    "preferred_class_timing": "9:00 AM - 11:00 AM",
                    "admission_date": "2027-01-02",
                    "study_destination": "UK",
                    "purpose": "Study",
                    "target_band": "7.5",
                    "parent_name": "Tariq Ahmad",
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
                    "student_signature": "Zainab Tariq",
                    "declaration_date": "2027-01-02",
                },
                format="json",
            )
            self.assertEqual(adm_res.status_code, 201)
            signup = self.client.post(
                "/api/accounts/signup/",
                {
                    "email": "zainab@example.com",
                    "password": "StrongPassword123!",
                    "confirm_password": "StrongPassword123!",
                    "admission_token": adm_res.data["admission_token"],
                },
                format="json",
            )
            self.assertEqual(signup.status_code, 201)
            self.assertFalse(User.objects.filter(email="zainab@example.com").exists())

            EmailOTP.objects.filter(email="zainab@example.com").update(otp_hash=make_password("2468"))
            with self.captureOnCommitCallbacks(execute=True):
                verify = self.client.post(
                    "/api/accounts/verify-otp/",
                    {"email": "zainab@example.com", "otp": "2468"},
                    format="json",
                )
            self.assertEqual(verify.status_code, 200)
            student = User.objects.get(email="zainab@example.com")
            self.assertFalse(student.is_approved)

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
                        "shift": "Evening",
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
            self.assertEqual(matched[0]["shift"], "Evening")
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

        # Deleting enrolled student requires super-admin or password re-auth; cascades & blocks login
        deleted_code = student_user.student_code
        self.client.force_authenticate(user=None)
        self._auth_admin()
        forbidden_del = self.client.delete(f"/api/admin-bac/all-students/{admin_student.id}/")
        self.assertEqual(forbidden_del.status_code, 403)
        del_enrolled = self.client.delete(
            f"/api/admin-bac/all-students/{admin_student.id}/",
            {"confirm_password": self.admin_password},
            format="json",
        )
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

    def test_alumni_pass_out_pin_reuse_graduated_login_restore_and_exports(self):
        from django.core.cache import cache
        from rest_framework_simplejwt.tokens import RefreshToken
        from admin_bac.all_students.models import AdminStudent

        cache.clear()
        stu_user = User.objects.create_user(
            username="grad_stu",
            email="grad_stu@example.com",
            password="StrongPassword123!",
            is_verified=True,
            is_approved=True,
        )
        original_code = stu_user.student_code
        admin_stu = AdminStudent.objects.create(
            name="=CMD|calc",
            student_id=original_code,
            course="IELTS Academic",
            standard_fee=60000,
            linked_user_email=stu_user.email,
        )

        # Student logs in before graduation and receives refresh token
        pre_login = self.client.post(
            "/api/accounts/login/",
            {"student_code": original_code, "password": "StrongPassword123!"},
            format="json",
        )
        self.assertEqual(pre_login.status_code, 200)
        refresh_str = pre_login.data["refresh"]

        # Admin moves student to Alumni (pass-out)
        self._auth_admin()
        pass_out = self.client.post(
            f"/api/admin-bac/all-students/{admin_stu.id}/pass-out/",
            {"graduated_at": "2026-12-25", "notes": "Completed IELTS Band 8.0"},
            format="json",
        )
        self.assertEqual(pass_out.status_code, 200)
        stu_user.refresh_from_db()
        admin_stu.refresh_from_db()

        self.assertEqual(stu_user.account_status, User.AccountStatus.GRADUATED)
        self.assertIsNone(stu_user.student_code)
        self.assertEqual(stu_user.active_session_id, "")
        self.assertEqual(admin_stu.status, AdminStudent.Status.GRADUATED)
        self.assertIsNone(admin_stu.student_id)
        self.assertEqual(admin_stu.archived_student_id, original_code)

        # Outstanding refresh token is blacklisted
        with self.assertRaises(Exception):
            RefreshToken(refresh_str).check_blacklist()

        # Released 4-digit PIN can be reused by a brand-new student without collision
        new_user = User.objects.create_user(
            username="reuse_pin_user",
            email="reuse@example.com",
            password="StrongPassword123!",
            student_code=original_code,
            is_verified=True,
            is_approved=True,
        )
        self.assertEqual(new_user.student_code, original_code)

        # Graduated student attempting email login is blocked before password check with 403
        self.client.credentials()
        grad_login = self.client.post(
            "/api/accounts/login/",
            {"email": stu_user.email, "password": "WrongPassword!"},
            format="json",
        )
        self.assertEqual(grad_login.status_code, 403)
        self.assertIn("course is complete", grad_login.data["detail"].lower())

        # Active vs Alumni query isolation
        self._auth_admin()
        active_list = self.client.get("/api/admin-bac/all-students/")
        self.assertEqual(active_list.status_code, 200)
        self.assertFalse(any(s["id"] == admin_stu.id for s in active_list.data["students"]))

        alumni_list = self.client.get("/api/admin-bac/all-students/alumni/?year=2026&months=1,4,12")
        self.assertEqual(alumni_list.status_code, 200)
        self.assertEqual(alumni_list.data["kpis"]["total_alumni"], 1)
        self.assertEqual(alumni_list.data["kpis"]["selected_year_count"], 1)
        self.assertEqual(alumni_list.data["kpis"]["selected_month_count"], 1)
        self.assertEqual(alumni_list.data["alumni"][0]["studentId"], original_code)

        alumni_miss = self.client.get("/api/admin-bac/all-students/alumni/?year=2026&months=1,4")
        self.assertEqual(alumni_miss.status_code, 200)
        self.assertEqual(len(alumni_miss.data["alumni"]), 0)

        # Export authorization & sanitized CSV / XLSX / PDF outputs
        self.client.credentials()
        self.assertEqual(self.client.get("/api/admin-bac/all-students/alumni/export/?export_format=csv").status_code, 401)
        self.client.force_authenticate(user=self.non_staff)
        self.assertEqual(self.client.get("/api/admin-bac/all-students/alumni/export/?export_format=csv").status_code, 403)
        self.client.force_authenticate(user=None)

        self._auth_admin()
        csv_res = self.client.get("/api/admin-bac/all-students/alumni/export/?export_format=csv")
        self.assertEqual(csv_res.status_code, 200)
        self.assertIn(b"'=CMD|calc", csv_res.content)
        xlsx_res = self.client.get("/api/admin-bac/all-students/alumni/export/?export_format=xlsx")
        self.assertEqual(xlsx_res.status_code, 200)
        self.assertTrue(xlsx_res.content.startswith(b"PK"))
        pdf_res = self.client.get("/api/admin-bac/all-students/alumni/export/?export_format=pdf")
        self.assertEqual(pdf_res.status_code, 200)
        self.assertTrue(pdf_res.content.startswith(b"%PDF-1.4"))

        # Restore to Active issues a fresh 4-digit PIN and re-enables login
        restore_res = self.client.post(f"/api/admin-bac/all-students/{admin_stu.id}/restore/")
        self.assertEqual(restore_res.status_code, 200)
        new_code = restore_res.data["new_student_id"]
        self.assertNotEqual(new_code, original_code)
        stu_user.refresh_from_db()
        admin_stu.refresh_from_db()
        self.assertEqual(stu_user.account_status, User.AccountStatus.ACTIVE)
        self.assertEqual(stu_user.student_code, new_code)
        self.assertEqual(admin_stu.status, AdminStudent.Status.ACTIVE)
        self.assertEqual(admin_stu.student_id, new_code)

        self.client.credentials()
        restored_login = self.client.post(
            "/api/accounts/login/",
            {"student_code": new_code, "password": "StrongPassword123!"},
            format="json",
        )
        self.assertEqual(restored_login.status_code, 200)

    def test_shift_filtering_on_students_attendance_finance_and_alumni_shows_both(self):
        from datetime import date
        from admin_bac.all_students.models import AdminStudent

        AdminStudent.objects.create(
            name="Morning Active",
            student_id="9101",
            course="IELTS",
            shift=AdminStudent.Shift.MORNING,
            standard_fee=60000,
        )
        AdminStudent.objects.create(
            name="Evening Active",
            student_id="9102",
            course="PTE",
            shift=AdminStudent.Shift.EVENING,
            standard_fee=45000,
        )
        AdminStudent.objects.create(
            name="Morning Alumni",
            archived_student_id="9201",
            course="IELTS",
            shift=AdminStudent.Shift.MORNING,
            status=AdminStudent.Status.GRADUATED,
            graduated_at=date(2026, 12, 10),
        )
        AdminStudent.objects.create(
            name="Evening Alumni",
            archived_student_id="9202",
            course="PTE",
            shift=AdminStudent.Shift.EVENING,
            status=AdminStudent.Status.GRADUATED,
            graduated_at=date(2026, 12, 11),
        )

        self._auth_admin()

        # Invalid shift rejected with 400
        self.assertEqual(self.client.get("/api/admin-bac/all-students/?shift=night").status_code, 400)
        self.assertEqual(self.client.get("/api/admin-bac/attendance/?shift=night").status_code, 400)
        self.assertEqual(self.client.get("/api/admin-bac/finance/?shift=night").status_code, 400)

        # Morning filter on all-students, attendance, finance
        m_students = self.client.get("/api/admin-bac/all-students/?shift=morning")
        self.assertEqual(m_students.status_code, 200)
        self.assertEqual([s["studentId"] for s in m_students.data["students"]], ["9101"])

        e_att = self.client.get("/api/admin-bac/attendance/?shift=evening")
        self.assertEqual(e_att.status_code, 200)
        self.assertEqual([s["studentId"] for s in e_att.data["students"]], ["9102"])

        e_fin = self.client.get("/api/admin-bac/finance/?shift=evening")
        self.assertEqual(e_fin.status_code, 200)
        self.assertEqual(e_fin.data["registered_students"], 1)
        self.assertEqual(e_fin.data["expected_total"], 45000)

        # Alumni always returns BOTH Morning and Evening
        alumni_res = self.client.get("/api/admin-bac/all-students/alumni/")
        self.assertEqual(alumni_res.status_code, 200)
        alumni_ids = {s["studentId"] for s in alumni_res.data["alumni"]}
        self.assertTrue({"9201", "9202"}.issubset(alumni_ids))
