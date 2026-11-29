"""Bulk-import WritingTest JSON files from Backend/writing_data/ or seed 21 demo tests."""

import json
from pathlib import Path

from django.conf import settings
from django.core.management.base import BaseCommand, CommandError
from django.db import transaction
from django.db.models import Max

from tests_bank.models import TestCategory, WritingTest

VALID_TASK1_TYPES = {choice[0] for choice in WritingTest.Task1Type.choices}

DEMO_TEMPLATES = {
    "cambridge-academic": [
        (
            "line_chart",
            "The line graph below shows the percentage of households using solar energy in four countries between 2010 and 2022. Summarise the information by selecting and reporting the main features, and make comparisons where relevant.",
            {"unit": "% of households", "labels": ["2010", "2014", "2018", "2022"], "series": [{"name": "Australia", "values": [10, 21, 31, 42]}, {"name": "Germany", "values": [8, 16, 25, 34]}, {"name": "Japan", "values": [5, 11, 18, 26]}]},
            "The line graph compares solar energy adoption across three countries from 2010 to 2022. Overall, household solar usage grew steadily in every nation, with Australia leading throughout.\n\nIn 2010, Australia stood at 10%, ahead of Germany (8%) and Japan (5%). By 2018, Australia reached 31% while Germany rose to 25%. At the end of the period in 2022, Australia peaked at 42%, followed by Germany at 34% and Japan at 26%.",
            "Some people believe governments should invest heavily in public libraries even though most books are available online. To what extent do you agree or disagree?",
            "Although digital books are widely available, I strongly agree that public libraries deserve sustained government investment. Libraries provide equitable internet access, quiet study spaces, and community literacy programs that online platforms alone cannot replace.",
        ),
        (
            "bar_chart",
            "The bar chart compares average weekly hours spent on three leisure activities by adults in two age groups in 2024. Summarise the main features and make comparisons.",
            {"unit": "Hours / week", "labels": ["Reading", "Exercise", "Streaming"], "series": [{"name": "Age 18-34", "values": [3.5, 5.0, 14.0]}, {"name": "Age 35-64", "values": [6.5, 4.0, 9.5]}]},
            "The bar chart illustrates weekly leisure time across three activities for younger and older adults in 2024. Overall, streaming dominated both groups, though older adults spent notably more time reading.\n\nAdults aged 18–34 averaged 14 hours of streaming per week compared with 9.5 hours for ages 35–64. Conversely, the 35–64 group read for 6.5 hours weekly, nearly double the 3.5 hours recorded by younger adults.",
            "Some think university education should focus purely on career skills, while others believe students should study subjects for personal interest. Discuss both views and give your opinion.",
            "Universities face ongoing debate over vocational versus curiosity-driven study. While career-focused curricula improve immediate employability, foundational humanities and sciences build critical thinking. Combining both approaches best prepares graduates.",
        ),
        (
            "process",
            "The diagram illustrates how recycled glass bottles are collected, cleaned, melted, and reshaped into new containers. Summarise the main stages clearly.",
            {"steps": ["Collection at recycling banks", "Sorting by colour", "Crushing into cullet", "Melting at 1500°C", "Moulding new bottles"]},
            "The process diagram outlines the five-stage closed-loop recycling of glass bottles. Overall, used glass is sorted, crushed, and melted into new packaging without loss of material quality.\n\nFirst, bottles are gathered from collection points and separated by colour. Next, the glass is crushed into cullet and washed before entering a 1500°C furnace, where molten glass is moulded into new containers.",
            "In many cities, packaging waste is growing rapidly. What are the main causes of this trend, and what measures can reduce it?",
            "Rising e-commerce deliveries and single-use convenience foods drive urban packaging waste. Mandating recyclable materials, introducing deposit-return schemes, and incentivising refillable packaging can substantially cut landfill volume.",
        ),
    ],
    "cambridge-general": [
        (
            "formal_letter",
            "You recently attended a company training course but experienced several issues. Write a letter to your HR manager explaining which course you attended, what problems occurred, and how to improve future sessions.",
            None,
            "Dear Ms. Carter,\n\nI am writing to provide feedback on the two-day Project Management Workshop held on 14–15 May.\n\nAlthough the instructor was knowledgeable, the seminar room was overcrowded and workbooks arrived on the second afternoon. For future courses, I suggest capping attendance at fifteen and distributing digital handouts beforehand.\n\nYours sincerely,\nBandora Learner",
            "Many employees now work from home part of the week. Do the advantages of remote work outweigh the disadvantages?",
            "Hybrid and remote work reduce commuting time and improve focus for many professionals. Although spontaneous mentoring can suffer, structured team check-ins make remote work a net positive.",
        ),
        (
            "informal_letter",
            "A friend from abroad is visiting your city for the first time next month. Write a letter inviting them to stay at your home, recommending two places to visit, and advising what clothes to pack.",
            None,
            "Hi Sam,\n\nI'm thrilled you're finally visiting next month! Please stay at my apartment—the guest room is all ready for you.\n\nWe should visit the Old Botanical Gardens and the Riverside Night Market. Evenings can get breezy, so pack a light jacket along with comfortable walking shoes.\n\nBest,\nFaizan",
            "Some people prefer living in a small town, while others choose large cities. Discuss both options and state which you prefer.",
            "Small towns offer lower living costs and closer community ties, whereas major cities provide diverse careers and cultural amenities. Ultimately, city life suits early-career growth best when balanced with green spaces.",
        ),
        (
            "formal_letter",
            "You left a personal item on a train yesterday. Write a letter to the railway lost-property office describing the item, stating where and when you travelled, and asking how to retrieve it.",
            None,
            "Dear Lost Property Manager,\n\nI am writing to report a navy-blue leather laptop bag left on the 08:15 express train from Central Station to Westgate on 27 November.\n\nThe bag was in Coach C near seat 24 and contains a silver notebook. Please let me know if it has been handed in and how I may collect it with photo ID.\n\nYours faithfully,\nBandora Learner",
            "Public transport should be free for all residents. To what extent do you agree or disagree?",
            "Making public transit free could reduce traffic congestion and help lower-income commuters, though tax funding must be sustainable. Subsidised passes for students and low-income workers offer a practical middle ground.",
        ),
    ],
}

DEFAULT_RUBRIC = {
    "task_achievement": "Address all prompt parts with a clear overview (Task 1) and well-developed position (Task 2).",
    "coherence_cohesion": "Use logical paragraphing and varied cohesive devices without mechanical repetition.",
    "lexical_resource": "Use precise topic vocabulary and natural collocations.",
    "grammatical_range": "Mix simple and complex sentences accurately.",
}


def _build_demo_items(cat: TestCategory) -> list[dict]:
    if cat.slug in DEMO_TEMPLATES:
        templates = DEMO_TEMPLATES[cat.slug]
    else:
        templates = DEMO_TEMPLATES["cambridge-academic"]
    items = []
    for idx, (t1_type, t1_prompt, chart_data, t1_sample, t2_prompt, t2_sample) in enumerate(templates, start=1):
        items.append(
            {
                "title": f"{cat.name} Writing Test {idx}",
                "duration_minutes": 60,
                "task1_type": t1_type,
                "task1_prompt": t1_prompt,
                "task1_chart_data": chart_data,
                "task1_sample_answer": t1_sample,
                "task2_prompt": t2_prompt,
                "task2_sample_answer": t2_sample,
                "band_rubric_notes": DEFAULT_RUBRIC,
            }
        )
    return items


class Command(BaseCommand):
    help = "Imports WritingTest JSON files from Backend/writing_data/ or seeds 21 demo tests."

    def add_arguments(self, parser):
        parser.add_argument(
            "--folder",
            default=str(Path(settings.BASE_DIR) / "writing_data"),
            help="Folder containing <category-slug>.json or <category-slug>/*.json files.",
        )
        parser.add_argument(
            "--category",
            default="",
            help="Optional single category slug to import.",
        )
        parser.add_argument(
            "--seed-demo",
            action="store_true",
            help="Seed 3 demo WritingTest records per category (21 total) for immediate preview.",
        )

    def handle(self, *args, **options):
        cats_qs = TestCategory.objects.order_by("display_order", "name")
        if options["category"]:
            cats_qs = cats_qs.filter(slug=options["category"].strip())
        categories = list(cats_qs)
        if not categories:
            raise CommandError("No matching TestCategory found. Run `python manage.py seed_categories` first.")

        if options["seed_demo"]:
            created_total = 0
            with transaction.atomic():
                for cat in categories:
                    for num, item in enumerate(_build_demo_items(cat), start=1):
                        slug = f"{cat.slug}-writing-{num}"
                        _, created = WritingTest.objects.update_or_create(
                            category=cat,
                            test_number=num,
                            defaults={
                                "title": item["title"],
                                "slug": slug,
                                "duration_minutes": item["duration_minutes"],
                                "is_published": True,
                                "task1_type": item["task1_type"],
                                "task1_prompt": item["task1_prompt"],
                                "task1_chart_data": item["task1_chart_data"],
                                "task1_sample_answer": item["task1_sample_answer"],
                                "task2_prompt": item["task2_prompt"],
                                "task2_sample_answer": item["task2_sample_answer"],
                                "band_rubric_notes": item["band_rubric_notes"],
                            },
                        )
                        if created:
                            created_total += 1
            self.stdout.write(
                self.style.SUCCESS(
                    f"Demo seed complete: {created_total} new, {WritingTest.objects.count()} total WritingTests."
                )
            )
            return

        folder = Path(options["folder"])
        if not folder.exists():
            raise CommandError(f"Folder does not exist: {folder}")

        imported = 0
        skipped = 0
        for cat in categories:
            json_files: list[Path] = []
            single_file = folder / f"{cat.slug}.json"
            if single_file.is_file():
                json_files.append(single_file)
            cat_dir = folder / cat.slug
            if cat_dir.is_dir():
                json_files.extend(sorted(p for p in cat_dir.glob("*.json") if p.name != "SAMPLE_FORMAT.json"))

            if not json_files:
                continue

            next_num = (
                WritingTest.objects.filter(category=cat).aggregate(m=Max("test_number"))["m"] or 0
            ) + 1

            with transaction.atomic():
                for jf in json_files:
                    try:
                        payload = json.loads(jf.read_text(encoding="utf-8"))
                    except Exception as exc:
                        self.stderr.write(f"Skipping unreadable JSON {jf.name}: {exc}")
                        continue
                    rows = payload if isinstance(payload, list) else [payload]
                    for raw in rows:
                        if not isinstance(raw, dict):
                            skipped += 1
                            continue
                        t1_type = str(raw.get("task1_type", "")).strip()
                        t1_prompt = str(raw.get("task1_prompt", "")).strip()
                        t2_prompt = str(raw.get("task2_prompt", "")).strip()
                        if t1_type not in VALID_TASK1_TYPES or not t1_prompt or not t2_prompt:
                            skipped += 1
                            continue

                        title = str(raw.get("title") or f"{cat.name} Writing Test {next_num}").strip()[:255]
                        if WritingTest.objects.filter(category=cat, title=title).exists():
                            continue
                        slug = f"{cat.slug}-writing-{next_num}"
                        while WritingTest.objects.filter(slug=slug).exists():
                            next_num += 1
                            slug = f"{cat.slug}-writing-{next_num}"

                        WritingTest.objects.create(
                            category=cat,
                            test_number=next_num,
                            title=title,
                            slug=slug,
                            duration_minutes=int(raw.get("duration_minutes") or 60),
                            is_published=True,
                            task1_type=t1_type,
                            task1_prompt=t1_prompt,
                            task1_chart_data=raw.get("task1_chart_data"),
                            task1_sample_answer=str(raw.get("task1_sample_answer") or ""),
                            task2_prompt=t2_prompt,
                            task2_sample_answer=str(raw.get("task2_sample_answer") or ""),
                            band_rubric_notes=raw.get("band_rubric_notes") or {},
                        )
                        next_num += 1
                        imported += 1

        self.stdout.write(
            self.style.SUCCESS(f"Imported {imported} WritingTest(s), skipped {skipped} malformed item(s).")
        )

