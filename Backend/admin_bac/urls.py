from django.urls import include, path

from .views import (
    AdminBacHealthView,
    AdminLoginView,
    AdminLogoutView,
    AdminMeView,
    ApprovePendingStudentView,
    DeletePendingStudentView,
    PendingStudentAdmissionFormView,
    PendingStudentListView,
)

app_name = "admin_bac"

urlpatterns = [
    path("health/", AdminBacHealthView.as_view(), name="health"),
    path("auth/login/", AdminLoginView.as_view(), name="auth-login"),
    path("auth/logout/", AdminLogoutView.as_view(), name="auth-logout"),
    path("auth/me/", AdminMeView.as_view(), name="auth-me"),
    path("verification/", PendingStudentListView.as_view(), name="verification-list"),
    path(
        "verification/<int:pk>/admission-form/",
        PendingStudentAdmissionFormView.as_view(),
        name="verification-admission-form",
    ),
    path(
        "verification/<int:pk>/approve/",
        ApprovePendingStudentView.as_view(),
        name="verification-approve",
    ),
    path(
        "verification/<int:pk>/",
        DeletePendingStudentView.as_view(),
        name="verification-delete",
    ),
    path("all-students/", include("admin_bac.all_students.urls")),
    path("finance/", include("admin_bac.finance.urls")),
    path("attendance/", include("admin_bac.attendance.urls")),
]
