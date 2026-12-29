"""Exams models: structured IELTS tests (PostgreSQL) + R2 media references."""

from django.core.cache import cache
from django.db import models
from django.db.models.signals import post_delete, post_save
from django.dispatch import receiver


class IELTSTest(models.Model):
    class Module(models.TextChoices):
        READING = "reading", "Reading"
        LISTENING = "listening", "Listening"
        WRITING = "writing", "Writing"
        SPEAKING = "speaking", "Speaking"

    class Category(models.TextChoices):
        ACADEMIC = "ACADEMIC", "Academic"
        GENERAL = "GENERAL", "General Training"

    module = models.CharField(max_length=16, choices=Module.choices, db_index=True)
    title = models.CharField(max_length=255)
    book_series = models.CharField(max_length=120, default="Bandora Original", db_index=True)
    category = models.CharField(
        max_length=16, choices=Category.choices, default=Category.ACADEMIC
    )
    duration_minutes = models.PositiveSmallIntegerField(default=60)
    content = models.JSONField(default=dict)
    media_key = models.CharField(max_length=512, blank=True, default="")
    media_url = models.URLField(max_length=1024, blank=True, default="")
    is_active = models.BooleanField(default=True, db_index=True)
    created_at = models.DateTimeField(auto_now_add=True, db_index=True)

    class Meta:
        ordering = ["-created_at"]
        indexes = [models.Index(fields=["module", "is_active"])]

    def __str__(self) -> str:
        return f"[{self.module}] {self.title}"


class Question(models.Model):
    class QuestionType(models.TextChoices):
        TFNG = "TFNG", "True / False / Not Given"
        MCQ = "MCQ", "Multiple Choice"
        FILL = "FILL", "Summary / Sentence Completion"
        MATCHING = "MATCHING", "Matching Headings / Information"

    test = models.ForeignKey(
        IELTSTest, on_delete=models.CASCADE, related_name="questions"
    )
    order = models.PositiveIntegerField(default=1)
    question_type = models.CharField(max_length=16, choices=QuestionType.choices)
    prompt = models.TextField()
    options = models.JSONField(default=list, blank=True)
    # Anti-cheat: deferred at query level & omitted from take serializers
    correct_answer = models.CharField(max_length=255)
    explanation = models.TextField(blank=True, default="")

    class Meta:
        ordering = ["order", "id"]
        unique_together = ("test", "order")

    def __str__(self) -> str:
        return f"Q{self.order} ({self.question_type}) · Test {self.test_id}"


EXAMS_CACHE_VERSION_KEY = "exams:cache_version"
EXAMS_CACHE_VERSION_TTL = 86400


def get_exams_cache_version() -> int:
    try:
        ver = cache.get(EXAMS_CACHE_VERSION_KEY)
        if ver is None:
            cache.set(EXAMS_CACHE_VERSION_KEY, 1, timeout=EXAMS_CACHE_VERSION_TTL)
            return 1
        return int(ver)
    except Exception:
        return 1


@receiver([post_save, post_delete], sender=IELTSTest)
@receiver([post_save, post_delete], sender=Question)
def invalidate_exams_cache(**_kwargs) -> None:
    try:
        new_ver = cache.incr(EXAMS_CACHE_VERSION_KEY)
        if new_ver is None:
            cache.set(EXAMS_CACHE_VERSION_KEY, 2, timeout=EXAMS_CACHE_VERSION_TTL)
    except Exception:
        try:
            cache.set(EXAMS_CACHE_VERSION_KEY, 2, timeout=EXAMS_CACHE_VERSION_TTL)
        except Exception:
            pass
