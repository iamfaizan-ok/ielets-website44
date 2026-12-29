import type { Metadata } from "next";
import { LegalPageShell } from "@/components/LegalPageShell";

export const metadata: Metadata = {
  title: "Refund Policy | PRIME IELTS COLLEGE",
};

export default function RefundPage() {
  return (
    <LegalPageShell title="Refund Policy" updatedAt="December 2026 (Draft Template)">
      <p>
        This page outlines the tuition and digital access fee policy for PRIME IELTS COLLEGE.
        Online practice access for enrolled students is managed through academy administration.
      </p>
      <section>
        <h2 className="font-serif text-xl font-semibold text-ink">1. Academy Tuition &amp; Fees</h2>
        <p className="mt-1">
          Standard course fees, installment schedules, and refund eligibility windows are governed by
          your enrollment agreement:{" "}
          <span className="font-medium">[Refund Window &amp; Terms — Academy Review Required]</span>.
        </p>
      </section>
      <section>
        <h2 className="font-serif text-xl font-semibold text-ink">2. How to Request Support</h2>
        <p className="mt-1">
          For billing questions or fee statement corrections, contact academy administration at{" "}
          <span className="font-medium">[Billing Email / Phone — Academy Review Required]</span>.
        </p>
      </section>
    </LegalPageShell>
  );
}
