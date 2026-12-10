from django.urls import path

from .views import (
    FinanceHealthView,
    FinanceSummaryView,
    RecordPaymentView,
    StudentStatementView,
)

app_name = "finance"

urlpatterns = [
    path("health/", FinanceHealthView.as_view(), name="health"),
    path("", FinanceSummaryView.as_view(), name="summary"),
    path("payments/", RecordPaymentView.as_view(), name="record-payment"),
    path(
        "students/<int:student_pk>/statement/",
        StudentStatementView.as_view(),
        name="student-statement",
    ),
]
