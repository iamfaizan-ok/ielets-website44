from django.urls import path

from .views import (
    AttendanceHealthView,
    AttendanceOverviewView,
    AttendanceToggleView,
)

app_name = "attendance"

urlpatterns = [
    path("health/", AttendanceHealthView.as_view(), name="health"),
    path("", AttendanceOverviewView.as_view(), name="overview"),
    path("toggle/", AttendanceToggleView.as_view(), name="toggle"),
]
