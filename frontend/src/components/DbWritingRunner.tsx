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
  ShieldAlert,
} from "lucide-react";
import { useGlobalLoading } from "./BrandLoadingOverlay";
import { useExamGuard } from "@/lib/useExamGuard";
import {
  fetchWritingTestDetail,
  retryWritingAI,
  submitWritingTest,
  type WritingSubmitResponse,
  type WritingTestDetail,
} from "@/services/testBankService";
import {
  TaskMistakePanel,
  WritingLiveProgress,
  WritingSubmissionProgress,
} from "./WritingProgressReport";
import { markTodayPracticed } from "./WritingTracker";

function countWords(text: string): number {
  const trimmed = text.trim();
  return trimmed ? trimmed.split(/\s+/).length : 0;
}

function formatClock(seconds: number): string {
  const mins = Math.floor(seconds / 60);
  const secs = seconds % 60;
  return `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
}

function ChartDataView({ data }: { data: Record<string, unknown> | null }) {
  if (!data) return null;
  const title = typeof data.title === "string" ? data.title : "";
  const unit = typeof data.unit === "string" ? data.unit : "";
  const labels = Array.isArray(data.labels) ? (data.labels as string[]) : null;
  const datasets = Array.isArray(data.datasets)
    ? (data.datasets as Array<{ label: string; data: Array<number | string> }>)
    : null;
  const series = Array.isArray(data.series)
    ? (data.series as Array<{ name: string; values: Array<number | string> }>)
    : null;
  const columns = Array.isArray(data.columns) ? (data.columns as string[]) : null;
  const rows = Array.isArray(data.rows)
    ? (data.rows as Array<Array<number | string>>)
    : null;
  const charts = Array.isArray(data.charts)
    ? (data.charts as Array<{
        label: string;
        segments: Array<{ label: string; value: number | string }>;
      }>)
    : null;
  const steps = Array.isArray(data.steps) ? data.steps : null;
  const maps = Array.isArray(data.maps)
    ? (data.maps as Array<{
        label: string;
        features: Array<{ name: string; location: string; description: string }>;
      }>)
    : null;

  const tableRows = datasets
    ? datasets.map((d) => ({ name: d.label, values: d.data }))
    : series;

  if (labels && tableRows) {
    return (
      <div className="mt-3 overflow-x-auto rounded-2xl border border-border bg-cream/50 p-4">
        {title && <p className="text-sm sm:text-base font-bold text-ink">{title}</p>}
        {unit && (
          <p className="mt-0.5 mb-2 text-xs font-semibold uppercase tracking-wider text-muted">
            Unit: {unit}
          </p>
        )}
        <table className="w-full text-left text-sm">
          <thead>
            <tr className="border-b border-border text-muted">
              <th className="py-1.5 pr-3 font-semibold">Series</th>
              {labels.map((lbl) => (
                <th key={lbl} className="px-2 py-1.5 font-semibold">
                  {lbl}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {tableRows.map((row) => (
              <tr key={row.name} className="border-b border-border/50 last:border-0">
                <td className="py-1.5 pr-3 font-semibold text-ink">{row.name}</td>
                {row.values.map((v, idx) => (
                  <td key={idx} className="px-2 py-1.5 text-ink">
                    {String(v)}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    );
  }

  if (columns && rows) {
    return (
      <div className="mt-3 overflow-x-auto rounded-2xl border border-border bg-cream/50 p-4">
        {title && <p className="text-sm sm:text-base font-bold text-ink">{title}</p>}
        {unit && (
          <p className="mt-0.5 mb-2 text-xs font-semibold uppercase tracking-wider text-muted">
            Unit: {unit}
          </p>
        )}
        <table className="w-full text-left text-sm">
          <thead>
            <tr className="border-b border-border text-muted">
              {columns.map((col) => (
                <th key={col} className="py-1.5 pr-3 font-semibold">
                  {col}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((row, rIdx) => (
              <tr key={rIdx} className="border-b border-border/50 last:border-0">
                {row.map((cell, cIdx) => (
                  <td
                    key={cIdx}
                    className={`py-1.5 pr-3 ${cIdx === 0 ? "font-semibold text-ink" : "text-ink"}`}
                  >
                    {String(cell)}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    );
  }

  if (charts) {
    return (
      <div className="mt-3 rounded-2xl border border-border bg-cream/50 p-4">
        {title && <p className="mb-2 text-xs font-bold text-ink">{title}</p>}
        <div className="grid gap-3 sm:grid-cols-2">
          {charts.map((chart) => (
            <div key={chart.label} className="rounded-xl border border-border bg-surface p-3">
              <p className="text-xs font-bold text-forest">{chart.label}</p>
              <ul className="mt-2 space-y-1 text-xs">
                {chart.segments.map((seg) => (
                  <li key={seg.label} className="flex justify-between gap-2 text-ink">
                    <span>{seg.label}</span>
                    <strong className="font-semibold">
                      {seg.value}
                      {unit}
                    </strong>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      </div>
    );
  }

  if (steps) {
    return (
      <div className="mt-4 rounded-2xl border border-border bg-cream/50 p-4 sm:p-5">
        {title && <p className="mb-3 text-sm sm:text-base font-bold text-ink">{title}</p>}
        <ol className="grid gap-2.5 sm:grid-cols-2">
          {steps.map((raw, i) => {
            if (typeof raw === "string") {
              return (
                <li
                  key={i}
                  className="rounded-xl border border-border bg-surface px-3.5 py-2.5 text-sm font-medium leading-relaxed text-ink"
                >
                  <strong className="text-forest">{i + 1}.</strong> {raw}
                </li>
              );
            }
            const stepObj = raw as { step?: number; label?: string; description?: string };
            return (
              <li
                key={i}
                className="rounded-xl border border-border bg-surface px-3.5 py-2.5 text-sm leading-relaxed text-ink"
              >
                <span className="font-bold text-forest">
                  {stepObj.step ?? i + 1}. {stepObj.label ?? ""}
                </span>
                {stepObj.description && (
                  <p className="mt-1 text-muted">{stepObj.description}</p>
                )}
              </li>
            );
          })}
        </ol>
      </div>
    );
  }

  if (maps) {
    return (
      <div className="mt-4 rounded-2xl border border-border bg-cream/50 p-4 sm:p-5">
        {title && <p className="mb-3 text-sm sm:text-base font-bold text-ink">{title}</p>}
        <div className="grid gap-3 sm:grid-cols-2">
          {maps.map((m) => (
            <div key={m.label} className="rounded-xl border border-border bg-surface p-3.5">
              <p className="text-sm font-bold text-forest">{m.label}</p>
              <ul className="mt-2 space-y-1.5 text-sm leading-relaxed">
                {m.features.map((f, idx) => (
                  <li key={idx} className="text-ink">
                    <span className="font-semibold">{f.name}</span>{" "}
                    <span className="text-muted">({f.location}):</span> {f.description}
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      </div>
    );
  }

  return (
    <pre className="mt-3 overflow-x-auto rounded-2xl border border-border bg-cream/50 p-3 text-xs text-ink">
      {JSON.stringify(data, null, 2)}
    </pre>
  );
}

export function DbWritingRunner({ slug }: { slug: string }) {
  const { user } = useAuth();
  const draftKey = `bandora_writing_draft_${user?.id ?? "anon"}_${slug}`;
  const [test, setTest] = useState<WritingTestDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");

  const [task1Text, setTask1Text] = useState("");
  const [task2Text, setTask2Text] = useState("");
  const secondsLeftRef = useRef(60 * 60);
  const [elapsedMinutes, setElapsedMinutes] = useState(0);
  const [submitting, setSubmitting] = useState(false);
  const [retryingAI, setRetryingAI] = useState(false);
  useGlobalLoading("writing-runner", loading || submitting || retryingAI);
  const [submitError, setSubmitError] = useState("");
  const [result, setResult] = useState<WritingSubmitResponse | null>(null);
  const [showTask1Mistakes, setShowTask1Mistakes] = useState(false);
  const [showTask2Mistakes, setShowTask2Mistakes] = useState(false);
  const examGuard = useExamGuard({
    testSlug: slug,
    module: "writing",
    active: Boolean(!loading && test && !result),
  });

  useEffect(() => {
    let active = true;
    fetchWritingTestDetail(slug)
      .then((data) => {
        if (!active) return;
        setTest(data);
        secondsLeftRef.current = (data.duration_minutes || 60) * 60;
        setElapsedMinutes(0);
        try {
          const saved = localStorage.getItem(draftKey);
          if (saved) {
            const parsed = JSON.parse(saved) as { t1?: string; t2?: string };
            if (parsed.t1) setTask1Text(parsed.t1);
            if (parsed.t2) setTask2Text(parsed.t2);
          }
        } catch {
          // Ignore malformed draft
        }
      })
      .catch((err) => {
        if (active) {
          setLoadError(
            err instanceof Error ? err.message : "Could not load writing test."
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
      localStorage.setItem(
        draftKey,
        JSON.stringify({ t1: task1Text, t2: task2Text })
      );
    } catch {
      // Ignore storage quota errors
    }
  }, [task1Text, task2Text, draftKey, test, result]);

  useEffect(() => {
    if (loading || !test || result) return;
    const totalSeconds = (test.duration_minutes || 60) * 60;
    const id = setInterval(() => {
      secondsLeftRef.current = secondsLeftRef.current > 0 ? secondsLeftRef.current - 1 : 0;
      const mins = Math.floor(Math.max(0, totalSeconds - secondsLeftRef.current) / 60);
      setElapsedMinutes((prev) => (prev === mins ? prev : mins));
    }, 1000);
    return () => clearInterval(id);
  }, [loading, test, result]);

  async function handleSubmit() {
    if (!test || submitting) return;
    setSubmitError("");
    const w1 = countWords(task1Text);
    const w2 = countWords(task2Text);
    if (w1 < 150) {
      setSubmitError(`Task 1 needs at least 150 words (currently ${w1}).`);
      return;
    }
    if (w2 < 250) {
      setSubmitError(`Task 2 needs at least 250 words (currently ${w2}).`);
      return;
    }

    setSubmitting(true);
    try {
      const totalSeconds = (test.duration_minutes || 60) * 60;
      const spent = Math.max(0, totalSeconds - secondsLeftRef.current);
      const res = await submitWritingTest(test.slug, {
        task1_response: task1Text,
        task2_response: task2Text,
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
        err instanceof Error ? err.message : "Could not submit writing test."
      );
    } finally {
      setSubmitting(false);
    }
  }

  async function handleRetryAI() {
    if (!result || retryingAI) return;
    setRetryingAI(true);
    try {
      const updated = await retryWritingAI(result.submission_id);
      setResult((prev) =>
        prev
          ? {
              ...prev,
              ai_status: updated.ai_status,
              ai_feedback: updated.ai_feedback,
              ai_message: updated.ai_message,
              ai_evaluated_at: updated.ai_evaluated_at,
            }
          : prev
      );
    } catch (err) {
      const msg =
        err instanceof Error
          ? err.message
          : "Retry request failed. Please try again.";
      setResult((prev) => (prev ? { ...prev, ai_message: msg } : prev));
    } finally {
      setRetryingAI(false);
    }
  }

  if (loading) {
    return (
      <div className="site-container flex min-h-[50vh] items-center justify-center gap-2 text-sm text-muted">
        <Loader2 className="h-5 w-5 animate-spin text-forest" />
        Loading Writing Test...
      </div>
    );
  }

  if (loadError || !test) {
    return (
      <section className="mx-auto max-w-3xl px-4 py-12">
        <Link
          href="/practice"
          className="inline-flex items-center gap-1.5 rounded-full border border-border bg-surface px-3.5 py-1.5 text-xs font-semibold text-ink hover:bg-cream-dark"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Back to Practice Hub
        </Link>
        <p className="mt-5 rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-medium text-rose-800">
          {loadError || "Writing test not found."}
        </p>
      </section>
    );
  }

  const w1 = countWords(task1Text);
  const w2 = countWords(task2Text);

  return (
    <section className="site-container pt-6 pb-14 sm:px-6 lg:px-10 xl:px-12 sm:pt-8">
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <Link
          href="/practice"
          className="inline-flex items-center gap-1.5 rounded-full border border-border bg-surface px-3.5 py-1.5 text-xs font-semibold text-ink transition-colors hover:border-forest/40 hover:bg-cream-dark hover:text-forest"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Back to Practice Hub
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

      <div className="mt-6 space-y-6">
        {/* Task 1 */}
        <div className="rounded-3xl border border-border bg-surface p-5 sm:p-6">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="rounded-full bg-forest/10 px-3 py-1 text-xs font-bold text-forest">
              Task 1 · {test.task1_type.replace(/_/g, " ")}
            </span>
            <div className="flex flex-wrap items-center gap-2.5">
              <span
                className={`text-xs font-bold ${
                  w1 >= 150 ? "text-forest" : "text-muted"
                }`}
              >
                {w1} / 150+ words
              </span>
              {result && (
                <button
                  type="button"
                  onClick={() => setShowTask1Mistakes((v) => !v)}
                  className={`rounded-full px-3.5 py-1 text-xs font-bold transition-colors ${
                    showTask1Mistakes
                      ? "bg-forest text-white"
                      : "border border-forest/30 bg-emerald-50 text-forest hover:bg-forest hover:text-white"
                  }`}
                >
                  {showTask1Mistakes ? "Hide Mistakes & Review" : "Show Mistakes & Review"}
                </button>
              )}
            </div>
          </div>
          <p className="mt-3 text-base leading-relaxed text-ink">
            {test.task1_prompt}
          </p>
          <ChartDataView data={test.task1_chart_data} />
          <textarea
            rows={9}
            readOnly={Boolean(result)}
            value={result ? result.task1_response : task1Text}
            onChange={(e) => setTask1Text(e.target.value)}
            placeholder="Write your Task 1 response here (minimum 150 words)..."
            className="mt-4 w-full rounded-2xl border border-border bg-cream/40 p-4 text-base leading-relaxed text-ink placeholder:text-muted/70 focus:border-forest focus:bg-surface focus:outline-none read-only:bg-cream/25"
          />
          {result && showTask1Mistakes && (
            <TaskMistakePanel taskNumber={1} result={result} />
          )}
        </div>

        {/* Task 2 */}
        <div className="rounded-3xl border border-border bg-surface p-5 sm:p-6">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="rounded-full bg-amber-50 px-3 py-1 text-xs font-bold text-amber-900">
              Task 2 · Essay
            </span>
            <div className="flex flex-wrap items-center gap-2.5">
              <span
                className={`text-xs font-bold ${
                  w2 >= 250 ? "text-forest" : "text-muted"
                }`}
              >
                {w2} / 250+ words
              </span>
              {result && (
                <button
                  type="button"
                  onClick={() => setShowTask2Mistakes((v) => !v)}
                  className={`rounded-full px-3.5 py-1 text-xs font-bold transition-colors ${
                    showTask2Mistakes
                      ? "bg-forest text-white"
                      : "border border-forest/30 bg-emerald-50 text-forest hover:bg-forest hover:text-white"
                  }`}
                >
                  {showTask2Mistakes ? "Hide Mistakes & Review" : "Show Mistakes & Review"}
                </button>
              )}
            </div>
          </div>
          <p className="mt-3 text-base leading-relaxed text-ink">
            {test.task2_prompt}
          </p>
          <textarea
            rows={12}
            readOnly={Boolean(result)}
            value={result ? result.task2_response : task2Text}
            onChange={(e) => setTask2Text(e.target.value)}
            placeholder="Write your Task 2 essay here (minimum 250 words)..."
            className="mt-4 w-full rounded-2xl border border-border bg-cream/40 p-4 text-base leading-relaxed text-ink placeholder:text-muted/70 focus:border-forest focus:bg-surface focus:outline-none read-only:bg-cream/25"
          />
          {result && showTask2Mistakes && (
            <TaskMistakePanel taskNumber={2} result={result} />
          )}
        </div>

        {submitError && (
          <p
            role="alert"
            className="rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-medium text-rose-800"
          >
            {submitError}
          </p>
        )}

        <div className="flex flex-wrap items-center justify-between gap-3">
          {result ? (
            <div className="flex items-center gap-2.5 rounded-full border border-emerald-200 bg-emerald-50 px-4 py-2 text-xs font-semibold text-emerald-900">
              <CheckCircle2 className="h-4 w-4 shrink-0 text-forest" />
              <span>
                Submitted! Task 1: {result.task1_word_count} words · Task 2:{" "}
                {result.task2_word_count} words · Time:{" "}
                {formatClock(result.time_spent_seconds)}
              </span>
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
              {submitting ? "Submitting..." : "Submit & Compare Sample Answers"}
            </button>
          )}
        </div>

        {/* Progress Section stays right here above Footer */}
        {result ? (
          <WritingSubmissionProgress
            result={result}
            retryingAI={retryingAI}
            onRetryAI={() => void handleRetryAI()}
          />
        ) : (
          <WritingLiveProgress
            task1Text={task1Text}
            task2Text={task2Text}
            secondsElapsed={elapsedMinutes * 60}
          />
        )}
      </div>
    </section>
  );
}

