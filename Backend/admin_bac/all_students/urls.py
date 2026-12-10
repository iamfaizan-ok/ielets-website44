from django.urls import path

from .views import (
    AllStudentsHealthView,
    StudentDetailView,
    StudentListCreateView,
    StudentStatusDetailView,
)

app_name = "all_students"

urlpatterns = [
    path("health/", AllStudentsHealthView.as_view(), name="health"),
    path("", StudentListCreateView.as_view(), name="list-create"),
    path("<int:pk>/", StudentDetailView.as_view(), name="detail"),
    path("<int:pk>/status/", StudentStatusDetailView.as_view(), name="status-detail"),
]
