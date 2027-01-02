"""URL routing for accounts app."""

from django.urls import path

from .views import (
    ActivityLogListView,
    AdminResetSessionView,
    AdmissionFormSubmitView,
    AuditedTokenObtainPairView,
    AcademicRecordLoginView,
    ContactInquiryView,
    GoogleAuthCallbackView,
    GoogleAuthInitView,
    GoogleAuthView,
    LogoutView,
    PasswordResetConfirmView,
    PasswordResetRequestView,
    ProfileView,
    ResendOTPView,
    ShiftAvailabilityView,
    SignupView,
    StudentAcademicView,
    ThrottledTokenRefreshView,
    VerifyOTPView,
)

app_name = "accounts"

urlpatterns = [
    path("admission-form/", AdmissionFormSubmitView.as_view(), name="admission-form"),
    path("shift-availability/", ShiftAvailabilityView.as_view(), name="shift-availability"),
    path("signup/", SignupView.as_view(), name="signup"),
    path("register/", SignupView.as_view(), name="register"),
    path("verify-otp/", VerifyOTPView.as_view(), name="verify-otp"),
    path("resend-otp/", ResendOTPView.as_view(), name="resend-otp"),
    path("login/", AuditedTokenObtainPairView.as_view(), name="login"),
    path("academic-record/login/", AcademicRecordLoginView.as_view(), name="academic-record-login"),
    path("academic-record/", StudentAcademicView.as_view(), name="academic-record"),
    path("logout/", LogoutView.as_view(), name="logout"),
    path("password-reset/", PasswordResetRequestView.as_view(), name="password-reset"),
    path("password-reset/confirm/", PasswordResetConfirmView.as_view(), name="password-reset-confirm"),
    path("google-auth/", GoogleAuthView.as_view(), name="google-auth"),
    path("google/url/", GoogleAuthInitView.as_view(), name="google-url"),
    path("google/callback/", GoogleAuthCallbackView.as_view(), name="google-callback"),
    path("token/refresh/", ThrottledTokenRefreshView.as_view(), name="token-refresh"),
    path("me/", ProfileView.as_view(), name="profile"),
    path("student-academic/", StudentAcademicView.as_view(), name="student-academic"),
    path("contact-inquiry/", ContactInquiryView.as_view(), name="contact-inquiry"),
    path("activity/", ActivityLogListView.as_view(), name="activity"),
    path(
        "admin/reset-session/<int:user_id>/",
        AdminResetSessionView.as_view(),
        name="admin-reset-session",
    ),
]
