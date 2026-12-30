from django.core.management.base import BaseCommand, CommandError
from django.db import transaction
from django.db.models import Count, Q

from admin_bac.all_students.models import AdminStudent


class Command(BaseCommand):
    help = "Audit legacy/current AdminStudent shifts and optionally backfill explicit IDs."

    def add_arguments(self, parser):
        parser.add_argument(
            "--dry-run",
            action="store_true",
            help="Report shift distribution and planned changes without modifying the database.",
        )
        parser.add_argument(
            "--set-shift",
            choices=[AdminStudent.Shift.MORNING, AdminStudent.Shift.EVENING],
            help="Explicit target shift (Morning or Evening). Must be paired with --ids.",
        )
        parser.add_argument(
            "--ids",
            help="Comma-separated student_id or numeric pk values to update when --set-shift is provided.",
        )

    def handle(self, *args, **options):
        set_shift = options.get("set_shift")
        raw_ids = (options.get("ids") or "").strip()
        dry_run = bool(options.get("dry_run")) or not set_shift

        if set_shift and not raw_ids:
            raise CommandError("--ids is required whenever --set-shift is specified (refusing blind bulk update).")
        if raw_ids and not set_shift:
            raise CommandError("--set-shift Morning|Evening is required when --ids is specified.")

        summary = (
            AdminStudent.objects.values("shift")
            .annotate(total=Count("id"))
            .order_by("shift")
        )
        self.stdout.write("Current AdminStudent shift distribution:")
        for row in summary:
            self.stdout.write(f"  - {row['shift'] or '(blank)'}: {row['total']}")

        if not set_shift:
            self.stdout.write(self.style.SUCCESS("Dry-run audit complete. No database rows modified."))
            return

        tokens = [t.strip().lstrip("#") for t in raw_ids.split(",") if t.strip()]
        if not tokens:
            raise CommandError("No valid IDs parsed from --ids.")

        pk_tokens = [int(t) for t in tokens if t.isdigit()]
        targets = AdminStudent.objects.filter(
            Q(student_id__in=tokens) | Q(archived_student_id__in=tokens) | Q(pk__in=pk_tokens)
        ).order_by("id")

        matched = list(targets)
        if not matched:
            self.stdout.write(self.style.WARNING("No matching AdminStudent records found for --ids."))
            return

        for s in matched:
            self.stdout.write(
                f"  [match] pk={s.pk} student_id={s.display_student_id or '-'} "
                f"name={s.name} current_shift={s.shift} -> target_shift={set_shift}"
            )

        if dry_run:
            self.stdout.write(self.style.WARNING(f"Dry-run only: {len(matched)} row(s) would be updated."))
            return

        with transaction.atomic():
            updated_count = targets.exclude(shift=set_shift).update(shift=set_shift)

        self.stdout.write(
            self.style.SUCCESS(f"Updated {updated_count} AdminStudent record(s) to shift={set_shift}.")
        )
