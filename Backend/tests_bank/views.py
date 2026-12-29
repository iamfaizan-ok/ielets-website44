"""API views for TestCategory, ReadingTest, WritingTest, random-test selection, and submission."""

import random
import time

from django.core.cache import cache
from django.db.models import Count, F, Max, Q
from django.shortcuts import get_object_or_404
from rest_framework import generics, serializers, status
from rest_framework.pagination import PageNumberPagination
from rest_framework.permissions import AllowAny, IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView

from accounts.models import UserActivityLog, log_user_activity
from accounts.permissions import AIHourThrottle, AIMinuteThrottle

from .models import (
    ReadingSubmission,
    ReadingTest,
    TestCategory,
    WritingSubmission,
    WritingTest,
    get_tests_bank_cache_version,
)
from .reading_evaluator import grade_reading_submission, run_reading_ai_review
from .serializers import (
    ReadingSubmissionCreateSerializer,
    ReadingTestDetailSerializer,
    ReadingTestSummarySerializer,
    TestCategorySerializer,
    WritingSubmissionCreateSerializer,
    WritingTestPromptSerializer,
    WritingTestSummarySerializer,
)
from .ai_evaluator import compute_submission_hash, run_writing_ai_evaluation


class TestCategoryListView(generics.ListAPIView):
    permission_classes = [AllowAny]
    pagination_class = None
    serializer_class = TestCategorySerializer

    def list(self, request, *args, **kwargs):
        module = (request.query_params.get("module") or "").strip().lower()
        cache_key = f"tests_bank:categories:v{get_tests_bank_cache_version()}:{module or 'all'}"
        base_categories = None
        try:
            base_categories = cache.get(cache_key)
        except Exception:
            base_categories = None
        if base_categories is None:
            queryset = self.filter_queryset(self.get_queryset())
            base_categories = list(self.get_serializer(queryset, many=True).data)
            try:
                cache.set(cache_key, base_categories, timeout=600)
            except Exception:
                pass
        reading_solved = {}
        writing_solved = {}
        if request.user and request.user.is_authenticated:
            if module in ("", "reading"):
                reading_solved = {
                    row["reading_test__category_id"]: row["cnt"]
                    for row in ReadingSubmission.objects.filter(
                        user=request.user, reading_test__is_published=True
                    )
                    .values("reading_test__category_id")
                    .annotate(cnt=Count("reading_test_id", distinct=True))
                }
            if module in ("", "writing"):
                writing_solved = {
                    row["writing_test__category_id"]: row["cnt"]
                    for row in WritingSubmission.objects.filter(
                        user=request.user, writing_test__is_published=True
                    )
                    .values("writing_test__category_id")
                    .annotate(cnt=Count("writing_test_id", distinct=True))
                }

        enriched = []
        for cat in base_categories:
            cat_id = cat["id"]
            if module == "reading":
                total_tests = int(cat.get("reading_count") or 0)
                solved_tests = int(reading_solved.get(cat_id, 0))
            elif module == "writing":
                total_tests = int(cat.get("writing_count") or 0)
                solved_tests = int(writing_solved.get(cat_id, 0))
            else:
                total_tests = int(cat.get("reading_count") or 0) + int(
                    cat.get("writing_count") or 0
                )
                solved_tests = int(reading_solved.get(cat_id, 0)) + int(
                    writing_solved.get(cat_id, 0)
                )
            progress_percent = (
                round((solved_tests / total_tests) * 100, 1) if total_tests > 0 else 0.0
            )
            enriched.append(
                {
                    **cat,
                    "total_tests": total_tests,
                    "solved_tests": solved_tests,
                    "progress_percent": progress_percent,
                }
            )
        return Response(enriched, status=status.HTTP_200_OK)

    def get_queryset(self):
        return (
            TestCategory.objects.annotate(
                reading_count=Count(
                    "reading_tests",
                    filter=Q(reading_tests__is_published=True),
                    distinct=True,
                ),
                writing_count=Count(
                    "writing_tests",
                    filter=Q(writing_tests__is_published=True),
                    distinct=True,
                ),
            )
            .order_by("display_order", "name")
        )


def _filter_tests(qs, params):
    category = (params.get("category") or "").strip().lower()
    search = (params.get("search") or "").strip()
    if category and category not in ("all", "completed"):
        qs = qs.filter(category__slug=category)
    if search:
        q_filter = Q(title__icontains=search) | Q(category__name__icontains=search)
        if search.isdigit():
            q_filter |= Q(test_number=int(search))
        qs = qs.filter(q_filter)
    return qs


class TestsBankPagination(PageNumberPagination):
    page_size = 15
    page_size_query_param = "page_size"
    max_page_size = 50


def _get_cooldown_test_ids(
    submission_model,
    test_field: str,
    user,
    limit: int = 25,
    category_id: int | None = None,
) -> list[int]:
    """Returns up to `limit` most-recently-completed distinct test IDs for `user`."""
    if not user or not user.is_authenticated:
        return []
    qs = submission_model.objects.filter(user=user).order_by("-created_at", "-id")
    if category_id is not None:
        qs = qs.filter(category_id=category_id)
    seen: list[int] = []
    seen_set: set[int] = set()
    for test_id in qs.values_list(test_field, flat=True)[:200]:
        if test_id not in seen_set:
            seen_set.add(test_id)
            seen.append(test_id)
            if len(seen) >= limit:
                break
    return seen


def _get_cooldown_writing_test_ids(user, limit: int = 25, category_id: int | None = None) -> list[int]:
    return _get_cooldown_test_ids(WritingSubmission, "writing_test_id", user, limit, category_id)


def _apply_cooldown_and_solved_last(qs, user, submission_model, test_field: str, query_params):
    """Applies category/search filters, hiding completed tests from regular lists or showing them under 'completed'."""
    category = (query_params.get("category") or "").strip().lower()
    qs = _filter_tests(qs, query_params)
    hidden_count = 0

    if category == "completed":
        if not user.is_authenticated:
            return qs.none(), 0
        completed_ids = list(
            submission_model.objects.filter(user=user)
            .values_list(test_field, flat=True)
            .distinct()
        )
        if not completed_ids:
            return qs.none(), 0
        qs = (
            qs.filter(id__in=completed_ids)
            .annotate(
                last_submitted=Max(
                    "submissions__created_at",
                    filter=Q(submissions__user=user),
                )
            )
            .order_by(
                F("last_submitted").desc(nulls_last=True),
                "category__display_order",
                "test_number",
            )
        )
        return qs, 0

    if user.is_authenticated:
        completed_ids = list(
            submission_model.objects.filter(user=user)
            .values_list(test_field, flat=True)
            .distinct()
        )
        if completed_ids:
            hidden_count = qs.filter(id__in=completed_ids).count()
            qs = qs.exclude(id__in=completed_ids)
    qs = qs.order_by("category__display_order", "test_number")
    return qs, hidden_count


class ReadingTestListView(generics.ListAPIView):
    permission_classes = [AllowAny]
    pagination_class = TestsBankPagination
    serializer_class = ReadingTestSummarySerializer

    def get_queryset(self):
        qs = ReadingTest.objects.select_related("category").filter(is_published=True)
        qs, self._cooldown_hidden_count = _apply_cooldown_and_solved_last(
            qs, self.request.user, ReadingSubmission, "reading_test_id", self.request.query_params
        )
        return qs

    def get_paginated_response(self, data):
        response = super().get_paginated_response(data)
        response.data["cooldown_hidden_count"] = getattr(self, "_cooldown_hidden_count", 0)
        return response


BANK_TIMER_GRACE_SECONDS = 120
MAX_EXAM_WARNINGS = 5


def _bank_timer_key(kind: str, user_id: int, test_id: int) -> str:
    return f"bank_timer:{kind}:{user_id}:{test_id}"


def _start_bank_timer(kind: str, user_id: int, test_id: int, duration_minutes: int) -> None:
    cache.add(
        _bank_timer_key(kind, user_id, test_id),
        time.time(),
        timeout=max(1, duration_minutes) * 60 + BANK_TIMER_GRACE_SECONDS + 86400,
    )


def _validate_and_clear_bank_timer(
    kind: str, user_id: int, test_id: int, duration_minutes: int, client_seconds: int
) -> tuple[bool, int]:
    key = _bank_timer_key(kind, user_id, test_id)
    started_at = cache.get(key)
    if started_at is None:
        # Practice-mode exception: direct API / practice submits without prior GET use client_seconds
        return True, client_seconds
    elapsed = int(max(0, time.time() - float(started_at)))
    budget = max(1, duration_minutes) * 60
    if elapsed > budget + BANK_TIMER_GRACE_SECONDS:
        return False, elapsed
    cache.delete(key)
    return True, min(elapsed, budget)


class ReadingTestDetailView(generics.RetrieveAPIView):
    permission_classes = [IsAuthenticated]
    serializer_class = ReadingTestDetailSerializer
    lookup_field = "slug"

    def get_queryset(self):
        return ReadingTest.objects.select_related("category").prefetch_related(
            "passages"
        ).filter(is_published=True)

    def retrieve(self, request, *args, **kwargs):
        instance = self.get_object()
        _start_bank_timer("reading", request.user.id, instance.id, instance.duration_minutes)
        cache_key = f"tests_bank:reading:v{get_tests_bank_cache_version()}:{instance.slug}"
        payload = cache.get(cache_key)
        if payload is None:
            payload = self.get_serializer(instance).data
            cache.set(cache_key, payload, timeout=300)
        return Response(payload)


class ReadingRandomTestView(APIView):
    """Picks a random ReadingTest in a category while excluding the user's recent 25 submissions."""

    permission_classes = [IsAuthenticated]

    def get(self, request, category_slug: str):
        category = get_object_or_404(TestCategory, slug=category_slug)
        published = (
            ReadingTest.objects.select_related("category")
            .prefetch_related("passages")
            .filter(category=category, is_published=True)
        )
        if not published.exists():
            return Response(
                {"detail": f"No published reading tests in {category.name} yet."},
                status=status.HTTP_404_NOT_FOUND,
            )

        cooldown_ids = _get_cooldown_test_ids(
            ReadingSubmission, "reading_test_id", request.user, limit=25, category_id=category.id
        )
        eligible = list(published.exclude(id__in=cooldown_ids))
        if not eligible:
            eligible = list(
                published.annotate(
                    last_seen=Max(
                        "submissions__created_at",
                        filter=Q(submissions__user=request.user),
                    )
                ).order_by("last_seen", "test_number")[:10]
            )
        chosen = random.choice(eligible)
        _start_bank_timer("reading", request.user.id, chosen.id, chosen.duration_minutes)
        return Response(ReadingTestDetailSerializer(chosen).data, status=status.HTTP_200_OK)


class ReadingSubmitView(APIView):
    """Grades a Reading submission deterministically, saves ReadingSubmission, and returns full review."""

    permission_classes = [IsAuthenticated]

    def post(self, request, slug: str):
        reading_test = get_object_or_404(
            ReadingTest.objects.select_related("category").prefetch_related("passages"),
            slug=slug,
            is_published=True,
        )
        serializer = ReadingSubmissionCreateSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)

        answers = serializer.validated_data["answers"]
        ok_timer, time_spent = _validate_and_clear_bank_timer(
            "reading",
            request.user.id,
            reading_test.id,
            reading_test.duration_minutes,
            serializer.validated_data["time_spent_seconds"],
        )
        if not ok_timer:
            return Response(
                {"detail": "Exam time limit exceeded (including 2-minute grace buffer)."},
                status=status.HTTP_400_BAD_REQUEST,
            )
        graded = grade_reading_submission(reading_test, answers)

        submission = ReadingSubmission.objects.create(
            user=request.user,
            reading_test=reading_test,
            category=reading_test.category,
            answers=answers,
            score=graded["score"],
            total_questions=graded["total_questions"],
            estimated_band=graded["estimated_band"],
            question_results=graded["question_results"],
            time_spent_seconds=time_spent,
        )
        return Response(
            {
                "submission_id": submission.id,
                "reading_test_slug": reading_test.slug,
                "score": submission.score,
                "total_questions": submission.total_questions,
                "estimated_band": float(submission.estimated_band),
                "time_spent_seconds": submission.time_spent_seconds,
                "question_results": graded["question_results"],
                "answer_key": graded["answer_key"],
                "explanations": graded["explanations"],
                "ai_status": submission.ai_status,
                "ai_feedback": submission.ai_feedback,
                "ai_evaluated_at": submission.ai_evaluated_at,
            },
            status=status.HTTP_201_CREATED,
        )


class ReadingAIReviewView(APIView):
    """On-demand Gemini AI mistake analysis for a user-owned ReadingSubmission."""

    permission_classes = [IsAuthenticated]
    throttle_classes = [AIMinuteThrottle, AIHourThrottle]

    def post(self, request, submission_id: int):
        submission = get_object_or_404(
            ReadingSubmission.objects.select_related("reading_test", "category").prefetch_related(
                "reading_test__passages"
            ),
            id=submission_id,
            user=request.user,
        )
        ai_status, ai_feedback, ai_message = run_reading_ai_review(submission)
        return Response(
            {
                "submission_id": submission.id,
                "ai_status": ai_status,
                "ai_feedback": ai_feedback,
                "ai_message": ai_message,
                "ai_evaluated_at": submission.ai_evaluated_at,
            },
            status=status.HTTP_200_OK,
        )


class ReadingMySubmissionsView(APIView):
    """Returns the authenticated user's Reading history, average band, and trend."""

    permission_classes = [IsAuthenticated]

    def get(self, request):
        rows = list(
            ReadingSubmission.objects.filter(user=request.user)
            .select_related("reading_test", "category")
            .defer("answers", "question_results")
            .order_by("-created_at", "-id")
        )
        cooldown_ids = _get_cooldown_test_ids(
            ReadingSubmission, "reading_test_id", request.user, limit=25
        )
        distinct_count = len({r.reading_test_id for r in rows})
        bands = [float(r.estimated_band) for r in rows]
        avg_band = round(sum(bands) / len(bands), 2) if bands else None

        band_trend = [
            {
                "submission_id": r.id,
                "test_slug": r.reading_test.slug,
                "test_title": r.reading_test.title,
                "submitted_at": r.created_at,
                "estimated_band": float(r.estimated_band),
                "score": r.score,
                "total_questions": r.total_questions,
            }
            for r in reversed(rows)
        ]

        submissions = [
            {
                "id": r.id,
                "reading_test_slug": r.reading_test.slug,
                "reading_test_title": r.reading_test.title,
                "category_slug": r.category.slug,
                "category_name": r.category.name,
                "score": r.score,
                "total_questions": r.total_questions,
                "estimated_band": float(r.estimated_band),
                "time_spent_seconds": r.time_spent_seconds,
                "ai_status": r.ai_status,
                "ai_feedback": r.ai_feedback,
                "ai_evaluated_at": r.ai_evaluated_at,
                "created_at": r.created_at,
            }
            for r in rows
        ]

        return Response(
            {
                "total_completed": len(rows),
                "distinct_tests_completed": distinct_count,
                "cooldown_test_ids": cooldown_ids,
                "average_overall_band": avg_band,
                "band_trend": band_trend,
                "submissions": submissions,
            },
            status=status.HTTP_200_OK,
        )


class WritingTestListView(generics.ListAPIView):
    permission_classes = [AllowAny]
    pagination_class = TestsBankPagination
    serializer_class = WritingTestSummarySerializer

    def get_queryset(self):
        qs = WritingTest.objects.select_related("category").filter(is_published=True)
        qs, self._cooldown_hidden_count = _apply_cooldown_and_solved_last(
            qs, self.request.user, WritingSubmission, "writing_test_id", self.request.query_params
        )
        return qs

    def get_paginated_response(self, data):
        response = super().get_paginated_response(data)
        response.data["cooldown_hidden_count"] = getattr(self, "_cooldown_hidden_count", 0)
        return response


class WritingTestDetailView(generics.RetrieveAPIView):
    permission_classes = [IsAuthenticated]
    serializer_class = WritingTestPromptSerializer
    lookup_field = "slug"

    def get_queryset(self):
        return WritingTest.objects.select_related("category").filter(is_published=True)

    def retrieve(self, request, *args, **kwargs):
        instance = self.get_object()
        _start_bank_timer("writing", request.user.id, instance.id, instance.duration_minutes)
        cache_key = f"tests_bank:writing:v{get_tests_bank_cache_version()}:{instance.slug}"
        payload = cache.get(cache_key)
        if payload is None:
            payload = self.get_serializer(instance).data
            cache.set(cache_key, payload, timeout=300)
        return Response(payload)


class WritingRandomTestView(APIView):
    """Picks a random WritingTest in a category while excluding the user's recent 25 submissions."""

    permission_classes = [IsAuthenticated]

    def get(self, request, category_slug: str):
        category = get_object_or_404(TestCategory, slug=category_slug)
        published = WritingTest.objects.select_related("category").filter(
            category=category, is_published=True
        )
        if not published.exists():
            return Response(
                {"detail": f"No published writing tests in {category.name} yet."},
                status=status.HTTP_404_NOT_FOUND,
            )

        cooldown_ids = _get_cooldown_writing_test_ids(
            request.user, limit=25, category_id=category.id
        )

        eligible = list(published.exclude(id__in=cooldown_ids))
        if not eligible:
            # All tests in this category were seen in the last 25; pick among least-recently-seen
            eligible = list(
                published.annotate(
                    last_seen=Max(
                        "submissions__created_at",
                        filter=Q(submissions__user=request.user),
                    )
                ).order_by("last_seen", "test_number")[:10]
            )

        chosen = random.choice(eligible)
        _start_bank_timer("writing", request.user.id, chosen.id, chosen.duration_minutes)
        return Response(WritingTestPromptSerializer(chosen).data, status=status.HTTP_200_OK)


class WritingSubmitView(APIView):
    """Saves WritingSubmission (150+ Task 1, 250+ Task 2) and returns sample answers + rubric."""

    permission_classes = [IsAuthenticated]
    throttle_classes = [AIHourThrottle]

    def post(self, request, slug: str):
        writing_test = get_object_or_404(
            WritingTest.objects.select_related("category"),
            slug=slug,
            is_published=True,
        )
        serializer = WritingSubmissionCreateSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)

        t1_text = serializer.validated_data["task1_response"]
        t2_text = serializer.validated_data["task2_response"]
        t1_words = len(t1_text.split())
        t2_words = len(t2_text.split())
        ok_timer, time_spent = _validate_and_clear_bank_timer(
            "writing",
            request.user.id,
            writing_test.id,
            writing_test.duration_minutes,
            serializer.validated_data["time_spent_seconds"],
        )
        if not ok_timer:
            return Response(
                {"detail": "Exam time limit exceeded (including 2-minute grace buffer)."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        submission = WritingSubmission.objects.create(
            user=request.user,
            writing_test=writing_test,
            category=writing_test.category,
            task1_response=t1_text,
            task2_response=t2_text,
            task1_word_count=t1_words,
            task2_word_count=t2_words,
            time_spent_seconds=time_spent,
            submission_hash=compute_submission_hash(writing_test.id, t1_text, t2_text),
            ai_status=WritingSubmission.AIStatus.PENDING,
        )
        ai_status, ai_feedback, ai_message = run_writing_ai_evaluation(submission)

        return Response(
            {
                "submission_id": submission.id,
                "writing_test_slug": writing_test.slug,
                "task1_word_count": t1_words,
                "task2_word_count": t2_words,
                "time_spent_seconds": time_spent,
                "task1_response": t1_text,
                "task2_response": t2_text,
                "task1_sample_answer": writing_test.task1_sample_answer,
                "task2_sample_answer": writing_test.task2_sample_answer,
                "band_rubric_notes": writing_test.band_rubric_notes,
                "ai_status": ai_status,
                "ai_feedback": ai_feedback,
                "ai_message": ai_message,
                "ai_evaluated_at": submission.ai_evaluated_at,
            },
            status=status.HTTP_201_CREATED,
        )


class WritingRetryAIView(APIView):
    """Retries Gemini AI evaluation for a user-owned WritingSubmission."""

    permission_classes = [IsAuthenticated]
    throttle_classes = [AIMinuteThrottle, AIHourThrottle]

    def post(self, request, submission_id: int):
        submission = get_object_or_404(
            WritingSubmission.objects.select_related("writing_test", "writing_test__category"),
            id=submission_id,
            user=request.user,
        )
        if (
            submission.ai_status == WritingSubmission.AIStatus.COMPLETED
            and submission.ai_feedback is not None
        ):
            return Response(
                {
                    "submission_id": submission.id,
                    "ai_status": submission.ai_status,
                    "ai_feedback": submission.ai_feedback,
                    "ai_evaluated_at": submission.ai_evaluated_at,
                },
                status=status.HTTP_200_OK,
            )

        ai_status, ai_feedback, ai_message = run_writing_ai_evaluation(submission)
        return Response(
            {
                "submission_id": submission.id,
                "ai_status": ai_status,
                "ai_feedback": ai_feedback,
                "ai_message": ai_message,
                "ai_evaluated_at": submission.ai_evaluated_at,
            },
            status=status.HTTP_200_OK,
        )


class WritingMySubmissionsView(APIView):
    """Read-only user-scoped Writing submission history & progress summary."""

    permission_classes = [IsAuthenticated]

    def get(self, request):
        rows = list(
            WritingSubmission.objects.filter(user=request.user)
            .select_related("writing_test", "category")
            .defer("task1_response", "task2_response")
            .order_by("-created_at", "-id")
        )
        cooldown_ids = _get_cooldown_writing_test_ids(request.user, limit=25)
        distinct_count = len({r.writing_test_id for r in rows})

        overall_bands: list[float] = []
        criteria_buckets: dict[str, list[float]] = {
            "task_achievement": [],
            "task_response": [],
            "coherence_cohesion": [],
            "lexical_resource": [],
            "grammatical_range": [],
        }
        band_trend: list[dict] = []

        for r in reversed(rows):
            fb = r.ai_feedback if r.ai_status == WritingSubmission.AIStatus.COMPLETED else None
            if isinstance(fb, dict):
                ob = fb.get("overall_estimated_band")
                if isinstance(ob, (int, float)):
                    overall_bands.append(float(ob))
                    band_trend.append(
                        {
                            "submission_id": r.id,
                            "test_slug": r.writing_test.slug,
                            "test_title": r.writing_test.title,
                            "submitted_at": r.created_at,
                            "overall_estimated_band": float(ob),
                        }
                    )
                t1 = fb.get("task1") or {}
                t2 = fb.get("task2") or {}
                if isinstance(t1.get("task_achievement"), (int, float)):
                    criteria_buckets["task_achievement"].append(float(t1["task_achievement"]))
                if isinstance(t2.get("task_response"), (int, float)):
                    criteria_buckets["task_response"].append(float(t2["task_response"]))
                for k in ("coherence_cohesion", "lexical_resource", "grammatical_range"):
                    vals = [
                        float(x)
                        for x in (t1.get(k), t2.get(k))
                        if isinstance(x, (int, float))
                    ]
                    if vals:
                        criteria_buckets[k].append(sum(vals) / len(vals))

        def _avg(nums: list[float]) -> float | None:
            return round((sum(nums) / len(nums)) * 2) / 2 if nums else None

        submissions = [
            {
                "id": r.id,
                "writing_test_slug": r.writing_test.slug,
                "writing_test_title": r.writing_test.title,
                "category_slug": r.category.slug,
                "category_name": r.category.name,
                "task1_word_count": r.task1_word_count,
                "task2_word_count": r.task2_word_count,
                "time_spent_seconds": r.time_spent_seconds,
                "ai_status": r.ai_status,
                "ai_feedback": r.ai_feedback,
                "ai_evaluated_at": r.ai_evaluated_at,
                "created_at": r.created_at,
            }
            for r in rows[:50]
        ]

        return Response(
            {
                "total_completed": len(rows),
                "distinct_tests_completed": distinct_count,
                "cooldown_test_ids": cooldown_ids,
                "average_overall_band": _avg(overall_bands),
                "criteria_averages": {k: _avg(v) for k, v in criteria_buckets.items()},
                "band_trend": band_trend,
                "submissions": submissions,
            },
            status=status.HTTP_200_OK,
        )


class SecurityEventSerializer(serializers.Serializer):
    test_slug = serializers.SlugField(max_length=255)
    module = serializers.ChoiceField(choices=["reading", "writing"])
    event_type = serializers.ChoiceField(
        choices=["tab_switch", "window_blur", "fullscreen_exit", "copy_attempt"]
    )


class SecurityEventView(APIView):
    """Logs browser anti-cheat warning events per user/test without blocking on a single event."""

    permission_classes = [IsAuthenticated]

    def post(self, request):
        serializer = SecurityEventSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        slug = serializer.validated_data["test_slug"]
        module = serializer.validated_data["module"]
        event_type = serializer.validated_data["event_type"]

        model = ReadingTest if module == "reading" else WritingTest
        if not model.objects.filter(slug=slug, is_published=True).exists():
            return Response({"detail": "Test not found."}, status=status.HTTP_404_NOT_FOUND)

        warn_key = f"bank_warnings:{module}:{request.user.id}:{slug}"
        count = 1
        try:
            cache.add(warn_key, 0, timeout=14400)
            inc = cache.incr(warn_key)
            if inc is not None:
                count = inc
        except Exception:
            count = 1

        log_user_activity(
            request.user,
            UserActivityLog.Action.EXAM_WARNING,
            request,
            {"test_slug": slug, "module": module, "event_type": event_type, "warning_count": count},
        )
        return Response(
            {"warning_count": count, "max_warnings": MAX_EXAM_WARNINGS},
            status=status.HTTP_201_CREATED,
        )
