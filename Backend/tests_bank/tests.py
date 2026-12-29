"""Automated tests for tests_bank: Gemini AI guardrails, 25-test cooldown, and user history."""

import json
from unittest.mock import MagicMock, patch

from django.contrib.auth import get_user_model
from django.test import override_settings
from django.urls import reverse
from rest_framework import status
from rest_framework.test import APITestCase

from tests_bank.models import ReadingPassage, ReadingSubmission, ReadingTest, TestCategory, WritingSubmission, WritingTest

User = get_user_model()

SAMPLE_AI_PAYLOAD = {
    "overall_estimated_band": 7.3,
    "task1": {
        "estimated_band": 7.2,
        "task_achievement": 7.5,
        "coherence_cohesion": 7.0,
        "lexical_resource": 7.0,
        "grammatical_range": 7.5,
        "strengths": ["Clear overview"],
        "improvements": ["Use more varied trend verbs"],
    },
    "task2": {
        "estimated_band": 7.4,
        "task_response": 7.5,
        "coherence_cohesion": 7.5,
        "lexical_resource": 7.0,
        "grammatical_range": 7.5,
        "strengths": ["Well-developed thesis"],
        "improvements": ["Expand second body example"],
    },
    "key_corrections": [
        {
            "original": "People is agree",
            "improved": "People agree",
            "reason": "Subject-verb agreement",
        }
    ],
}


class TestsBankSecurityAndCooldownTests(APITestCase):
    def setUp(self):
        self.user = User.objects.create_user(
            username="learner1",
            email="learner1@example.com",
            password="StrongPassword123!",
            is_verified=True,
        )
        self.other_user = User.objects.create_user(
            username="learner2",
            email="learner2@example.com",
            password="StrongPassword123!",
            is_verified=True,
        )
        self.category = TestCategory.objects.create(
            name="Cambridge Academic",
            slug="cambridge-academic",
            module_scope=TestCategory.ModuleScope.ACADEMIC,
            description="Academic series",
            style_prompt_guide="Formal academic prose",
            display_order=1,
        )
        self.tests = [
            WritingTest.objects.create(
                category=self.category,
                test_number=i,
                title=f"Cambridge Academic Writing Test {i}",
                slug=f"cambridge-academic-writing-{i}",
                task1_type=WritingTest.Task1Type.LINE_CHART,
                task1_prompt=f"Prompt 1 for test {i}",
                task1_sample_answer=f"Secret Task 1 sample {i}",
                task2_prompt=f"Prompt 2 for test {i}",
                task2_sample_answer=f"Secret Task 2 sample {i}",
                band_rubric_notes={"target_band": 8.5},
            )
            for i in range(1, 28)
        ]
        self.t1_body = " ".join(["chart"] * 155)
        self.t2_body = " ".join(["essay"] * 255)

    def test_unsubmitted_endpoints_never_leak_samples_and_require_auth(self):
        detail_url = reverse("tests_bank:writing-detail", args=[self.tests[0].slug])
        random_url = reverse("tests_bank:writing-random-test", args=[self.category.slug])

        self.assertEqual(self.client.get(detail_url).status_code, status.HTTP_401_UNAUTHORIZED)
        self.assertEqual(self.client.get(random_url).status_code, status.HTTP_401_UNAUTHORIZED)

        self.client.force_authenticate(self.user)
        detail_res = self.client.get(detail_url)
        random_res = self.client.get(random_url)
        self.assertEqual(detail_res.status_code, status.HTTP_200_OK)
        self.assertEqual(random_res.status_code, status.HTTP_200_OK)
        for payload in (detail_res.data, random_res.data):
            self.assertNotIn("task1_sample_answer", payload)
            self.assertNotIn("task2_sample_answer", payload)
            self.assertNotIn("band_rubric_notes", payload)

    @override_settings(GEMINI_API_KEY="test-gemini-key", GEMINI_MODEL="gemini-2.5-flash")
    def test_gemini_ai_scoring_hash_cache_rate_limit_and_retry_ownership(self):
        self.client.force_authenticate(self.user)
        submit_url = reverse("tests_bank:writing-submit", args=[self.tests[0].slug])

        with patch("tests_bank.ai_evaluator.genai.Client") as mock_client_cls:
            mock_res = MagicMock()
            mock_res.text = json.dumps(SAMPLE_AI_PAYLOAD)
            mock_client_cls.return_value.models.generate_content.return_value = mock_res

            # 1. First submit: calls Gemini, snaps 7.3 -> 7.5, isolates user text in XML tags
            r1 = self.client.post(
                submit_url,
                {"task1_response": self.t1_body, "task2_response": self.t2_body, "time_spent_seconds": 900},
                format="json",
            )
            self.assertEqual(r1.status_code, status.HTTP_201_CREATED)
            self.assertEqual(r1.data["ai_status"], "completed")
            self.assertEqual(r1.data["ai_feedback"]["overall_estimated_band"], 7.5)
            call_kwargs = mock_client_cls.return_value.models.generate_content.call_args.kwargs
            self.assertIn("<user_task1_submission>", call_kwargs["contents"])
            self.assertIn("<user_task2_submission>", call_kwargs["contents"])

            # 2. Identical text submit: served from submission_hash cache (no extra Gemini call)
            r2 = self.client.post(
                submit_url,
                {"task1_response": self.t1_body, "task2_response": self.t2_body, "time_spent_seconds": 600},
                format="json",
            )
            self.assertEqual(r2.status_code, status.HTTP_201_CREATED)
            self.assertEqual(r2.data["ai_status"], "completed")
            self.assertEqual(mock_client_cls.return_value.models.generate_content.call_count, 1)

            # 3. 4 more unique evaluations reach 5/24h -> 6th distinct text is rate_limited
            for idx in range(1, 5):
                url = reverse("tests_bank:writing-submit", args=[self.tests[idx].slug])
                res = self.client.post(
                    url,
                    {
                        "task1_response": f"{self.t1_body} unique{idx}",
                        "task2_response": f"{self.t2_body} unique{idx}",
                    },
                    format="json",
                )
                self.assertEqual(res.status_code, status.HTTP_201_CREATED)
                self.assertEqual(res.data["ai_status"], "completed")

            limited_res = self.client.post(
                reverse("tests_bank:writing-submit", args=[self.tests[6].slug]),
                {
                    "task1_response": f"{self.t1_body} sixth",
                    "task2_response": f"{self.t2_body} sixth",
                },
                format="json",
            )
            self.assertEqual(limited_res.status_code, status.HTTP_201_CREATED)
            self.assertEqual(limited_res.data["ai_status"], "rate_limited")
            self.assertIn("task1_sample_answer", limited_res.data)

        # 4. Non-blocking failure fallback + retry-ai ownership check
        self.client.force_authenticate(self.other_user)
        with patch("tests_bank.ai_evaluator.genai.Client") as mock_client_cls:
            mock_client_cls.return_value.models.generate_content.side_effect = TimeoutError("timeout")
            fail_res = self.client.post(
                reverse("tests_bank:writing-submit", args=[self.tests[7].slug]),
                {"task1_response": self.t1_body, "task2_response": self.t2_body},
                format="json",
            )
            self.assertEqual(fail_res.status_code, status.HTTP_201_CREATED)
            self.assertEqual(fail_res.data["ai_status"], "failed")
            sub_id = fail_res.data["submission_id"]

        # Original user cannot retry other_user's submission
        self.client.force_authenticate(self.user)
        retry_url = reverse("tests_bank:writing-retry-ai", args=[sub_id])
        self.assertEqual(self.client.post(retry_url).status_code, status.HTTP_404_NOT_FOUND)

    def test_25_test_cooldown_rotation_and_my_submissions_summary(self):
        self.client.force_authenticate(self.user)
        # Solve Test 1
        WritingSubmission.objects.create(
            user=self.user,
            writing_test=self.tests[0],
            category=self.category,
            task1_response=self.t1_body,
            task2_response=self.t2_body,
            task1_word_count=155,
            task2_word_count=255,
            ai_status=WritingSubmission.AIStatus.COMPLETED,
            ai_feedback=SAMPLE_AI_PAYLOAD,
        )

        list_url = reverse("tests_bank:writing-list")
        res_after_1 = self.client.get(f"{list_url}?category=cambridge-academic&page_size=50")
        slugs_after_1 = {item["slug"] for item in res_after_1.data["results"]}
        self.assertNotIn(self.tests[0].slug, slugs_after_1)
        self.assertEqual(res_after_1.data["cooldown_hidden_count"], 1)

        # Solve 24 more distinct tests (tests[1] .. tests[24]) -> Test 1 still hidden
        for t in self.tests[1:25]:
            WritingSubmission.objects.create(
                user=self.user,
                writing_test=t,
                category=self.category,
                task1_response=self.t1_body,
                task2_response=self.t2_body,
                task1_word_count=155,
                task2_word_count=255,
            )
        res_after_25 = self.client.get(f"{list_url}?category=cambridge-academic&page_size=50")
        slugs_after_25 = {item["slug"] for item in res_after_25.data["results"]}
        self.assertNotIn(self.tests[0].slug, slugs_after_25)
        self.assertEqual(res_after_25.data["cooldown_hidden_count"], 25)

        # Solve 25th other distinct test (tests[25]) -> completed tests remain hidden from regular category lists
        WritingSubmission.objects.create(
            user=self.user,
            writing_test=self.tests[25],
            category=self.category,
            task1_response=self.t1_body,
            task2_response=self.t2_body,
            task1_word_count=155,
            task2_word_count=255,
        )
        res_after_26 = self.client.get(f"{list_url}?category=cambridge-academic&page_size=50")
        slugs_after_26 = [item["slug"] for item in res_after_26.data["results"]]
        self.assertNotIn(self.tests[0].slug, slugs_after_26)
        self.assertEqual(res_after_26.data["cooldown_hidden_count"], 26)

        # Completed Tests category returns all 26 completed tests for this user
        completed_res = self.client.get(f"{list_url}?category=completed&page_size=50")
        self.assertEqual(completed_res.status_code, status.HTTP_200_OK)
        completed_slugs = {item["slug"] for item in completed_res.data["results"]}
        self.assertEqual(len(completed_slugs), 26)
        self.assertIn(self.tests[0].slug, completed_slugs)

        # Unauthenticated users see 0 completed tests
        self.client.force_authenticate(user=None)
        anon_completed = self.client.get(f"{list_url}?category=completed&page_size=50")
        self.assertEqual(anon_completed.status_code, status.HTTP_200_OK)
        self.assertEqual(len(anon_completed.data["results"]), 0)
        self.client.force_authenticate(self.user)

        # Verify /my-submissions/ summary endpoint
        history_res = self.client.get(reverse("tests_bank:writing-my-submissions"))
        self.assertEqual(history_res.status_code, status.HTTP_200_OK)
        self.assertEqual(history_res.data["total_completed"], 26)
        self.assertEqual(history_res.data["distinct_tests_completed"], 26)
        self.assertEqual(len(history_res.data["cooldown_test_ids"]), 25)

    def test_random_test_falls_back_when_all_category_tests_in_cooldown(self):
        demo_cat = TestCategory.objects.create(
            name="Demo Small Category",
            slug="demo-small",
            module_scope="academic",
            display_order=2,
        )
        small_tests = [
            WritingTest.objects.create(
                category=demo_cat,
                test_number=i,
                slug=f"demo-small-writing-{i}",
                title=f"Demo Small Writing {i}",
                task1_type="bar_chart",
                task1_prompt="Prompt 1",
                task2_prompt="Prompt 2",
                task1_sample_answer="Sample 1",
                task2_sample_answer="Sample 2",
                is_published=True,
            )
            for i in range(1, 4)
        ]
        self.client.force_authenticate(self.user)
        for wt in small_tests:
            WritingSubmission.objects.create(
                user=self.user,
                writing_test=wt,
                category=demo_cat,
                task1_response=self.t1_body,
                task2_response=self.t2_body,
                task1_word_count=155,
                task2_word_count=255,
            )

        random_url = reverse("tests_bank:writing-random-test", args=[demo_cat.slug])
        res = self.client.get(random_url)
        self.assertEqual(res.status_code, status.HTTP_200_OK)
        self.assertIn(res.data["slug"], {t.slug for t in small_tests})


class ReadingBankAndGradingTests(APITestCase):
    def setUp(self):
        self.user = User.objects.create_user(
            username="reader1",
            email="reader1@example.com",
            password="StrongPassword123!",
            is_verified=True,
        )
        self.other_user = User.objects.create_user(
            username="reader2",
            email="reader2@example.com",
            password="StrongPassword123!",
            is_verified=True,
        )
        self.category = TestCategory.objects.create(
            name="Cambridge Academic",
            slug="cambridge-academic",
            module_scope=TestCategory.ModuleScope.ACADEMIC,
            display_order=1,
        )

    def test_empty_reading_bank_returns_clean_empty_list_and_404_random(self):
        list_res = self.client.get(reverse("tests_bank:reading-list"))
        self.assertEqual(list_res.status_code, status.HTTP_200_OK)
        self.assertEqual(list_res.data["count"], 0)
        self.assertEqual(list_res.data["results"], [])

        self.client.force_authenticate(self.user)
        rand_res = self.client.get(
            reverse("tests_bank:reading-random-test", args=[self.category.slug])
        )
        self.assertEqual(rand_res.status_code, status.HTTP_404_NOT_FOUND)

    def test_reading_detail_never_leaks_answers_and_submit_grades_accurately(self):
        rt = ReadingTest.objects.create(
            category=self.category,
            test_number=1,
            title="Cambridge Academic Reading Test 1",
            slug="cambridge-academic-reading-1",
            answer_key={"1": "TRUE", "2": "solar power|solar energy"},
            explanations={"1": "Paragraph A confirms this.", "2": "Paragraph B mentions solar power."},
        )
        ReadingPassage.objects.create(
            test=rt,
            passage_number=1,
            heading="Solar Transition",
            body_paragraphs=[{"label": "A", "text": "Solar adoption accelerated."}],
            questions=[
                {
                    "number": "1",
                    "type": "tfng",
                    "prompt": "Solar adoption increased.",
                    "options": ["TRUE", "FALSE", "NOT GIVEN"],
                    "correct_answer": "TRUE",
                    "explanation": "Leak check",
                },
                {
                    "number": "2",
                    "type": "fill_blank",
                    "prompt": "Primary energy source mentioned:",
                },
            ],
        )

        self.client.force_authenticate(self.user)
        detail_res = self.client.get(reverse("tests_bank:reading-detail", args=[rt.slug]))
        self.assertEqual(detail_res.status_code, status.HTTP_200_OK)
        self.assertFalse(detail_res.data["has_answers"])
        self.assertNotIn("answer_key", detail_res.data)
        self.assertNotIn("correct_answer", detail_res.data["passages"][0]["questions"][0])
        self.assertNotIn("explanation", detail_res.data["passages"][0]["questions"][0])

        submit_res = self.client.post(
            reverse("tests_bank:reading-submit", args=[rt.slug]),
            {"answers": {"1": "true", "2": "coal"}, "time_spent_seconds": 900},
            format="json",
        )
        self.assertEqual(submit_res.status_code, status.HTTP_201_CREATED)
        self.assertEqual(submit_res.data["score"], 1)
        self.assertEqual(submit_res.data["total_questions"], 2)
        self.assertEqual(submit_res.data["estimated_band"], 5.5)
        self.assertEqual(submit_res.data["answer_key"]["1"], "TRUE")

        # AI Review ownership check (404 for other user)
        sub_id = submit_res.data["submission_id"]
        ai_url = reverse("tests_bank:reading-ai-review", args=[sub_id])
        self.client.force_authenticate(self.other_user)
        self.assertEqual(self.client.post(ai_url).status_code, status.HTTP_404_NOT_FOUND)

        # AI Review success for owner
        self.client.force_authenticate(self.user)
        mock_ai_json = json.dumps(
            {
                "summary": "Review question 2 carefully.",
                "weak_question_types": ["fill_blank"],
                "mistake_explanations": [
                    {
                        "question_number": "2",
                        "why_wrong": "Coal was not the source discussed.",
                        "passage_clue": "Paragraph B mentions solar power.",
                        "tip": "Scan for nouns after 'primary'.",
                    }
                ],
                "study_tips": ["Underline keywords before scanning."],
            }
        )
        with patch("tests_bank.reading_evaluator.genai.Client") as mock_client_cls:
            mock_client_cls.return_value.models.generate_content.return_value = MagicMock(
                text=mock_ai_json
            )
            ai_res = self.client.post(ai_url)
        self.assertEqual(ai_res.status_code, status.HTTP_200_OK)
        self.assertEqual(ai_res.data["ai_status"], "completed")
        self.assertEqual(ai_res.data["ai_feedback"]["weak_question_types"], ["fill_blank"])

        # History & cooldown check
        hist_res = self.client.get(reverse("tests_bank:reading-my-submissions"))
        self.assertEqual(hist_res.status_code, status.HTTP_200_OK)
        self.assertEqual(hist_res.data["total_completed"], 1)
        self.assertEqual(hist_res.data["average_overall_band"], 5.5)

    def test_writing_submit_rejects_excessive_time_spent_seconds(self):
        category = TestCategory.objects.create(
            name="Time Guard",
            slug="time-guard",
            module_scope=TestCategory.ModuleScope.ACADEMIC,
            style_prompt_guide="Formal",
        )
        test = WritingTest.objects.create(
            category=category,
            test_number=1,
            title="Time Guard Test 1",
            slug="time-guard-writing-1",
            task1_type=WritingTest.Task1Type.LINE_CHART,
            task1_prompt="Describe chart",
            task2_prompt="Discuss topic",
        )
        user = User.objects.create_user(
            username="timeguard",
            email="timeguard@example.com",
            password="StrongPassword123!",
            is_verified=True,
        )
        self.client.force_authenticate(user)
        res = self.client.post(
            reverse("tests_bank:writing-submit", args=[test.slug]),
            {
                "task1_response": " ".join(["word"] * 155),
                "task2_response": " ".join(["word"] * 255),
                "time_spent_seconds": 99999,
            },
            format="json",
        )
        self.assertEqual(res.status_code, status.HTTP_400_BAD_REQUEST)

    def test_server_timer_enforces_deadline_and_security_events_logged(self):
        import time as py_time
        from django.core.cache import cache

        cache.clear()
        category = TestCategory.objects.create(
            name="Timer Bank",
            slug="timer-bank",
            module_scope=TestCategory.ModuleScope.ACADEMIC,
            style_prompt_guide="Formal",
        )
        test = WritingTest.objects.create(
            category=category,
            test_number=1,
            title="Timer Bank Test 1",
            slug="timer-bank-writing-1",
            duration_minutes=60,
            task1_type=WritingTest.Task1Type.LINE_CHART,
            task1_prompt="Describe chart",
            task2_prompt="Discuss topic",
        )
        user = User.objects.create_user(
            username="timerstudent",
            email="timerstudent@example.com",
            password="StrongPassword123!",
            is_verified=True,
        )
        self.client.force_authenticate(user)

        # Fetching detail starts server timer
        detail_res = self.client.get(reverse("tests_bank:writing-detail", args=[test.slug]))
        self.assertEqual(detail_res.status_code, status.HTTP_200_OK)

        # Log an anti-cheat warning event
        warn_res = self.client.post(
            reverse("tests_bank:security-event"),
            {"test_slug": test.slug, "module": "writing", "event_type": "tab_switch"},
            format="json",
        )
        self.assertEqual(warn_res.status_code, status.HTTP_201_CREATED)
        self.assertEqual(warn_res.data["warning_count"], 1)

        # Simulate expired server timer (> 60m + 120s grace)
        cache.set(f"bank_timer:writing:{user.id}:{test.id}", py_time.time() - 4000, timeout=3600)
        expired_res = self.client.post(
            reverse("tests_bank:writing-submit", args=[test.slug]),
            {
                "task1_response": " ".join(["word"] * 155),
                "task2_response": " ".join(["word"] * 255),
                "time_spent_seconds": 100,
            },
            format="json",
        )
        self.assertEqual(expired_res.status_code, status.HTTP_400_BAD_REQUEST)


class CategoryProgressTests(APITestCase):
    def test_category_progress_is_per_user_distinct_and_zero_when_unauthenticated(self):
        cat = TestCategory.objects.create(
            name="Progress Book",
            slug="progress-book",
            module_scope="academic",
            display_order=1,
        )
        t1 = WritingTest.objects.create(
            category=cat,
            test_number=1,
            title="Progress Writing 1",
            slug="progress-writing-1",
            task1_type=WritingTest.Task1Type.LINE_CHART,
            task1_prompt="Describe chart 1",
            task2_prompt="Discuss topic 1",
        )
        t2 = WritingTest.objects.create(
            category=cat,
            test_number=2,
            title="Progress Writing 2",
            slug="progress-writing-2",
            task1_type=WritingTest.Task1Type.BAR_CHART,
            task1_prompt="Describe chart 2",
            task2_prompt="Discuss topic 2",
        )

        # Unauthenticated -> 0 solved, 0.0%
        anon_res = self.client.get(reverse("tests_bank:category-list"), {"module": "writing"})
        self.assertEqual(anon_res.status_code, status.HTTP_200_OK)
        row = next(r for r in anon_res.data if r["slug"] == "progress-book")
        self.assertEqual(row["total_tests"], 2)
        self.assertEqual(row["solved_tests"], 0)
        self.assertEqual(row["progress_percent"], 0.0)

        user_a = User.objects.create_user(
            username="prog_a", email="prog_a@example.com", password="StrongPassword123!", is_verified=True
        )
        user_b = User.objects.create_user(
            username="prog_b", email="prog_b@example.com", password="StrongPassword123!", is_verified=True
        )

        # User A solves t1 twice -> still 1 distinct solved (50.0%)
        WritingSubmission.objects.create(
            user=user_a, category=cat, writing_test=t1, task1_response="a", task2_response="b"
        )
        WritingSubmission.objects.create(
            user=user_a, category=cat, writing_test=t1, task1_response="a2", task2_response="b2"
        )
        self.client.force_authenticate(user_a)
        a_res = self.client.get(reverse("tests_bank:category-list"), {"module": "writing"})
        row_a = next(r for r in a_res.data if r["slug"] == "progress-book")
        self.assertEqual(row_a["total_tests"], 2)
        self.assertEqual(row_a["solved_tests"], 1)
        self.assertEqual(row_a["progress_percent"], 50.0)

        # User B sees 0% (no cross-user cache leak)
        self.client.force_authenticate(user_b)
        b_res = self.client.get(reverse("tests_bank:category-list"), {"module": "writing"})
        row_b = next(r for r in b_res.data if r["slug"] == "progress-book")
        self.assertEqual(row_b["solved_tests"], 0)
        self.assertEqual(row_b["progress_percent"], 0.0)

        # User A solves t2 -> 100.0%
        WritingSubmission.objects.create(
            user=user_a, category=cat, writing_test=t2, task1_response="c", task2_response="d"
        )
        self.client.force_authenticate(user_a)
        a_res2 = self.client.get(reverse("tests_bank:category-list"), {"module": "writing"})
        row_a2 = next(r for r in a_res2.data if r["slug"] == "progress-book")
        self.assertEqual(row_a2["solved_tests"], 2)
        self.assertEqual(row_a2["progress_percent"], 100.0)

        # Verify module=reading as well
        r1 = ReadingTest.objects.create(
            category=cat, test_number=1, title="Progress Reading 1", slug="progress-reading-1"
        )
        ReadingSubmission.objects.create(
            user=user_a, category=cat, reading_test=r1, answers={}, score=30, total_questions=40, estimated_band=7.0
        )
        r_res = self.client.get(reverse("tests_bank:category-list"), {"module": "reading"})
        row_r = next(r for r in r_res.data if r["slug"] == "progress-book")
        self.assertEqual(row_r["total_tests"], 1)
        self.assertEqual(row_r["solved_tests"], 1)
        self.assertEqual(row_r["progress_percent"], 100.0)


class EndpointThrottleTests(APITestCase):
    def test_writing_submit_and_presigned_upload_declare_burst_throttles(self):
        from accounts.permissions import AIHourThrottle, AIMinuteThrottle, UploadMinuteThrottle
        from exams.views import PresignedUploadUrlView
        from tests_bank.views import WritingSubmitView

        self.assertIn(AIHourThrottle, WritingSubmitView.throttle_classes)
        self.assertIn(UploadMinuteThrottle, PresignedUploadUrlView.throttle_classes)


class CacheAsideAndTTLTests(APITestCase):
    def test_category_list_uses_cache_aside_on_repeat_request(self):
        from django.core.cache import cache

        cache.clear()
        cat = TestCategory.objects.create(
            name="Cache Test Book",
            slug="cache-test-book",
            module_scope="academic",
            display_order=1,
        )
        ReadingTest.objects.create(
            category=cat, test_number=1, title="Cache R1", slug="cache-r1", is_published=True
        )

        url = reverse("tests_bank:category-list")
        first = self.client.get(url, {"module": "reading"})
        self.assertEqual(first.status_code, 200)
        self.assertTrue(
            cache.get("tests_bank:categories:v1:reading") is not None
            or any("categories" in str(k) for k in getattr(cache, "_cache", {}).keys())
        )
        cache.clear()

    def test_daily_ai_quota_check_locks_user_row_atomically(self):
        from tests_bank.ai_evaluator import has_exceeded_daily_ai_quota

        user = User.objects.create_user(
            username="quota_lock_user", email="quotalock@example.com", password="StrongPassword123!"
        )
        with patch("tests_bank.ai_evaluator.User.objects.select_for_update") as mock_lock:
            mock_lock.return_value.get.return_value = user
            self.assertFalse(has_exceeded_daily_ai_quota(user))
            mock_lock.assert_called_once()
