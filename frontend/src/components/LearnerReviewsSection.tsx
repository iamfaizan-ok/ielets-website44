"use client";

import { useState } from "react";
import { LayoutGrid, Star } from "lucide-react";
import { LEARNER_REVIEWS, type LearnerReview } from "@/data/learnerReviews";

const DEFAULT_VISIBLE_COUNT = 12; // 2 clean rows of 6 cards on desktop

function ReviewCard({ review }: { review: LearnerReview }) {
  return (
    <article className="flex flex-col justify-between rounded-2xl border border-border bg-surface p-3 shadow-2xs transition-colors hover:border-forest/30">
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

        <p className="mt-2 line-clamp-3 text-[11.5px] leading-snug text-muted">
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
  const [showAll, setShowAll] = useState(false);
  const visibleReviews = showAll
    ? LEARNER_REVIEWS
    : LEARNER_REVIEWS.slice(0, DEFAULT_VISIBLE_COUNT);

  return (
    <section className="site-container py-5 sm:py-7 overflow-x-clip">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-crimson sm:text-xs">
            Learner Reviews
          </p>
          <h2 className="mt-1 font-serif text-2xl font-semibold tracking-tight text-ink sm:text-3xl">
            What learners say
          </h2>
        </div>

        <button
          type="button"
          onClick={() => setShowAll((prev) => !prev)}
          className="inline-flex items-center gap-1.5 rounded-full border border-border bg-surface px-3.5 py-1.5 text-xs font-semibold text-ink transition-colors hover:border-forest/40 hover:text-forest"
        >
          <LayoutGrid className="h-3.5 w-3.5" aria-hidden="true" />
          {showAll ? "Show less" : `View all ${LEARNER_REVIEWS.length}`}
        </button>
      </div>

      <div className="mt-4 grid grid-cols-1 gap-2.5 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-6">
        {visibleReviews.map((review) => (
          <ReviewCard key={review.id} review={review} />
        ))}
      </div>
    </section>
  );
}
