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

        # 3. Record partial & full finance payments
        pay1 = self.client.post(
            "/api/admin-bac/finance/payments/",
            {"student_id": student_pk, "amount": 25000, "note": "1st installment"},
            format="json",
        )
        self.assertEqual(pay1.status_code, status.HTTP_201_CREATED)
        self.assertEqual(pay1.data["student"]["paidAmount"], 25000)
        self.assertEqual(pay1.data["student"]["feeStatus"], "Submitted")

        pay2 = self.client.post(
            "/api/admin-bac/finance/payments/",
            {"student_id": student_pk, "amount": 40000},
            format="json",
        )
        self.assertEqual(pay2.status_code, status.HTTP_201_CREATED)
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
