from django.contrib import admin

from .models import ReadingPassage, ReadingSubmission, ReadingTest, TestCategory, WritingSubmission, WritingTest


class ReadingPassageInline(admin.StackedInline):
    model = ReadingPassage
    extra = 0
    ordering = ("passage_number",)


@admin.register(TestCategory)
class TestCategoryAdmin(admin.ModelAdmin):
    list_display = ("display_order", "name", "slug", "module_scope")
    list_filter = ("module_scope",)
    search_fields = ("name", "slug", "description")
    prepopulated_fields = {"slug": ("name",)}


@admin.register(ReadingTest)
class ReadingTestAdmin(admin.ModelAdmin):
    list_display = ("title", "category", "test_number", "duration_minutes", "is_published", "created_at")
    list_filter = ("category", "is_published")
    search_fields = ("title", "slug", "category__name")
    prepopulated_fields = {"slug": ("title",)}
    inlines = [ReadingPassageInline]


@admin.register(ReadingPassage)
class ReadingPassageAdmin(admin.ModelAdmin):
    list_display = ("test", "passage_number", "heading")
    list_filter = ("passage_number", "test__category")
    search_fields = ("heading", "subheading", "test__title")


@admin.register(WritingTest)
class WritingTestAdmin(admin.ModelAdmin):
    list_display = ("title", "category", "test_number", "task1_type", "is_published", "created_at")
    list_filter = ("category", "is_published", "task1_type")
    search_fields = ("title", "slug", "task1_prompt", "task2_prompt", "category__name")
    prepopulated_fields = {"slug": ("title",)}


@admin.register(WritingSubmission)
class WritingSubmissionAdmin(admin.ModelAdmin):
    list_display = (
        "id",
        "user",
        "writing_test",
        "category",
        "task1_word_count",
        "task2_word_count",
        "ai_status",
        "time_spent_seconds",
        "created_at",
    )
    list_filter = ("category", "ai_status", "created_at")
    search_fields = ("user__email", "writing_test__title", "writing_test__slug")
