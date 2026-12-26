"use client";

import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import Link from "next/link";
import { useAuth } from "@/context/AuthContext";
import {
  ArrowLeft,
  CheckCircle2,
  Highlighter,
  Loader2,
  Maximize2,
  Minimize2,
  MoveHorizontal,
  ShieldAlert,
  Trash2,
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

interface HighlightRange {
  start: number;
  end: number;
}

type PassageHighlights = Record<number, Record<number, HighlightRange[]>>;

type HighlightPopoverState =
  | {
      mode: "add";
      x: number;
      y: number;
      passageId: number;
      items: Array<{ paraIdx: number; start: number; end: number }>;
    }
  | {
      mode: "remove";
      x: number;
      y: number;
      passageId: number;
      paraIdx: number;
      range: HighlightRange;
    }
  | null;

function mergeHighlightRanges(ranges: HighlightRange[]): HighlightRange[] {
  if (ranges.length === 0) return [];
  const sorted = [...ranges].sort((a, b) => a.start - b.start || a.end - b.end);
  const merged: HighlightRange[] = [{ ...sorted[0] }];
  for (let i = 1; i < sorted.length; i += 1) {
    const prev = merged[merged.length - 1];
    const cur = sorted[i];
    if (cur.start <= prev.end) {
      prev.end = Math.max(prev.end, cur.end);
    } else {
      merged.push({ ...cur });
    }
  }
  return merged;
}

function getParagraphOffset(
  paraEl: HTMLElement,
  targetNode: Node,
  targetOffset: number,
): number {
  try {
    const preRange = document.createRange();
    preRange.selectNodeContents(paraEl);
    preRange.setEnd(targetNode, targetOffset);
    return preRange.toString().length;
  } catch {
    return 0;
  }
}

function extractSelectedParagraphItems(
  articleEl: HTMLElement,
  range: Range,
): Array<{ paraIdx: number; start: number; end: number }> {
  const items: Array<{ paraIdx: number; start: number; end: number }> = [];
  const paraEls = articleEl.querySelectorAll<HTMLElement>("[data-para-body]");
  paraEls.forEach((paraEl) => {
    if (!range.intersectsNode(paraEl)) return;
    const paraIdx = Number(paraEl.dataset.paraBody);
    const totalLen = (paraEl.textContent ?? "").length;
    if (!Number.isFinite(paraIdx) || totalLen <= 0) return;

    const start = paraEl.contains(range.startContainer)
      ? getParagraphOffset(paraEl, range.startContainer, range.startOffset)
      : 0;
    const end = paraEl.contains(range.endContainer)
      ? getParagraphOffset(paraEl, range.endContainer, range.endOffset)
      : totalLen;

    const clampedStart = Math.max(0, Math.min(totalLen, start));
    const clampedEnd = Math.max(0, Math.min(totalLen, end));
    if (clampedEnd > clampedStart) {
      items.push({ paraIdx, start: clampedStart, end: clampedEnd });
    }
  });
  return items;
}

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
  const [highlights, setHighlights] = useState<PassageHighlights>({});
  const [hlPopover, setHlPopover] = useState<HighlightPopoverState>(null);
  const [splitPct, setSplitPct] = useState(50);
  const [isDraggingSplit, setIsDraggingSplit] = useState(false);
  const splitContainerRef = useRef<HTMLDivElement | null>(null);
  const passageArticleRef = useRef<HTMLElement | null>(null);
  const hlPopoverRef = useRef<HTMLDivElement | null>(null);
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
    if (!hlPopover) return;
    const handleOutside = (e: MouseEvent) => {
      const target = e.target as HTMLElement | null;
      if (hlPopoverRef.current?.contains(target)) return;
      if (target?.closest("mark[data-hl-mark='true']")) return;
      const sel = window.getSelection();
      if (sel && !sel.isCollapsed && passageArticleRef.current?.contains(target)) {
        return;
      }
      setHlPopover(null);
    };
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setHlPopover(null);
    };
    document.addEventListener("mousedown", handleOutside);
    window.addEventListener("keydown", handleKey);
    return () => {
      document.removeEventListener("mousedown", handleOutside);
      window.removeEventListener("keydown", handleKey);
    };
  }, [hlPopover]);

  useEffect(() => {
    setHlPopover(null);
  }, [activePassageIdx]);

  useEffect(() => {
    const checkSelection = () => {
      const articleEl = passageArticleRef.current;
      const currentPassageId =
        test?.passages?.[activePassageIdx]?.id ?? test?.passages?.[0]?.id;
      if (!articleEl || !currentPassageId) return;
      const sel = window.getSelection();
      if (!sel || sel.isCollapsed || sel.rangeCount === 0) return;

      const range = sel.getRangeAt(0);
      if (
        !articleEl.contains(range.commonAncestorContainer) &&
        !range.intersectsNode(articleEl)
      ) {
        return;
      }

      const items = extractSelectedParagraphItems(articleEl, range);
      if (items.length === 0) return;

      const rect = range.getBoundingClientRect();
      if (rect.width <= 0 && rect.height <= 0) return;

      const clampedX = Math.min(
        window.innerWidth - 90,
        Math.max(90, rect.left + rect.width / 2),
      );
      const clampedY = Math.max(52, rect.top - 8);
      setHlPopover({
        mode: "add",
        x: clampedX,
        y: clampedY,
        passageId: currentPassageId,
        items,
      });
    };

    const handlePointerUp = () => {
      window.setTimeout(checkSelection, 10);
    };

    document.addEventListener("mouseup", handlePointerUp);
    document.addEventListener("touchend", handlePointerUp);
    document.addEventListener("keyup", handlePointerUp);
    return () => {
      document.removeEventListener("mouseup", handlePointerUp);
      document.removeEventListener("touchend", handlePointerUp);
      document.removeEventListener("keyup", handlePointerUp);
    };
  }, [test, activePassageIdx]);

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

  function handlePassageMouseUp() {
    const articleEl = passageArticleRef.current;
    if (!articleEl || !activePassage) return;
    const sel = window.getSelection();
    if (!sel || sel.isCollapsed || sel.rangeCount === 0) return;

    const range = sel.getRangeAt(0);
    if (!articleEl.contains(range.commonAncestorContainer)) return;

    const items = extractSelectedParagraphItems(articleEl, range);
    if (items.length === 0) return;

    const rect = range.getBoundingClientRect();
    if (rect.width <= 0 && rect.height <= 0) return;

    const clampedX = Math.min(window.innerWidth - 90, Math.max(90, rect.left + rect.width / 2));
    const clampedY = Math.max(52, rect.top - 8);
    setHlPopover({
      mode: "add",
      x: clampedX,
      y: clampedY,
      passageId: activePassage.id,
      items,
    });
  }

  function applyHighlight() {
    if (!hlPopover || hlPopover.mode !== "add") return;
    const { passageId, items } = hlPopover;
    setHighlights((prev) => {
      const passageMap = { ...(prev[passageId] ?? {}) };
      for (const item of items) {
        const existing = passageMap[item.paraIdx] ?? [];
        passageMap[item.paraIdx] = mergeHighlightRanges([
          ...existing,
          { start: item.start, end: item.end },
        ]);
      }
      return { ...prev, [passageId]: passageMap };
    });
    window.getSelection()?.removeAllRanges();
    setHlPopover(null);
  }

  function removeHighlight() {
    if (!hlPopover || hlPopover.mode !== "remove") return;
    const { passageId, paraIdx, range } = hlPopover;
    setHighlights((prev) => {
      const passageMap = { ...(prev[passageId] ?? {}) };
      const existing = passageMap[paraIdx] ?? [];
      passageMap[paraIdx] = existing.filter(
        (r) => !(r.start === range.start && r.end === range.end),
      );
      return { ...prev, [passageId]: passageMap };
    });
    setHlPopover(null);
  }

  return (
    <section className="site-container pt-2.5 pb-12 sm:pt-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-xs font-semibold uppercase tracking-[0.15em] text-forest">
          {test.category_name} ·{" "}
          {test.module_scope === "general" ? "General Training" : "Academic"}
        </p>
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
              className="inline-flex items-center gap-1.5 rounded-full border border-border bg-surface px-3.5 py-1 text-xs font-semibold text-ink transition-colors hover:border-forest/40 hover:bg-cream-dark"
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

      <h1 className="mt-1 font-serif text-2xl font-semibold tracking-tight text-ink sm:text-3xl">
        {test.title}
      </h1>

      {passages.length > 0 && (
        <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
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
              ref={passageArticleRef}
              onMouseUp={handlePassageMouseUp}
              style={{ ["--split-w" as string]: `${splitPct}%` }}
              className="w-full shrink-0 rounded-2xl border border-border bg-surface p-4 sm:p-5 space-y-3.5 lg:w-[var(--split-w)] lg:h-[1850px] lg:overflow-y-auto"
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
                {(activePassage.body_paragraphs || []).map((para, idx) => {
                  const ranges = highlights[activePassage.id]?.[idx] ?? [];
                  const nodes: Array<{ text: string; range?: HighlightRange }> = [];
                  let cursor = 0;
                  for (const r of ranges) {
                    if (r.start > cursor) {
                      nodes.push({ text: para.text.slice(cursor, r.start) });
                    }
                    if (r.end > r.start) {
                      nodes.push({
                        text: para.text.slice(r.start, r.end),
                        range: r,
                      });
                    }
                    cursor = Math.max(cursor, r.end);
                  }
                  if (cursor < para.text.length) {
                    nodes.push({ text: para.text.slice(cursor) });
                  }

                  return (
                    <p key={idx}>
                      {para.label && (
                        <strong className="mr-2 text-forest">{para.label}</strong>
                      )}
                      <span data-para-body={idx}>
                        {nodes.map((seg, sIdx) =>
                          seg.range ? (
                            <mark
                              key={`${seg.range.start}-${seg.range.end}`}
                              data-hl-mark="true"
                              onClick={(e) => {
                                const sel = window.getSelection();
                                if (sel && !sel.isCollapsed) return;
                                e.stopPropagation();
                                const rect = e.currentTarget.getBoundingClientRect();
                                const clampedX = Math.min(
                                  window.innerWidth - 90,
                                  Math.max(90, rect.left + rect.width / 2),
                                );
                                const clampedY = Math.max(52, rect.top - 8);
                                setHlPopover({
                                  mode: "remove",
                                  x: clampedX,
                                  y: clampedY,
                                  passageId: activePassage.id,
                                  paraIdx: idx,
                                  range: seg.range!,
                                });
                              }}
                              title="Click to remove highlight"
                              className="cursor-pointer rounded-[3px] bg-yellow-200/90 px-0.5 text-ink transition-colors hover:bg-yellow-300/95"
                            >
                              {seg.text}
                            </mark>
                          ) : (
                            <span key={sIdx}>{seg.text}</span>
                          ),
                        )}
                      </span>
                    </p>
                  );
                })}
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

            <div className="min-w-0 flex-1 rounded-2xl border border-border bg-surface p-4 sm:p-5 space-y-2.5 [overflow-anchor:none] lg:h-[1850px] lg:overflow-y-auto">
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
                      <div className="flex flex-wrap gap-2" role="radiogroup" aria-label={`Question ${key} options`}>
                        {defaultOptions.map((opt) => {
                          const variant = getReadingOptionVariant(opt, val, qr);
                          return (
                            <button
                              key={opt}
                              type="button"
                              role="radio"
                              aria-checked={val === opt}
                              disabled={Boolean(result)}
                              onClick={(e) => {
                                e.currentTarget.focus({ preventScroll: true });
                                setAnswers((prev) => ({ ...prev, [key]: opt }));
                              }}
                              className={`inline-flex cursor-pointer items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-semibold transition-colors disabled:cursor-default ${OPTION_VARIANT_STYLES[variant]}`}
                            >
                              {opt}
                              {variant === "wrong_correct_answer" && (
                                <span className="ml-1 text-[10px] font-bold uppercase tracking-wide">
                                  (Correct)
                                </span>
                              )}
                            </button>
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

      {hlPopover &&
        typeof document !== "undefined" &&
        createPortal(
          <div
            ref={hlPopoverRef}
            style={{
              left: `${hlPopover.x}px`,
              top: `${hlPopover.y}px`,
              transform: "translate(-50%, -100%)",
            }}
            className="fixed z-50 flex items-center gap-1 rounded-full border border-slate-200 bg-white px-1 py-0.5 shadow-md"
          >
            {hlPopover.mode === "add" ? (
              <button
                type="button"
                onMouseDown={(e) => e.preventDefault()}
                onClick={applyHighlight}
                className="inline-flex items-center gap-1 rounded-full bg-yellow-300 px-2.5 py-0.5 text-[11px] font-bold text-slate-900 transition-colors hover:bg-yellow-400"
              >
                <Highlighter className="h-3 w-3" />
                Highlight
              </button>
            ) : (
              <button
                type="button"
                onMouseDown={(e) => e.preventDefault()}
                onClick={removeHighlight}
                className="inline-flex items-center gap-1 rounded-full bg-rose-50 px-2.5 py-0.5 text-[11px] font-bold text-[#c41e2e] transition-colors hover:bg-rose-100"
              >
                <Trash2 className="h-3 w-3" />
                Remove
              </button>
            )}
          </div>,
          document.body,
        )}
    </section>
  );
}
