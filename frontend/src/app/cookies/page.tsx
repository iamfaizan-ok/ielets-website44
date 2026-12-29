import type { Metadata } from "next";
import { LegalPageShell } from "@/components/LegalPageShell";

export const metadata: Metadata = {
  title: "Cookie Policy | PRIME IELTS COLLEGE",
};

export default function CookiesPage() {
  return (
    <LegalPageShell title="Cookie & Storage Policy" updatedAt="December 2026 (Draft Template)">
      <p>
        PRIME IELTS COLLEGE uses minimal browser storage strictly needed to keep you signed in,
        save in-progress test drafts, and remember your consent preference.
      </p>
      <section>
        <h2 className="font-serif text-xl font-semibold text-ink">1. Essential Storage</h2>
        <p className="mt-1">
          We store authentication tokens, session state, and local Reading/Writing test drafts so
          your work is not lost on refresh. We do not run third-party advertising trackers.
        </p>
      </section>
      <section>
        <h2 className="font-serif text-xl font-semibold text-ink">2. Managing Preferences</h2>
        <p className="mt-1">
          You can choose &ldquo;Essential Only&rdquo; or &ldquo;Accept All&rdquo; in the consent
          banner, or clear site data in your browser settings at any time.
        </p>
      </section>
    </LegalPageShell>
  );
}
