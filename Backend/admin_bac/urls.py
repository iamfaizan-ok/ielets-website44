from django.urls import include, path

from .views import AdminBacHealthView, AdminLoginView, AdminLogoutView, AdminMeView

app_name = "admin_bac"

urlpatterns = [
    path("health/", AdminBacHealthView.as_view(), name="health"),
    path("auth/login/", AdminLoginView.as_view(), name="auth-login"),
    path("auth/logout/", AdminLogoutView.as_view(), name="auth-logout"),
    path("auth/me/", AdminMeView.as_view(), name="auth-me"),
    path("all-students/", include("admin_bac.all_students.urls")),
    path("finance/", include("admin_bac.finance.urls")),
    path("attendance/", include("admin_bac.attendance.urls")),
]
