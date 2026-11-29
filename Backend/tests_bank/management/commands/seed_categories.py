"""Idempotent seeder for the 7 Bandora IELTS Reading & Writing test categories."""

from django.core.management.base import BaseCommand

from tests_bank.models import TestCategory

CATEGORIES = [
    {
        "name": "Cambridge Academic",
        "slug": "cambridge-academic",
        "module_scope": TestCategory.ModuleScope.ACADEMIC,
        "display_order": 1,
        "description": (
            "Authentic past-paper style Academic Reading and Writing tasks matching the official "
            "Cambridge IELTS exam format and difficulty progression."
        ),
        "style_prompt_guide": (
            "Tone: Formal British/international academic prose suitable for university-level readers. "
            "Reading: 3 passages escalating from descriptive/factual (P1, Q1-13) to analytical/argumentative "
            "(P2-P3, Q14-40) using tfng, ynng, mcq, matching_headings, and fill_blank. "
            "Writing: Task 1 objective data/process description (150+ words); Task 2 formal academic essay (250+ words)."
        ),
    },
    {
        "name": "Cambridge General",
        "slug": "cambridge-general",
        "module_scope": TestCategory.ModuleScope.GENERAL,
        "display_order": 2,
        "description": (
            "General Training Reading passages and Writing letters/essays modeled on official Cambridge GT tests."
        ),
        "style_prompt_guide": (
            "Tone: Practical everyday, workplace, and social English escalating to a long-form general-interest text. "
            "Reading: Section 1 everyday notices/advertisements, Section 2 workplace handbooks/policies, Section 3 "
            "narrative/discursive passage (40 questions total: tfng, mcq, fill_blank). "
            "Writing: Task 1 formal/semi-formal/informal letter with 3 clear bullet points; Task 2 accessible general essay."
        ),
    },
    {
        "name": "Forecast Academic",
        "slug": "forecast-academic",
        "module_scope": TestCategory.ModuleScope.ACADEMIC,
        "display_order": 3,
        "description": (
            "High-frequency Academic Reading passages and Writing prompts curated for upcoming IELTS exam dates."
        ),
        "style_prompt_guide": (
            "Tone: Contemporary science, technology, urban policy, psychology, and climate research journalism. "
            "Reading: Emphasize dense paraphrasing, distractor traps, ynng/tfng nuance, and summary fill_blank. "
            "Writing: Trending comparative charts/tables for Task 1 and contemporary policy/society essays for Task 2."
        ),
    },
    {
        "name": "IELTS Trainer Academic",
        "slug": "ielts-trainer-academic",
        "module_scope": TestCategory.ModuleScope.ACADEMIC,
        "display_order": 4,
        "description": (
            "Guided Academic Reading and Writing tests with structured exam-strategy scaffolds and clear explanations."
        ),
        "style_prompt_guide": (
            "Tone: Pedagogical yet exam-authentic Academic prose with clean paragraph topic sentences. "
            "Reading: Balanced mix of matching_headings, tfng, mcq, and fill_blank with step-by-step paragraph "
            "reference explanations. Writing: Clear Task 1 overview/grouping cues and structured Task 2 outlines."
        ),
    },
    {
        "name": "Collins Practice Tests",
        "slug": "collins-practice-tests",
        "module_scope": TestCategory.ModuleScope.ACADEMIC,
        "display_order": 5,
        "description": (
            "Structured Academic practice sets focused on skimming, scanning, coherence, and lexical precision."
        ),
        "style_prompt_guide": (
            "Tone: Crisp academic exposition across history, biology, sociology, and engineering. "
            "Reading: High-clarity question stems testing synonym recognition, exact word-limit fill_blank, and mcq. "
            "Writing: Multi-series bar/pie/table comparisons and two-part or discussion Task 2 essays."
        ),
    },
    {
        "name": "Official Guide to IELTS",
        "slug": "official-guide-to-ielts",
        "module_scope": TestCategory.ModuleScope.ACADEMIC,
        "display_order": 6,
        "description": (
            "Core exam-style Academic Reading and Writing practice sets for steady band score progression."
        ),
        "style_prompt_guide": (
            "Tone: Official test-board register balancing accessible P1 passages with nuanced P3 academic arguments. "
            "Reading: Full 40-question distribution covering tfng, ynng, matching_headings, mcq, and fill_blank. "
            "Writing: Standard Academic Task 1 visuals and classic agree/disagree or advantages/disadvantages Task 2."
        ),
    },
    {
        "name": "Recent Actual Tests",
        "slug": "recent-actual-tests",
        "module_scope": TestCategory.ModuleScope.ACADEMIC,
        "display_order": 7,
        "description": (
            "Real exam-inspired Academic Reading passages and Writing topics recently reported by IELTS candidates."
        ),
        "style_prompt_guide": (
            "Tone: Authentic recent exam topics (archaeology, AI ethics, marine biology, behavioral economics). "
            "Reading: Challenging inference, writer's-claims ynng, and tight word-limit fill_blank questions. "
            "Writing: Process/map/mixed-chart Task 1 prompts and nuanced contemporary Task 2 prompts."
        ),
    },
]


class Command(BaseCommand):
    help = "Creates or updates the 7 Bandora IELTS test categories."

    def handle(self, *args, **options):
        for item in CATEGORIES:
            obj, created = TestCategory.objects.update_or_create(
                slug=item["slug"],
                defaults={
                    "name": item["name"],
                    "module_scope": item["module_scope"],
                    "display_order": item["display_order"],
                    "description": item["description"],
                    "style_prompt_guide": item["style_prompt_guide"],
                },
            )
            verb = "Created" if created else "Updated"
            self.stdout.write(f"{verb}: {obj.display_order}. {obj.name} ({obj.slug})")
        self.stdout.write(
            self.style.SUCCESS(f"Seeded {TestCategory.objects.count()} test categories successfully.")
        )
