"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  PenLine,
  Shuffle,
  Sparkles,
} from "lucide-react";
import {
  fetchMyWritingSubmissions,
  fetchRandomReadingTest,
  fetchRandomWritingTest,
  fetchTestCategories,
  type TestCategoryDto,
  type WritingHistoryResponse,
} from "@/services/testBankService";

export function PracticeHub() {
  const router = useRouter();
  const [categories, setCategories] = useState<TestCategoryDto[]>([]);
  const [catsLoading, setCatsLoading] = useState(true);
  const [catsError, setCatsError] = useState("");
  const [selectedCategory, setSelectedCategory] = useState("cambridge-academic");
  const [randomLoading, setRandomLoading] = useState(false);
  const [readingLoading, setReadingLoading] = useState(false);
  const [randomError, setRandomError] = useState("");
  const [readingError, setReadingError] = useState("");
  const [summary, setSummary] = useState<WritingHistoryResponse | null>(null);

  useEffect(() => {
    let active = true;
    Promise.allSettled([fetchTestCategories(), fetchMyWritingSubmissions()])
      .then(([catsRes, subsRes]) => {
        if (!active) return;
        if (catsRes.status === "fulfilled") {
          setCategories(catsRes.value);
          if (catsRes.value.length > 0) {
            setSelectedCategory((prev) =>
              catsRes.value.some((c) => c.slug === prev)
                ? prev
                : catsRes.value[0].slug
            );
          }
        } else {
          setCatsError(
            catsRes.reason instanceof Error
              ? catsRes.reason.message
              : "Could not load test categories."
          );
        }
        if (subsRes.status === "fulfilled") {
          setSummary(subsRes.value);
        }
      })
      .finally(() => {
        if (active) setCatsLoading(false);
      });

    return () => {
      active = false;
    };
  }, []);

  async function handleRandomWriting(categorySlug = selectedCategory) {
    setRandomError("");
    setRandomLoading(true);
    try {
      const chosen = await fetchRandomWritingTest(categorySlug);
      router.push(`/practice/writing/${encodeURIComponent(chosen.slug)}`);
    } catch (err) {
      setRandomError(
        err instanceof Error ? err.message : "No random writing test available."
      );
    } finally {
      setRandomLoading(false);
    }
  }

  async function handleRandomReading(categorySlug = selectedCategory) {
    setReadingError("");
    setReadingLoading(true);
    try {
      const chosen = await fetchRandomReadingTest(categorySlug);
      router.push(`/practice/reading/${encodeURIComponent(chosen.slug)}`);
    } catch (err) {
      setReadingError(
        err instanceof Error
          ? err.message
          : "No Reading tests published in this category yet."
      );
    } finally {
      setReadingLoading(false);
    }
  }

  return (
    <section className="site-container pt-6 pb-12 sm:px-6 lg:px-10 xl:px-12 sm:pt-8">
      <div className="mb-5">
        <Link
          href="/dashboard"
          className="inline-flex items-center gap-1.5 rounded-full border border-border bg-surface px-3.5 py-1.5 text-xs font-semibold text-ink transition-colors hover:border-forest/40 hover:bg-cream-dark hover:text-forest"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Back to Dashboard
        </Link>
      </div>

      {/* Quick-Start Hero */}
      <div className="rounded-3xl border border-border bg-surface p-6 sm:p-8">
        <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-3 py-1 text-[11px] font-bold uppercase tracking-wider text-forest">
          <Sparkles className="h-3.5 w-3.5" />
          Quick-Start Practice
        </span>
        <h1 className="mt-3 font-serif text-2xl font-bold text-ink sm:text-3xl">
          Jump Straight Into Exam Practice
        </h1>
        <p className="mt-1.5 max-w-2xl text-sm text-muted">
          Launch an unseen random test with automatic 25-test cooldown rotation,
          or open the dedicated Writing and Reading libraries to browse by book.
        </p>

        {/* Progress Snapshot */}
        {summary && (
          <div className="mt-5 grid gap-3 sm:grid-cols-3">
            <div className="rounded-2xl border border-border bg-cream/50 px-4 py-3">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-muted">
                Completed Writing Tests
              </p>
              <p className="mt-1 font-serif text-2xl font-bold text-ink">
                {summary.total_completed}
              </p>
            </div>
            <div className="rounded-2xl border border-border bg-cream/50 px-4 py-3">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-muted">
                Average AI Band
              </p>
              <p className="mt-1 font-serif text-2xl font-bold text-forest">
                {summary.average_overall_band !== null
                  ? summary.average_overall_band.toFixed(1)
                  : "—"}
              </p>
            </div>
            <div className="rounded-2xl border border-border bg-cream/50 px-4 py-3">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-muted">
                Active Cooldown Window
              </p>
              <p className="mt-1 font-serif text-2xl font-bold text-ink">
                {summary.cooldown_test_ids.length} / 25
              </p>
            </div>
          </div>
        )}

        {/* Two Primary Quick-Start Cards */}
        <div className="mt-6 grid gap-5 lg:grid-cols-2">
          {/* Random Writing Launcher */}
          <div className="flex flex-col justify-between rounded-2xl border border-border bg-cream/40 p-5">
            <div>
              <div className="flex items-center gap-2 text-forest">
                <PenLine className="h-5 w-5" />
                <h2 className="font-serif text-xl font-bold text-ink">
                  Random Writing Practice
                </h2>
              </div>
              <p className="mt-1.5 text-xs leading-relaxed text-muted">
                Picks an unattempted Task 1 + Task 2 test from your selected
                book series and scores it with Gemini IELTS AI feedback.
              </p>

              <div className="mt-4">
                <label
                  htmlFor="quick-writing-category"
                  className="block text-xs font-semibold text-ink"
                >
                  Select Book / Series
                </label>
                <select
                  id="quick-writing-category"
                  value={selectedCategory}
                  disabled={catsLoading || categories.length === 0}
                  onChange={(e) => setSelectedCategory(e.target.value)}
                  className="mt-1.5 w-full rounded-xl border border-border bg-surface px-3 py-2.5 text-xs font-medium text-ink focus:border-forest focus:outline-none"
                >
                  {categories.map((cat) => (
                    <option key={cat.id} value={cat.slug}>
                      {cat.name} ({cat.writing_count} tests)
                    </option>
                  ))}
                </select>
              </div>

              {(catsError || randomError) && (
                <p className="mt-3 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-800">
                  {randomError || catsError}
                </p>
              )}
            </div>

            <div className="mt-5 flex flex-wrap items-center gap-3">
              <button
                type="button"
                disabled={randomLoading || catsLoading || categories.length === 0}
                onClick={() => void handleRandomWriting()}
                className="inline-flex items-center gap-1.5 rounded-xl bg-forest px-4 py-2.5 text-xs font-bold text-white transition-colors hover:bg-forest-dark disabled:opacity-60"
              >
                <Shuffle className="h-3.5 w-3.5" />
                {randomLoading ? "Picking Test..." : "Start Random Writing Test"}
              </button>
              <Link
                href="/writing"
                className="inline-flex items-center gap-1.5 rounded-xl border border-border bg-surface px-4 py-2.5 text-xs font-semibold text-ink transition-colors hover:border-forest/40 hover:text-forest"
              >
                Browse Writing Library
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </div>
          </div>

          {/* Reading Quick-Start */}
          <div className="flex flex-col justify-between rounded-2xl border border-border bg-cream/40 p-5">
            <div>
              <div className="flex items-center gap-2 text-forest">
                <BookOpen className="h-5 w-5" />
                <h2 className="font-serif text-xl font-bold text-ink">
                  Reading Practice
                </h2>
              </div>
              <p className="mt-1.5 text-xs leading-relaxed text-muted">
                Jump directly into a timed IELTS Academic or General Training
                reading passage, or open the full Reading test library.
              </p>
              <p className="mt-4 text-xs font-medium text-ink">
                {categories.reduce((acc, c) => acc + c.reading_count, 0)} published
                reading tests in bank
              </p>
              {readingError && (
                <p className="mt-3 rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-950">
                  {readingError}
                </p>
              )}
            </div>

            <div className="mt-5 flex flex-wrap items-center gap-3">
              <button
                type="button"
                disabled={
                  readingLoading ||
                  categories.reduce((acc, c) => acc + c.reading_count, 0) === 0
                }
                onClick={() => void handleRandomReading()}
                className="inline-flex items-center gap-1.5 rounded-xl bg-amber px-4 py-2.5 text-xs font-bold text-white transition-colors hover:bg-amber-hover disabled:opacity-60"
              >
                <Shuffle className="h-3.5 w-3.5" />
                {readingLoading ? "Picking Test..." : "Start Random Reading Test"}
              </button>
              <Link
                href="/reading"
                className="inline-flex items-center gap-1.5 rounded-xl border border-border bg-surface px-4 py-2.5 text-xs font-semibold text-ink transition-colors hover:border-forest/40 hover:text-forest"
              >
                Browse Reading Library
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </div>
          </div>
        </div>
      </div>

      {/* Category Quick-Launch Strip */}
      {categories.length > 0 && (
        <div className="mt-6 rounded-3xl border border-border bg-surface p-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="font-serif text-xl font-bold text-ink">
                Writing Books &amp; Series
              </h2>
              <p className="mt-0.5 text-xs text-muted">
                Pick a series to launch a random unseen test or view all tests in
                the Writing library.
              </p>
            </div>
            <Link
              href="/writing"
              className="inline-flex items-center gap-1 text-xs font-bold text-forest hover:underline"
            >
              Open Full Writing Library
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>

          <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {categories.map((cat) => (
              <div
                key={cat.id}
                className="flex items-center justify-between gap-3 rounded-2xl border border-border bg-cream/40 px-4 py-3"
              >
                <div>
                  <p className="text-sm font-bold text-ink">{cat.name}</p>
                  <p className="text-[11px] text-muted">
                    {cat.writing_count} writing tests ·{" "}
                    {cat.module_scope === "general"
                      ? "General Training"
                      : "Academic"}
                  </p>
                </div>
                <button
                  type="button"
                  disabled={randomLoading || cat.writing_count === 0}
                  onClick={() => void handleRandomWriting(cat.slug)}
                  className="shrink-0 rounded-xl bg-forest px-3 py-1.5 text-xs font-bold text-white transition-colors hover:bg-forest-dark disabled:opacity-50"
                >
                  Random
                </button>
              </div>
            ))}
          </div>
        </div>
      )}
    </section>
  );
}
