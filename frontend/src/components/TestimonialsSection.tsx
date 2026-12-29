import { MessageSquareQuote } from "lucide-react";

export function TestimonialsSection() {
  return (
    <section className="site-container py-12 sm:px-6 lg:px-10 xl:px-12">
      <div className="rounded-2xl border border-border bg-surface p-6 sm:p-8 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="font-serif text-2xl font-semibold tracking-tight text-ink sm:text-3xl">
            Student Outcomes
          </h2>
          <p className="mt-1.5 text-sm text-muted sm:text-base">
            Verified student reviews and official score stories will appear here once published by
            academy administration.
          </p>
        </div>
        <div className="inline-flex items-center gap-2 rounded-full border border-border bg-cream px-4 py-2 text-xs font-semibold text-muted shrink-0">
          <MessageSquareQuote className="h-4 w-4 text-forest" />
          <span>Verified Reviews Pending</span>
        </div>
      </div>
    </section>
  );
}
