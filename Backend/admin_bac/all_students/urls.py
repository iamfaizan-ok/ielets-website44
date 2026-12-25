from django.urls import path

from .views import (
    AllStudentsHealthView,
    AlumniExportView,
    AlumniListView,
    StudentDetailView,
    StudentListCreateView,
    StudentPassOutView,
    StudentRestoreView,
    StudentStatusDetailView,
)

app_name = "all_students"

urlpatterns = [
    path("health/", AllStudentsHealthView.as_view(), name="health"),
    path("alumni/", AlumniListView.as_view(), name="alumni-list"),
    path("alumni/export/", AlumniExportView.as_view(), name="alumni-export"),
    path("", StudentListCreateView.as_view(), name="list-create"),
    path("<int:pk>/", StudentDetailView.as_view(), name="detail"),
    path("<int:pk>/status/", StudentStatusDetailView.as_view(), name="status-detail"),
    path("<int:pk>/pass-out/", StudentPassOutView.as_view(), name="pass-out"),
    path("<int:pk>/restore/", StudentRestoreView.as_view(), name="restore"),
]
