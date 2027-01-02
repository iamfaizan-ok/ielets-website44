"use client";

import { useRef, useState } from "react";
import { ChevronDown, ChevronUp, Star } from "lucide-react";
import { LEARNER_REVIEWS, type LearnerReview } from "@/data/learnerReviews";

function getVisibilityClass(index: number, expanded: boolean): string {
  if (expanded) return "flex";
  if (index < 6) return "flex";
  if (index < 9) return "hidden sm:flex";
  if (index < 12) return "hidden lg:flex";
  return "hidden";
}

function ReviewCard({
  review,
  visibilityClass,
}: {
  review: LearnerReview;
  visibilityClass: string;
}) {
  return (
    <article
      className={`${visibilityClass} min-w-0 flex-col justify-between rounded-2xl border border-border bg-surface p-3 sm:p-3.5 shadow-2xs transition-colors hover:border-forest/30`}
    >
      <div>
        <div className="flex items-center gap-2 min-w-0">
          <span
            aria-hidden="true"
            className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-[11px] font-bold ${review.badgeColor}`}
          >
            {review.initials}
          </span>
          <div className="min-w-0 leading-tight">
            <h3 className="truncate text-xs font-bold text-ink">{review.name}</h3>
            <p className="truncate text-[10.5px] text-muted">{review.track}</p>
          </div>
        </div>

        <p className="mt-2 text-[11.5px] sm:text-xs leading-snug text-muted">
          &ldquo;{review.quote}&rdquo;
        </p>
      </div>

      <div className="mt-2.5 flex items-center justify-between border-t border-border/60 pt-2">
        <span className="inline-flex items-center gap-1 rounded-full bg-crimson/10 px-2 py-0.5 text-[10px] font-bold text-crimson">
          <Star className="h-2.5 w-2.5 fill-crimson text-crimson" aria-hidden="true" />
          {review.score}
        </span>
        <span className="text-[10px] font-medium text-muted">Verified</span>
      </div>
    </article>
  );
}

export function LearnerReviewsSection() {
  const [expanded, setExpanded] = useState(false);
  const sectionRef = useRef<HTMLElement | null>(null);

  function handleToggle() {
    if (expanded) {
      setExpanded(false);
      sectionRef.current?.scrollIntoView({ behavior: "smooth", block: "nearest" });
    } else {
      setExpanded(true);
    }
  }

  return (
    <section ref={sectionRef} className="site-container py-5 sm:py-7 overflow-x-clip">
      <div>
        <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-crimson sm:text-xs">
          Learner Reviews
        </p>
        <h2 className="mt-1 font-serif text-2xl font-semibold tracking-tight text-ink sm:text-3xl">
          What learners say
        </h2>
      </div>

      <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4 sm:gap-4">
        {LEARNER_REVIEWS.map((review, idx) => (
          <ReviewCard
            key={review.id}
            review={review}
            visibilityClass={getVisibilityClass(idx, expanded)}
          />
        ))}
      </div>

      <div className="mt-4 flex justify-center">
        <button
          type="button"
          onClick={handleToggle}
          aria-expanded={expanded}
          className="inline-flex items-center gap-1.5 rounded-full border border-border bg-surface px-5 py-2 text-xs font-semibold text-ink shadow-2xs transition-colors hover:border-forest/40 hover:text-forest"
        >
          {expanded ? (
            <>
              <span>Show less</span>
              <ChevronUp className="h-3.5 w-3.5" aria-hidden="true" />
            </>
          ) : (
            <>
              <span>View more</span>
              <ChevronDown className="h-3.5 w-3.5" aria-hidden="true" />
            </>
          )}
        </button>
      </div>
    </section>
  );
}
