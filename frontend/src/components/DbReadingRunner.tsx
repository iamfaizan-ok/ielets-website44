"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useAuth } from "@/context/AuthContext";
import {
  ArrowLeft,
  CheckCircle2,
  Loader2,
  Maximize2,
  Minimize2,
  MoveHorizontal,
  ShieldAlert,
} from "lucide-react";
import { useGlobalLoading } from "./BrandLoadingOverlay";
import { useExamGuard } from "@/lib/useExamGuard";
import {
  fetchReadingTestDetail,
  requestReadingAIReview,
  submitReadingTest,
  type ReadingQuestion,
  type ReadingSubmitResponse,
  type ReadingTestDetail,
} from "@/services/testBankService";
import {
  getReadingOptionVariant,
  ReadingProgressSection,
} from "./ReadingProgressSection";
import { markTodayPracticed } from "./WritingTracker";

const OPTION_VARIANT_STYLES = {
  correct_selected: "border-amber-400 bg-amber-400 text-ink",
  wrong_correct_answer: "border-amber-400 bg-amber-400 text-ink",
  wrong_user_choice: "border-rose-400 bg-rose-100 text-rose-800 line-through",
  selected: "border-forest bg-forest text-white",
  neutral: "border-border bg-surface text-ink hover:border-forest/40",
};

export function DbReadingRunner({ slug }: { slug: string }) {
  const { user } = useAuth();
  const draftKey = `bandora_reading_draft_${user?.id ?? "anon"}_${slug}`;
  const [test, setTest] = useState<ReadingTestDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");

  const [activePassageIdx, setActivePassageIdx] = useState(0);
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [splitPct, setSplitPct] = useState(50);
  const [isDraggingSplit, setIsDraggingSplit] = useState(false);
  const splitContainerRef = useRef<HTMLDivElement | null>(null);
  const secondsLeftRef = useRef(60 * 60);

  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState("");
  const [result, setResult] = useState<ReadingSubmitResponse | null>(null);
  const [aiLoading, setAiLoading] = useState(false);
  const [aiError, setAiError] = useState("");
  useGlobalLoading("reading-runner", loading || submitting || aiLoading);
  const examGuard = useExamGuard({
    testSlug: slug,
    module: "reading",
    active: Boolean(!loading && test && !result),
  });

  useEffect(() => {
    if (!isDraggingSplit) return;
    const handlePointerMove = (e: PointerEvent) => {
      const container = splitContainerRef.current;
      if (!container) return;
      const rect = container.getBoundingClientRect();
      if (rect.width <= 0) return;
      const pct = ((e.clientX - rect.left) / rect.width) * 100;
      setSplitPct(Math.min(68, Math.max(32, pct)));
    };
    const stopDrag = () => setIsDraggingSplit(false);
    window.addEventListener("pointermove", handlePointerMove);
    window.addEventListener("pointerup", stopDrag);
    window.addEventListener("pointercancel", stopDrag);
    return () => {
      window.removeEventListener("pointermove", handlePointerMove);
      window.removeEventListener("pointerup", stopDrag);
      window.removeEventListener("pointercancel", stopDrag);
    };
  }, [isDraggingSplit]);

  useEffect(() => {
    let active = true;
    fetchReadingTestDetail(slug)
      .then((data) => {
        if (!active) return;
        setTest(data);
        secondsLeftRef.current = (data.duration_minutes || 60) * 60;
        try {
          const saved = localStorage.getItem(draftKey);
          if (saved) setAnswers(JSON.parse(saved) as Record<string, string>);
        } catch {
          // Ignore malformed draft
        }
      })
      .catch((err) => {
        if (active) {
          setLoadError(
            err instanceof Error ? err.message : "Could not load reading test."
          );
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [slug, draftKey]);

  useEffect(() => {
    if (!test || result) return;
    try {
      localStorage.setItem(draftKey, JSON.stringify(answers));
    } catch {
      // Ignore storage quota errors
    }
  }, [answers, draftKey, test, result]);

  useEffect(() => {
    if (loading || !test || result) return;
    const id = setInterval(() => {
      secondsLeftRef.current = secondsLeftRef.current > 0 ? secondsLeftRef.current - 1 : 0;
    }, 1000);
    return () => clearInterval(id);
  }, [loading, test, result]);

  async function handleSubmit() {
    if (!test || submitting) return;
    setSubmitError("");
    setSubmitting(true);
    try {
      const totalSeconds = (test.duration_minutes || 60) * 60;
      const spent = Math.max(0, totalSeconds - secondsLeftRef.current);
      const res = await submitReadingTest(test.slug, {
        answers,
        time_spent_seconds: spent,
      });
      setResult(res);
      markTodayPracticed();
      try {
        localStorage.removeItem(draftKey);
      } catch {
        // Ignore
      }
    } catch (err) {
      setSubmitError(
        err instanceof Error ? err.message : "Could not submit reading test."
      );
    } finally {
      setSubmitting(false);
    }
  }

  async function handleRequestAI() {
    if (!result || aiLoading) return;
    setAiError("");
    setAiLoading(true);
    try {
      const updated = await requestReadingAIReview(result.submission_id);
      setResult((prev) =>
        prev
          ? {
              ...prev,
              ai_status: updated.ai_status,
              ai_feedback: updated.ai_feedback,
              ai_evaluated_at: updated.ai_evaluated_at,
            }
          : prev
      );
      if (updated.ai_message) setAiError(updated.ai_message);
    } catch (err) {
      setAiError(
        err instanceof Error ? err.message : "AI review request failed."
      );
    } finally {
      setAiLoading(false);
    }
  }

  if (loading) {
    return (
      <div className="site-container flex min-h-[50vh] items-center justify-center gap-2 text-sm text-muted">
        <Loader2 className="h-5 w-5 animate-spin text-forest" />
        Loading Reading Test...
      </div>
    );
  }

  if (loadError || !test) {
    return (
      <section className="mx-auto max-w-3xl px-4 py-12">
        <Link
          href="/reading"
          className="inline-flex items-center gap-1.5 rounded-full border border-border bg-surface px-3.5 py-1.5 text-xs font-semibold text-ink hover:bg-cream-dark"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Back to Reading Library
        </Link>
        <p className="mt-5 rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-medium text-rose-800">
          {loadError || "Reading test not found."}
        </p>
      </section>
    );
  }

  const passages = test.passages || [];
  const activePassage = passages[activePassageIdx] || passages[0];
  const allQuestions: ReadingQuestion[] = passages.flatMap(
    (p) => p.questions || []
  );
  const answeredCount = allQuestions.filter((q) =>
    Boolean((answers[String(q.number)] || "").trim())
  ).length;
  const resultByNumber = new Map(
    (result?.question_results ?? []).map((qr) => [String(qr.number), qr])
  );
  const passageByQuestion = new Map(
    passages.flatMap((p, idx) =>
      (p.questions || []).map((q) => [String(q.number), idx] as const)
    )
  );

  return (
    <section className="site-container pt-5 pb-12 sm:pt-6">
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <Link
          href="/reading"
          className="inline-flex items-center gap-1.5 rounded-full border border-border bg-surface px-3.5 py-1.5 text-xs font-semibold text-ink transition-colors hover:border-forest/40 hover:bg-cream-dark hover:text-forest"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Back to Reading Library
        </Link>
        {!result && (
          <div className="flex flex-wrap items-center gap-2">
            {examGuard.warnings > 0 && (
              <span
                title={examGuard.lastWarning}
                className="inline-flex items-center gap-1 rounded-full border border-amber-300 bg-amber-50 px-3 py-1 text-xs font-semibold text-amber-800"
              >
                <ShieldAlert className="h-3.5 w-3.5" />
                Warnings: {examGuard.warnings}/{examGuard.maxWarnings}
              </span>
            )}
            <button
              type="button"
              onClick={examGuard.toggleFullscreen}
              className="inline-flex items-center gap-1.5 rounded-full border border-border bg-surface px-3.5 py-1.5 text-xs font-semibold text-ink transition-colors hover:border-forest/40 hover:bg-cream-dark"
            >
              {examGuard.isFullscreen ? (
                <Minimize2 className="h-3.5 w-3.5" />
              ) : (
                <Maximize2 className="h-3.5 w-3.5" />
              )}
              {examGuard.isFullscreen ? "Exit Fullscreen" : "Fullscreen"}
            </button>
          </div>
        )}
      </div>

      <p className="text-xs font-semibold uppercase tracking-[0.15em] text-forest">
        {test.category_name} ·{" "}
        {test.module_scope === "general" ? "General Training" : "Academic"}
      </p>
      <h1 className="mt-1 font-serif text-2xl font-semibold tracking-tight text-ink sm:text-3xl">
        {test.title}
      </h1>

      {passages.length > 0 && (
        <div className="mt-5 flex flex-wrap items-center justify-between gap-3">
          <div className="inline-flex flex-wrap gap-2">
            {passages.map((p, idx) => (
              <button
                key={p.id}
                type="button"
                onClick={() => setActivePassageIdx(idx)}
                className={`rounded-full px-4 py-1.5 text-xs font-bold transition-colors ${
                  idx === activePassageIdx
                    ? "bg-forest text-white"
                    : "border border-border bg-surface text-ink hover:bg-cream-dark"
                }`}
              >
                Passage {p.passage_number}
              </button>
            ))}
          </div>
          <span className="text-xs font-semibold text-muted">
            Answered: {answeredCount} / {allQuestions.length}
          </span>
        </div>
      )}

      {activePassage && (
        <div className="mt-3 space-y-2.5">
          {/* Full-width Question Palette */}
          <div className="rounded-2xl border border-border bg-surface p-3.5 sm:p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-xs font-bold uppercase tracking-wider text-muted">
                Question Palette
              </p>
              {result && (
                <div className="flex items-center gap-3 text-[11px] font-semibold">
                  <span className="inline-flex items-center gap-1 text-amber-800">
                    <span className="h-2.5 w-2.5 rounded-sm bg-amber-400" />
                    Correct
                  </span>
                  <span className="inline-flex items-center gap-1 text-rose-700">
                    <span className="h-2.5 w-2.5 rounded-sm bg-rose-600" />
                    Wrong
                  </span>
                </div>
              )}
            </div>
            <div className="mt-2.5 flex flex-wrap gap-1.5">
              {allQuestions.map((q) => {
                const key = String(q.number);
                const isFilled = Boolean((answers[key] || "").trim());
                const qr = resultByNumber.get(key);
                const paletteCls = qr
                  ? qr.is_correct
                    ? "bg-amber-400 text-ink"
                    : "bg-rose-600 text-white"
                  : isFilled
                    ? "bg-forest text-white"
                    : "bg-cream-dark text-muted";
                return (
                  <button
                    key={key}
                    type="button"
                    onClick={() => {
                      const targetIdx = passageByQuestion.get(key);
                      if (targetIdx !== undefined) setActivePassageIdx(targetIdx);
                    }}
                    className={`inline-flex h-7 w-7 items-center justify-center rounded-lg text-xs font-bold transition-colors ${paletteCls}`}
                  >
                    {key}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Resizable Split-Pane: Passage (Left) | Divider | Questions (Right) */}
          <div
            ref={splitContainerRef}
            className="flex flex-col gap-2.5 lg:flex-row lg:items-start lg:gap-0"
          >
            <article
              style={{ ["--split-w" as string]: `${splitPct}%` }}
              className="w-full shrink-0 rounded-2xl border border-border bg-surface p-4 sm:p-5 space-y-3.5 lg:w-[var(--split-w)] lg:max-h-[75vh] lg:overflow-y-auto"
            >
              <div>
                <span className="text-[11px] font-bold uppercase tracking-wider text-forest">
                  Passage {activePassage.passage_number}
                </span>
                <h2 className="mt-1 font-serif text-xl font-semibold text-ink">
                  {activePassage.heading}
                </h2>
                {activePassage.subheading && (
                  <p className="mt-1 text-xs italic text-muted">
                    {activePassage.subheading}
                  </p>
                )}
              </div>
              <div className="space-y-4 text-base leading-relaxed text-ink">
                {(activePassage.body_paragraphs || []).map((para, idx) => (
                  <p key={idx}>
                    {para.label && (
                      <strong className="mr-2 text-forest">{para.label}</strong>
                    )}
                    {para.text}
                  </p>
                ))}
              </div>
            </article>

            {/* Draggable Split Handle (← || →) */}
            <div
              role="separator"
              aria-orientation="vertical"
              aria-label="Resize passage and question panels"
              aria-valuemin={32}
              aria-valuemax={68}
              aria-valuenow={Math.round(splitPct)}
              tabIndex={0}
              onPointerDown={(e) => {
                e.preventDefault();
                setIsDraggingSplit(true);
              }}
              onDoubleClick={() => setSplitPct(50)}
              onKeyDown={(e) => {
                if (e.key === "ArrowLeft") setSplitPct((p) => Math.max(32, p - 3));
                if (e.key === "ArrowRight") setSplitPct((p) => Math.min(68, p + 3));
              }}
              title="Drag to resize panels (double-click to reset)"
              className="hidden lg:flex w-4 shrink-0 self-stretch cursor-col-resize select-none items-center justify-center group"
            >
              <div
                className={`flex h-12 w-3.5 items-center justify-center rounded-full border transition-colors ${
                  isDraggingSplit
                    ? "border-forest bg-forest text-white shadow-sm"
                    : "border-border bg-surface text-muted group-hover:border-forest/50 group-hover:text-forest"
                }`}
              >
                <MoveHorizontal className="h-3 w-3" />
              </div>
            </div>

            <div className="min-w-0 flex-1 rounded-2xl border border-border bg-surface p-4 sm:p-5 space-y-2.5 lg:max-h-[75vh] lg:overflow-y-auto">
              {(activePassage.questions || []).map((q) => {
                const key = String(q.number);
                const val = answers[key] || "";
                const qr = resultByNumber.get(key);
                const isWrong = Boolean(qr && !qr.is_correct);
                const isRight = Boolean(qr && qr.is_correct);

                const defaultOptions =
                  q.type === "tfng"
                    ? ["TRUE", "FALSE", "NOT GIVEN"]
                    : q.type === "ynng"
                      ? ["YES", "NO", "NOT GIVEN"]
                      : q.options || [];

                const cardCls = isWrong
                  ? "rounded-2xl border border-rose-300 bg-rose-50/75 p-4 space-y-2.5"
                  : isRight
                    ? "rounded-2xl border border-amber-300 bg-amber-50/70 p-4 space-y-2.5"
                    : "rounded-2xl bg-cream/55 p-4 space-y-2.5";

                return (
                  <div key={key} className={cardCls}>
                    <div className="flex items-start justify-between gap-2">
                      <p className="text-sm font-semibold text-ink">
                        <span
                          className={`mr-2 ${isWrong ? "text-rose-700" : isRight ? "text-amber-800" : "text-forest"}`}
                        >
                          Q{key}.
                        </span>
                        {q.prompt}
                      </p>
                      {qr && (
                        <span
                          className={`shrink-0 rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                            qr.is_correct
                              ? "bg-amber-400 text-ink"
                              : "bg-rose-600 text-white"
                          }`}
                        >
                          {qr.is_correct ? "Correct" : "Wrong"}
                        </span>
                      )}
                    </div>
                    {q.instruction && (
                      <p className="text-[11px] text-muted">{q.instruction}</p>
                    )}

                    {defaultOptions.length > 0 ? (
                      <div className="flex flex-wrap gap-2">
                        {defaultOptions.map((opt) => {
                          const variant = getReadingOptionVariant(opt, val, qr);
                          return (
                            <label
                              key={opt}
                              className={`inline-flex cursor-pointer items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-semibold transition-colors ${OPTION_VARIANT_STYLES[variant]}`}
                            >
                              <input
                                type="radio"
                                name={`q_${key}`}
                                value={opt}
                                disabled={Boolean(result)}
                                checked={val === opt}
                                onChange={() =>
                                  setAnswers((prev) => ({ ...prev, [key]: opt }))
                                }
                                className="sr-only"
                              />
                              {opt}
                              {variant === "wrong_correct_answer" && (
                                <span className="ml-1 text-[10px] font-bold uppercase tracking-wide">
                                  (Correct)
                                </span>
                              )}
                            </label>
                          );
                        })}
                      </div>
                    ) : (
                      <div className="space-y-1.5">
                        <input
                          type="text"
                          disabled={Boolean(result)}
                          value={val}
                          onChange={(e) =>
                            setAnswers((prev) => ({
                              ...prev,
                              [key]: e.target.value,
                            }))
                          }
                          placeholder="Type your answer..."
                          className={`w-full rounded-xl border px-3 py-2 text-xs focus:outline-none ${
                            isWrong
                              ? "border-rose-400 bg-rose-50 text-rose-900"
                              : isRight
                                ? "border-amber-400 bg-amber-50 text-amber-950"
                                : "border-border bg-surface text-ink focus:border-forest"
                          }`}
                        />
                        {isWrong && qr?.correct_answer && (
                          <p className="inline-flex rounded-lg bg-amber-400 px-2.5 py-1 text-[11px] font-bold text-ink">
                            Correct Answer: {qr.correct_answer}
                          </p>
                        )}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {submitError && (
        <p
          role="alert"
          className="mt-5 rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-medium text-rose-800"
        >
          {submitError}
        </p>
      )}

      <div className="mt-6 flex flex-wrap items-center justify-between gap-3">
        {result ? (
          <div className="flex items-center gap-2 rounded-full border border-emerald-200 bg-emerald-50 px-4 py-2 text-xs font-semibold text-emerald-900">
            <CheckCircle2 className="h-4 w-4 text-forest" />
            Submitted · Score {result.score}/{result.total_questions} · Band{" "}
            {result.estimated_band.toFixed(1)}
          </div>
        ) : (
          <span />
        )}

        {!result && (
          <button
            type="button"
            disabled={submitting}
            onClick={() => void handleSubmit()}
            className="inline-flex items-center gap-2 rounded-full bg-amber px-7 py-3 text-sm font-bold text-white shadow-xs transition-colors hover:bg-amber-hover disabled:opacity-60"
          >
            {submitting ? "Submitting..." : "Submit Reading Test"}
          </button>
        )}
      </div>

      <ReadingProgressSection
        result={result}
        moduleScope={test.module_scope}
        durationMinutes={test.duration_minutes}
        answeredCount={answeredCount}
        totalQuestions={allQuestions.length}
        aiLoading={aiLoading}
        aiError={aiError}
        onRequestAI={() => void handleRequestAI()}
      />
    </section>
  );
}
