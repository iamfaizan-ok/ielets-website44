"""PostgreSQL models for Bandora IELTS Reading & Writing Test Bank."""

from django.conf import settings
from django.core.cache import cache
from django.db import models
from django.db.models.signals import post_delete, post_save
from django.dispatch import receiver


class TestCategory(models.Model):
    class ModuleScope(models.TextChoices):
        ACADEMIC = "academic", "Academic"
        GENERAL = "general", "General Training"

    name = models.CharField(max_length=120)
    slug = models.SlugField(max_length=120, unique=True)
    module_scope = models.CharField(
        max_length=16, choices=ModuleScope.choices, default=ModuleScope.ACADEMIC
    )
    description = models.TextField(blank=True, default="")
    style_prompt_guide = models.TextField(
        help_text="Defines tone, difficulty, and question distribution for this test series."
    )
    display_order = models.PositiveSmallIntegerField(default=0, db_index=True)

    class Meta:
        ordering = ["display_order", "name"]
        verbose_name = "Test Category"
        verbose_name_plural = "Test Categories"

    def __str__(self) -> str:
        return f"{self.name} ({self.get_module_scope_display()})"


class ReadingTest(models.Model):
    category = models.ForeignKey(
        TestCategory, related_name="reading_tests", on_delete=models.CASCADE
    )
    test_number = models.PositiveIntegerField()
    title = models.CharField(max_length=255)
    slug = models.SlugField(max_length=255, unique=True)
    duration_minutes = models.PositiveSmallIntegerField(default=60)
    is_published = models.BooleanField(default=True)
    answer_key = models.JSONField(
        default=dict,
        blank=True,
        help_text='Mapping of question number to correct answer: {"1": "TRUE", "2": "B"}',
    )
    explanations = models.JSONField(
        default=dict,
        blank=True,
        help_text='Mapping of question number to explanation: {"1": "Paragraph B states..."}',
    )
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["category__display_order", "test_number"]
        constraints = [
            models.UniqueConstraint(
                fields=["category", "test_number"],
                name="unique_reading_test_number_per_category",
            )
        ]
        indexes = [
            models.Index(fields=["category", "is_published", "test_number"]),
        ]

    def __str__(self) -> str:
        return f"{self.category.name} — Reading Test {self.test_number}"


class ReadingPassage(models.Model):
    class PassageNumber(models.IntegerChoices):
        PASSAGE_1 = 1, "Passage 1"
        PASSAGE_2 = 2, "Passage 2"
        PASSAGE_3 = 3, "Passage 3"

    test = models.ForeignKey(
        ReadingTest, related_name="passages", on_delete=models.CASCADE
    )
    passage_number = models.PositiveSmallIntegerField(choices=PassageNumber.choices)
    heading = models.CharField(max_length=255)
    subheading = models.CharField(max_length=255, blank=True, default="")
    body_paragraphs = models.JSONField(
        default=list,
        help_text='List of paragraph objects: [{"label": "A", "text": "..."}]',
    )
    questions = models.JSONField(
        default=list,
        help_text=(
            "List of question objects (1..40) supporting tfng, ynng, mcq, "
            "matching_headings, and fill_blank."
        ),
    )

    class Meta:
        ordering = ["passage_number"]
        constraints = [
            models.UniqueConstraint(
                fields=["test", "passage_number"],
                name="unique_passage_number_per_reading_test",
            )
        ]

    def __str__(self) -> str:
        return f"{self.test} · Passage {self.passage_number}: {self.heading}"


class WritingTest(models.Model):
    class Task1Type(models.TextChoices):
        LINE_CHART = "line_chart", "Line Chart"
        BAR_CHART = "bar_chart", "Bar Chart"
        PIE_CHART = "pie_chart", "Pie Chart"
        TABLE = "table", "Table"
        PROCESS = "process", "Process Diagram"
        MAP = "map", "Map"
        FORMAL_LETTER = "formal_letter", "Formal Letter"
        INFORMAL_LETTER = "informal_letter", "Informal Letter"

    category = models.ForeignKey(
        TestCategory, related_name="writing_tests", on_delete=models.CASCADE
    )
    test_number = models.PositiveIntegerField()
    title = models.CharField(max_length=255)
    slug = models.SlugField(max_length=255, unique=True)
    duration_minutes = models.PositiveSmallIntegerField(default=60)
    is_published = models.BooleanField(default=True)
    created_at = models.DateTimeField(auto_now_add=True)

    task1_type = models.CharField(max_length=24, choices=Task1Type.choices)
    task1_prompt = models.TextField()
    task1_chart_data = models.JSONField(null=True, blank=True)
    task1_sample_answer = models.TextField(blank=True, default="")

    task2_prompt = models.TextField()
    task2_sample_answer = models.TextField(blank=True, default="")
    band_rubric_notes = models.JSONField(default=dict, blank=True)

    class Meta:
        ordering = ["category__display_order", "test_number"]
        constraints = [
            models.UniqueConstraint(
                fields=["category", "test_number"],
                name="unique_writing_test_number_per_category",
            )
        ]
        indexes = [
            models.Index(fields=["category", "is_published", "test_number"]),
        ]

    def __str__(self) -> str:
        return f"{self.category.name} — Writing Test {self.test_number}"


class WritingSubmission(models.Model):
    class AIStatus(models.TextChoices):
        NOT_REQUESTED = "not_requested", "Not Requested"
        PENDING = "pending", "Pending"
        COMPLETED = "completed", "Completed"
        FAILED = "failed", "Failed"
        RATE_LIMITED = "rate_limited", "Rate Limited"

    user = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        related_name="writing_submissions",
        on_delete=models.CASCADE,
    )
    writing_test = models.ForeignKey(
        WritingTest, related_name="submissions", on_delete=models.CASCADE
    )
    category = models.ForeignKey(
        TestCategory, related_name="writing_submissions", on_delete=models.CASCADE
    )
    task1_response = models.TextField()
    task2_response = models.TextField()
    task1_word_count = models.PositiveIntegerField(default=0)
    task2_word_count = models.PositiveIntegerField(default=0)
    time_spent_seconds = models.PositiveIntegerField(default=0)
    ai_status = models.CharField(
        max_length=20,
        choices=AIStatus.choices,
        default=AIStatus.NOT_REQUESTED,
        db_index=True,
    )
    ai_feedback = models.JSONField(null=True, blank=True)
    submission_hash = models.CharField(max_length=64, blank=True, default="", db_index=True)
    ai_evaluated_at = models.DateTimeField(null=True, blank=True)
    created_at = models.DateTimeField(auto_now_add=True, db_index=True)

    class Meta:
        ordering = ["-created_at"]
        indexes = [
            models.Index(fields=["user", "category", "-created_at"]),
            models.Index(fields=["user", "submission_hash"]),
            models.Index(fields=["user", "ai_evaluated_at"]),
        ]

    def __str__(self) -> str:
        return f"{self.user_id} · {self.writing_test.slug} @ {self.created_at:%Y-%m-%d %H:%M}"


class ReadingSubmission(models.Model):
    """Stores an authenticated learner's Reading attempt, deterministic score, and optional AI review."""

    user = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        related_name="reading_submissions",
        on_delete=models.CASCADE,
    )
    reading_test = models.ForeignKey(
        ReadingTest, related_name="submissions", on_delete=models.CASCADE
    )
    category = models.ForeignKey(
        TestCategory, related_name="reading_submissions", on_delete=models.CASCADE
    )
    answers = models.JSONField(default=dict)
    score = models.PositiveSmallIntegerField(default=0)
    total_questions = models.PositiveSmallIntegerField(default=0)
    estimated_band = models.DecimalField(max_digits=3, decimal_places=1, default=0.0)
    question_results = models.JSONField(default=list)
    time_spent_seconds = models.PositiveIntegerField(default=0)
    ai_status = models.CharField(
        max_length=20,
        choices=WritingSubmission.AIStatus.choices,
        default=WritingSubmission.AIStatus.NOT_REQUESTED,
        db_index=True,
    )
    ai_feedback = models.JSONField(null=True, blank=True)
    ai_evaluated_at = models.DateTimeField(null=True, blank=True)
    created_at = models.DateTimeField(auto_now_add=True, db_index=True)

    class Meta:
        ordering = ["-created_at"]
        indexes = [
            models.Index(fields=["user", "category", "-created_at"]),
            models.Index(fields=["user", "ai_evaluated_at"]),
        ]

    def __str__(self) -> str:
        return f"{self.user_id} · {self.reading_test.slug} ({self.score}/{self.total_questions})"


TESTS_BANK_CACHE_VERSION_KEY = "tests_bank:cache_version"
TESTS_BANK_VERSION_TTL = 86400


def get_tests_bank_cache_version() -> int:
    try:
        ver = cache.get(TESTS_BANK_CACHE_VERSION_KEY)
        if ver is None:
            cache.set(TESTS_BANK_CACHE_VERSION_KEY, 1, timeout=TESTS_BANK_VERSION_TTL)
            return 1
        return int(ver)
    except Exception:
        return 1


@receiver([post_save, post_delete], sender=TestCategory)
@receiver([post_save, post_delete], sender=ReadingTest)
@receiver([post_save, post_delete], sender=ReadingPassage)
@receiver([post_save, post_delete], sender=WritingTest)
def invalidate_tests_bank_cache(**_kwargs) -> None:
    try:
        new_ver = cache.incr(TESTS_BANK_CACHE_VERSION_KEY)
        if new_ver is None:
            cache.set(TESTS_BANK_CACHE_VERSION_KEY, 2, timeout=TESTS_BANK_VERSION_TTL)
    except Exception:
        try:
            cache.set(TESTS_BANK_CACHE_VERSION_KEY, 2, timeout=TESTS_BANK_VERSION_TTL)
        except Exception:
            pass
