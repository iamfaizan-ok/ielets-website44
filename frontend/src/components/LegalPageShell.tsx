import type { ReactNode } from "react";
import { Navbar } from "@/components/Navbar";
import { Footer } from "@/components/CtaFooter";

export function LegalPageShell({
  title,
  updatedAt,
  children,
}: {
  title: string;
  updatedAt: string;
  children: ReactNode;
}) {
  return (
    <div className="flex min-h-screen flex-col">
      <Navbar />
      <main className="flex-1 site-container py-10 max-w-4xl">
        <div className="rounded-2xl border border-border bg-surface p-6 sm:p-10 shadow-xs">
          <p className="text-xs font-semibold uppercase tracking-wider text-forest">
            PRIME IELTS COLLEGE · Policy Template (Pending Legal Review)
          </p>
          <h1 className="mt-2 font-serif text-3xl font-semibold text-ink">{title}</h1>
          <p className="mt-1 text-xs text-muted">Last updated: {updatedAt}</p>
          <div className="mt-6 space-y-5 text-sm leading-relaxed text-ink/90 sm:text-base">
            {children}
          </div>
        </div>
      </main>
      <Footer />
    </div>
  );
}
