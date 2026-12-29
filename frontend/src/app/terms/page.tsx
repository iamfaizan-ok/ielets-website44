import type { Metadata } from "next";
import { LegalPageShell } from "@/components/LegalPageShell";

export const metadata: Metadata = {
  title: "Terms of Service | PRIME IELTS COLLEGE",
};

export default function TermsPage() {
  return (
    <LegalPageShell title="Terms of Service" updatedAt="December 2026 (Draft Template)">
      <p>
        By accessing PRIME IELTS COLLEGE, you agree to use the practice materials, mock tests, and
        student portal solely for lawful personal IELTS preparation.
      </p>
      <section>
        <h2 className="font-serif text-xl font-semibold text-ink">1. Educational Estimates Only</h2>
        <p className="mt-1">
          All automated scores, band estimates, and AI writing/reading feedback are practice tools
          for study guidance only. They do not represent official IELTS examination results and do
          not guarantee a specific official band score.
        </p>
      </section>
      <section>
        <h2 className="font-serif text-xl font-semibold text-ink">2. Accounts &amp; Integrity</h2>
        <p className="mt-1">
          You are responsible for keeping your 4-digit Student ID and password confidential.
          Automated scraping, credential sharing, or attempting to bypass test timers or rate limits
          may result in account suspension.
        </p>
      </section>
      <section>
        <h2 className="font-serif text-xl font-semibold text-ink">3. Academy Details</h2>
        <p className="mt-1">
          Legal entity, registration number, and jurisdiction:{" "}
          <span className="font-medium">[Legal Entity &amp; Address — Academy Review Required]</span>.
        </p>
      </section>
    </LegalPageShell>
  );
}
