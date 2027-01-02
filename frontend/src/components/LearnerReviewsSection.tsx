"use client";

import { useState } from "react";
import { LayoutGrid, Star } from "lucide-react";
import { LEARNER_REVIEWS, type LearnerReview } from "@/data/learnerReviews";

const ROW_ONE = LEARNER_REVIEWS.slice(0, 10);
const ROW_TWO = LEARNER_REVIEWS.slice(10, 20);

function ReviewCard({ review }: { review: LearnerReview }) {
  return (
    <article className="flex w-[290px] sm:w-[320px] shrink-0 flex-col justify-between rounded-2xl border border-border bg-surface p-3.5 shadow-2xs">
      <div className="flex items-center justify-between gap-2">
        <div className="flex min-w-0 items-center gap-2.5">
          <span
            aria-hidden="true"
            className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-xs font-bold ${review.badgeColor}`}
          >
            {review.initials}
          </span>
          <div className="min-w-0 leading-tight">
            <h3 className="truncate text-xs font-bold text-ink">{review.name}</h3>
            <p className="truncate text-[11px] text-muted">{review.track}</p>
          </div>
        </div>
        <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-crimson/10 px-2 py-0.5 text-[10.5px] font-bold text-crimson">
          <Star className="h-3 w-3 fill-crimson text-crimson" aria-hidden="true" />
          {review.score}
        </span>
      </div>

      <p className="mt-2.5 line-clamp-2 text-xs leading-relaxed text-muted">
        &ldquo;{review.quote}&rdquo;
      </p>
    </article>
  );
}

export function LearnerReviewsSection() {
  const [showAll, setShowAll] = useState(false);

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
          {showAll ? "Show marquee" : "View all 20"}
        </button>
      </div>

      {showAll ? (
        <div className="mt-4 grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
          {LEARNER_REVIEWS.map((review) => (
            <article
              key={review.id}
              className="flex flex-col justify-between rounded-2xl border border-border bg-surface p-3.5 shadow-2xs"
            >
              <div className="flex items-center justify-between gap-2">
                <div className="flex min-w-0 items-center gap-2.5">
                  <span
                    aria-hidden="true"
                    className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-xs font-bold ${review.badgeColor}`}
                  >
                    {review.initials}
                  </span>
                  <div className="min-w-0 leading-tight">
                    <h3 className="truncate text-xs font-bold text-ink">
                      {review.name}
                    </h3>
                    <p className="truncate text-[11px] text-muted">{review.track}</p>
                  </div>
                </div>
                <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-crimson/10 px-2 py-0.5 text-[10.5px] font-bold text-crimson">
                  <Star
                    className="h-3 w-3 fill-crimson text-crimson"
                    aria-hidden="true"
                  />
                  {review.score}
                </span>
              </div>
              <p className="mt-2.5 text-xs leading-relaxed text-muted">
                &ldquo;{review.quote}&rdquo;
              </p>
            </article>
          ))}
        </div>
      ) : (
        <div className="mt-4 space-y-2.5">
          {/* Row 1 */}
          <div className="group relative overflow-hidden [mask-image:linear-gradient(to_right,transparent,black_4%,black_96%,transparent)]">
            <div className="ecosystem-marquee-track flex w-max items-stretch gap-2.5 py-0.5">
              {[0, 1].map((dup) => (
                <div
                  key={dup}
                  aria-hidden={dup === 1}
                  className="flex shrink-0 items-stretch gap-2.5 pr-2.5"
                >
                  {ROW_ONE.map((review) => (
                    <ReviewCard key={`r1-${dup}-${review.id}`} review={review} />
                  ))}
                </div>
              ))}
            </div>
          </div>

          {/* Row 2 (reverse direction) */}
          <div className="group relative overflow-hidden [mask-image:linear-gradient(to_right,transparent,black_4%,black_96%,transparent)]">
            <div className="learner-marquee-reverse flex w-max items-stretch gap-2.5 py-0.5">
              {[0, 1].map((dup) => (
                <div
                  key={dup}
                  aria-hidden={dup === 1}
                  className="flex shrink-0 items-stretch gap-2.5 pr-2.5"
                >
                  {ROW_TWO.map((review) => (
                    <ReviewCard key={`r2-${dup}-${review.id}`} review={review} />
                  ))}
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
