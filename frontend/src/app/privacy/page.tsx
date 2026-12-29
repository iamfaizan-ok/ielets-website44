import type { Metadata } from "next";
import { LegalPageShell } from "@/components/LegalPageShell";

export const metadata: Metadata = {
  title: "Privacy Policy | PRIME IELTS COLLEGE",
};

export default function PrivacyPage() {
  return (
    <LegalPageShell title="Privacy Policy" updatedAt="December 2026 (Draft Template)">
      <p>
        PRIME IELTS COLLEGE (&ldquo;we&rdquo;, &ldquo;our&rdquo;) respects your privacy. This
        policy explains what information we collect when you use our IELTS preparation portal and
        how you can manage or delete your data.
      </p>
      <section>
        <h2 className="font-serif text-xl font-semibold text-ink">1. Information We Collect</h2>
        <p className="mt-1">
          We collect only the minimum information required to provide the service: your name, email
          address, assigned 4-digit Student ID, enrollment/attendance records managed by academy
          staff, and your Reading, Writing, Listening, and Speaking practice submissions.
        </p>
      </section>
      <section>
        <h2 className="font-serif text-xl font-semibold text-ink">2. Age &amp; Guardian Consent</h2>
        <p className="mt-1">
          Students under the age of 18 (or the applicable age of digital consent in your
          jurisdiction) must obtain parent or legal guardian consent before creating an account or
          submitting personal information.
        </p>
      </section>
      <section>
        <h2 className="font-serif text-xl font-semibold text-ink">3. Email &amp; Opt-Out</h2>
        <p className="mt-1">
          We send essential transactional emails (email verification OTPs, 4-digit Account ID, and
          account approval/password reset notices). If optional promotional emails are ever enabled,
          an unsubscribe option will be provided.
        </p>
      </section>
      <section>
        <h2 className="font-serif text-xl font-semibold text-ink">4. Data Deletion Requests</h2>
        <p className="mt-1">
          You may request access, correction, or deletion of your account and practice history at
          any time by contacting academy administration at{" "}
          <span className="font-medium">[Contact Email — Academy Review Required]</span>.
        </p>
      </section>
    </LegalPageShell>
  );
}
