"""URL routing for tests_bank app (/api/tests/)."""

from django.urls import path

from .views import (
    ReadingAIReviewView,
    ReadingMySubmissionsView,
    ReadingRandomTestView,
    ReadingSubmitView,
    ReadingTestDetailView,
    ReadingTestListView,
    SecurityEventView,
    TestCategoryListView,
    WritingMySubmissionsView,
    WritingRandomTestView,
    WritingRetryAIView,
    WritingSubmitView,
    WritingTestDetailView,
    WritingTestListView,
)

app_name = "tests_bank"

urlpatterns = [
    path("categories/", TestCategoryListView.as_view(), name="category-list"),
    path("security-event/", SecurityEventView.as_view(), name="security-event"),
    path("reading/", ReadingTestListView.as_view(), name="reading-list"),
    path(
        "reading/my-submissions/",
        ReadingMySubmissionsView.as_view(),
        name="reading-my-submissions",
    ),
    path(
        "reading/submissions/<int:submission_id>/ai-review/",
        ReadingAIReviewView.as_view(),
        name="reading-ai-review",
    ),
    path(
        "reading/<slug:category_slug>/random-test/",
        ReadingRandomTestView.as_view(),
        name="reading-random-test",
    ),
    path("reading/<slug:slug>/", ReadingTestDetailView.as_view(), name="reading-detail"),
    path("reading/<slug:slug>/submit/", ReadingSubmitView.as_view(), name="reading-submit"),
    path("writing/", WritingTestListView.as_view(), name="writing-list"),
    path(
        "writing/my-submissions/",
        WritingMySubmissionsView.as_view(),
        name="writing-my-submissions",
    ),
    path(
        "writing/submissions/<int:submission_id>/retry-ai/",
        WritingRetryAIView.as_view(),
        name="writing-retry-ai",
    ),
    path(
        "writing/<slug:category_slug>/random-test/",
        WritingRandomTestView.as_view(),
        name="writing-random-test",
    ),
    path("writing/<slug:slug>/submit/", WritingSubmitView.as_view(), name="writing-submit"),
    path("writing/<slug:slug>/", WritingTestDetailView.as_view(), name="writing-detail"),
]
