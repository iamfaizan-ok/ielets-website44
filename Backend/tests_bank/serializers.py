"""DRF serializers for Bandora IELTS Reading & Writing Test Bank."""

from rest_framework import serializers

from .models import ReadingPassage, ReadingTest, TestCategory, WritingTest


class TestCategorySerializer(serializers.ModelSerializer):
    reading_count = serializers.IntegerField(read_only=True)
    writing_count = serializers.IntegerField(read_only=True)
    total_tests = serializers.IntegerField(read_only=True, default=0)
    solved_tests = serializers.IntegerField(read_only=True, default=0)
    progress_percent = serializers.FloatField(read_only=True, default=0.0)

    class Meta:
        model = TestCategory
        fields = (
            "id",
            "name",
            "slug",
            "module_scope",
            "description",
            "display_order",
            "reading_count",
            "writing_count",
            "total_tests",
            "solved_tests",
            "progress_percent",
        )


class ReadingTestSummarySerializer(serializers.ModelSerializer):
    category_name = serializers.CharField(source="category.name", read_only=True)
    category_slug = serializers.CharField(source="category.slug", read_only=True)
    module_scope = serializers.CharField(source="category.module_scope", read_only=True)
    has_answers = serializers.SerializerMethodField()

    class Meta:
        model = ReadingTest
        fields = (
            "id",
            "test_number",
            "title",
            "slug",
            "duration_minutes",
            "category_name",
            "category_slug",
            "module_scope",
            "has_answers",
            "created_at",
        )

    def get_has_answers(self, _obj) -> bool:
        return False


class ReadingPassageSerializer(serializers.ModelSerializer):
    class Meta:
        model = ReadingPassage
        fields = (
            "id",
            "passage_number",
            "heading",
            "subheading",
            "body_paragraphs",
            "questions",
        )

    def to_representation(self, instance):
        data = super().to_representation(instance)
        safe_questions = []
        for q in data.get("questions") or []:
            if isinstance(q, dict):
                cleaned = {
                    k: v
                    for k, v in q.items()
                    if k not in {"correct_answer", "answer", "explanation"}
                }
                safe_questions.append(cleaned)
        data["questions"] = safe_questions
        return data


class ReadingTestDetailSerializer(ReadingTestSummarySerializer):
    passages = ReadingPassageSerializer(many=True, read_only=True)

    class Meta(ReadingTestSummarySerializer.Meta):
        fields = ReadingTestSummarySerializer.Meta.fields + ("passages",)


class ReadingSubmissionCreateSerializer(serializers.Serializer):
    answers = serializers.DictField(
        child=serializers.CharField(allow_blank=True, max_length=255),
        default=dict,
    )
    time_spent_seconds = serializers.IntegerField(min_value=0, max_value=14400, default=0)

    def validate_answers(self, value: dict) -> dict:
        if len(value) > 60:
            raise serializers.ValidationError("Too many answer keys supplied.")
        return {str(k).strip()[:16]: str(v).strip() for k, v in value.items()}


class WritingTestSummarySerializer(serializers.ModelSerializer):
    category_name = serializers.CharField(source="category.name", read_only=True)
    category_slug = serializers.CharField(source="category.slug", read_only=True)
    module_scope = serializers.CharField(source="category.module_scope", read_only=True)

    class Meta:
        model = WritingTest
        fields = (
            "id",
            "test_number",
            "title",
            "slug",
            "duration_minutes",
            "task1_type",
            "category_name",
            "category_slug",
            "module_scope",
            "created_at",
        )


class WritingTestPromptSerializer(WritingTestSummarySerializer):
    """Unsubmitted test payload: never exposes sample answers or rubric notes."""

    class Meta(WritingTestSummarySerializer.Meta):
        fields = WritingTestSummarySerializer.Meta.fields + (
            "task1_prompt",
            "task1_chart_data",
            "task2_prompt",
        )


class WritingSubmissionCreateSerializer(serializers.Serializer):
    task1_response = serializers.CharField(allow_blank=False, trim_whitespace=True)
    task2_response = serializers.CharField(allow_blank=False, trim_whitespace=True)
    time_spent_seconds = serializers.IntegerField(min_value=0, max_value=14400, default=0)

    def validate_task1_response(self, value: str) -> str:
        if len(value.split()) < 150:
            raise serializers.ValidationError("Task 1 response must be at least 150 words.")
        return value

    def validate_task2_response(self, value: str) -> str:
        if len(value.split()) < 250:
            raise serializers.ValidationError("Task 2 response must be at least 250 words.")
        return value
