from django.urls import path

from .views import (
    AdminApproveStudentView,
    AdminAttendanceMarkView,
    AdminFeeCreateView,
    AdminStudentListView,
    PrimeHubLoginView,
    PrimeHubLogoutView,
    PrimeHubMeView,
    PrimeHubRefreshView,
    PrimeHubResendOtpView,
    PrimeHubSignupView,
    PrimeHubVerifyOtpView,
    StudentNotificationListView,
    StudentNotificationReadAllView,
    StudentOverviewView,
)

app_name = "prime_hub"

urlpatterns = [
    path("auth/signup/", PrimeHubSignupView.as_view(), name="auth-signup"),
    path("auth/verify-otp/", PrimeHubVerifyOtpView.as_view(), name="auth-verify-otp"),
    path("auth/resend-otp/", PrimeHubResendOtpView.as_view(), name="auth-resend-otp"),
    path("auth/login/", PrimeHubLoginView.as_view(), name="auth-login"),
    path("auth/refresh/", PrimeHubRefreshView.as_view(), name="auth-refresh"),
    path("auth/logout/", PrimeHubLogoutView.as_view(), name="auth-logout"),
    path("auth/me/", PrimeHubMeView.as_view(), name="auth-me"),
    path("admin/students/", AdminStudentListView.as_view(), name="admin-students"),
    path(
        "admin/students/<str:user_id>/approve/",
        AdminApproveStudentView.as_view(),
        name="admin-student-approve",
    ),
    path("admin/fees/", AdminFeeCreateView.as_view(), name="admin-fee-create"),
    path("admin/finance/invoices/", AdminFeeCreateView.as_view(), name="admin-finance-invoices"),
    path("admin/attendance/", AdminAttendanceMarkView.as_view(), name="admin-attendance-mark"),
    path("admin/attendance/bulk-mark/", AdminAttendanceMarkView.as_view(), name="admin-attendance-bulk-mark"),
    path("student/overview/", StudentOverviewView.as_view(), name="student-overview"),
    path(
        "student/notifications/",
        StudentNotificationListView.as_view(),
        name="student-notifications",
    ),
    path(
        "student/notifications/read-all/",
        StudentNotificationReadAllView.as_view(),
        name="student-notifications-read-all",
    ),
]
