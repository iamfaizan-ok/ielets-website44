"use client";

import { useEffect, useState } from "react";
import { RefreshCw, Sparkles } from "lucide-react";
import type {
  ReadingQuestionResult,
  ReadingSubmitResponse,
} from "@/services/testBankService";
import { BandCircle } from "./WritingProgressReport";

export function getReadingBandDescriptor(band: number): string {
  if (band >= 8.5) return "Very Good – Expert User";
  if (band >= 7.5) return "Very Good User";
  if (band >= 6.5) return "Competent – Good User";
  if (band >= 5.5) return "Modest – Competent User";
  if (band >= 4.0) return "Limited User";
  return "Developing User";
}

export function formatMinutesOutOfBudget(
  timeSpentSeconds: number,
  durationMinutes: number
): { minsUsed: number; budgetMins: number; pct: number; label: string } {
  const budgetMins = Math.max(1, durationMinutes || 60);
  const minsUsed = Math.max(0, Math.round(timeSpentSeconds / 60));
  const pct = Math.min(100, Math.round((timeSpentSeconds / (budgetMins * 60)) * 100));
  return {
    minsUsed,
    budgetMins,
    pct,
    label: `${minsUsed} / ${budgetMins} min (${pct}%)`,
  };
}

export function getReadingOptionVariant(
  opt: string,
  selectedValue: string,
  qr?: ReadingQuestionResult
): "correct_selected" | "wrong_correct_answer" | "wrong_user_choice" | "selected" | "neutral" {
  const isSelected = selectedValue === opt;
  if (!qr) {
    return isSelected ? "selected" : "neutral";
  }
  if (qr.is_correct) {
    return isSelected ? "correct_selected" : "neutral";
  }
  const accepted = (qr.correct_answer || "")
    .split("|")
    .map((s) => s.trim().toLowerCase())
    .filter(Boolean);
  if (accepted.includes(opt.trim().toLowerCase())) {
    return "wrong_correct_answer";
  }
  if (isSelected) {
    return "wrong_user_choice";
  }
  return "neutral";
}

function ProgressLine({
  label,
  valueLabel,
  pct,
  barColor,
  textColor,
}: {
  label: string;
  valueLabel: string;
  pct: number;
  barColor: string;
  textColor: string;
}) {
  return (
    <div>
      <div className="flex justify-between text-xs font-semibold">
        <span className="text-ink">{label}</span>
        <span className={textColor}>{valueLabel}</span>
      </div>
      <div className="mt-1 h-2 overflow-hidden rounded-full bg-cream-dark">
        <div
          className={`h-full rounded-full transition-all ${barColor}`}
          style={{ width: `${Math.max(0, Math.min(100, pct))}%` }}
        />
      </div>
    </div>
  );
}

export function ReadingProgressSection({
  result,
  moduleScope,
  durationMinutes,
  answeredCount,
  totalQuestions,
  aiLoading,
  aiError,
  onRequestAI,
}: {
  result: ReadingSubmitResponse | null;
  moduleScope: "academic" | "general";
  durationMinutes: number;
  answeredCount: number;
  totalQuestions: number;
  aiLoading: boolean;
  aiError: string;
  onRequestAI: () => void;
}) {
  const [aiElapsedMs, setAiElapsedMs] = useState(0);

  useEffect(() => {
    if (!aiLoading) return;
    const start = Date.now();
    const id = setInterval(() => {
      setAiElapsedMs(Math.min(30_000, Date.now() - start));
    }, 100);
    return () => {
      clearInterval(id);
      setAiElapsedMs(0);
    };
  }, [aiLoading]);

  const aiSweepPct = aiLoading ? Math.min(100, (aiElapsedMs / 30_000) * 100) : 0;
  const aiSecsLeft = Math.max(0, Math.ceil((30_000 - aiElapsedMs) / 1000));

  if (!result) {
    const totalQ = Math.max(1, totalQuestions);
    const pct = Math.round((answeredCount / totalQ) * 100);
    return (
      <div className="mt-6 rounded-3xl border border-border bg-surface p-5 sm:p-6">
        <div className="grid gap-5 md:grid-cols-[170px_1fr] items-center">
          <BandCircle
            value={pct}
            max={100}
            label="Test Progress"
            sublabel="In progress"
          />
          <div className="space-y-3">
            <h3 className="font-serif text-lg font-semibold text-ink">
              Progress of This Test
            </h3>
            <ProgressLine
              label="Questions Answered"
              valueLabel={`${answeredCount} / ${totalQuestions} (${pct}%)`}
              pct={pct}
              barColor="bg-forest"
              textColor="text-forest"
            />
            <p className="text-[11px] text-muted">
              After submitting, wrong questions and correct answers will highlight in red above, and your IELTS Reading Band score will appear here.
            </p>
          </div>
        </div>
      </div>
    );
  }

  const totalQ = Math.max(1, result.total_questions);
  const wrongCount = Math.max(0, totalQ - result.score);
  const correctPct = Math.round((result.score / totalQ) * 100);
  const wrongPct = Math.round((wrongCount / totalQ) * 100);
  const timeSummary = formatMinutesOutOfBudget(
    result.time_spent_seconds,
    durationMinutes
  );

  const passageStats = [1, 2, 3]
    .map((pNum) => {
      const items = result.question_results.filter(
        (qr) => qr.passage_number === pNum
      );
      const ok = items.filter((qr) => qr.is_correct).length;
      const total = items.length;
      return {
        pNum,
        ok,
        total,
        pct: total > 0 ? Math.round((ok / total) * 100) : 0,
      };
    })
    .filter((ps) => ps.total > 0);

  return (
    <div className="mt-6 rounded-3xl border border-border bg-surface p-6 sm:p-8 space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-border pb-4">
        <div>
          <p className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-[0.15em] text-forest">
            <Sparkles className="h-3.5 w-3.5 text-amber" />
            Progress of This Reading Test
          </p>
          <h2 className="mt-1 font-serif text-xl font-semibold text-ink sm:text-2xl">
            IELTS {moduleScope === "general" ? "General" : "Academic"} Reading Result
          </h2>
        </div>
        <div
          className={
            aiLoading
              ? "inline-flex rounded-full p-[2.5px] transition-all"
              : "inline-flex rounded-full"
          }
          style={
            aiLoading
              ? {
                  background: `conic-gradient(#e11d48 ${aiSweepPct}%, #ffe4e6 ${aiSweepPct}%)`,
                }
              : undefined
          }
        >
          <button
            type="button"
            disabled={aiLoading}
            aria-busy={aiLoading}
            onClick={onRequestAI}
            className="inline-flex items-center gap-1.5 rounded-full bg-forest px-5 py-2 text-xs font-bold text-white transition-colors hover:bg-forest-dark disabled:opacity-95"
          >
            {aiLoading ? (
              <RefreshCw className="h-3.5 w-3.5 animate-spin text-rose-300" />
            ) : (
              <Sparkles className="h-3.5 w-3.5 text-amber" />
            )}
            {aiLoading
              ? `Analyzing Mistakes... (${aiSecsLeft}s)`
              : result.ai_status === "completed"
                ? "AI Mistake Analysis Ready"
                : "Get AI Mistake Analysis"}
          </button>
        </div>
      </div>

      <div className="grid gap-6 md:grid-cols-[190px_1fr] items-center">
        <BandCircle
          value={result.estimated_band}
          max={9}
          label="Reading Band Score"
          sublabel={getReadingBandDescriptor(result.estimated_band)}
          denominatorLabel="/ 9.0"
        />

        <div className="space-y-4">
          <div className="grid gap-3 sm:grid-cols-3">
            <div className="rounded-2xl bg-cream/65 px-4 py-3">
              <p className="text-[10px] font-bold uppercase tracking-wider text-muted">
                Correct Answers
              </p>
              <p className="mt-1 text-sm font-bold text-forest">
                {result.score} / {result.total_questions}
              </p>
            </div>
            <div className="rounded-2xl bg-cream/65 px-4 py-3">
              <p className="text-[10px] font-bold uppercase tracking-wider text-muted">
                Wrong / Missed
              </p>
              <p className="mt-1 text-sm font-bold text-rose-700">
                {wrongCount} / {result.total_questions}
              </p>
            </div>
            <div className="rounded-2xl bg-cream/65 px-4 py-3">
              <p className="text-[10px] font-bold uppercase tracking-wider text-muted">
                Time Used
              </p>
              <p className="mt-1 text-sm font-bold text-ink">
                {timeSummary.minsUsed} / {timeSummary.budgetMins} min
              </p>
            </div>
          </div>

          <div className="space-y-3">
            <ProgressLine
              label="Correct Accuracy"
              valueLabel={`${result.score} / ${result.total_questions} (${correctPct}%)`}
              pct={correctPct}
              barColor="bg-amber-400"
              textColor="text-amber-700"
            />
            <ProgressLine
              label="Wrong / Unanswered"
              valueLabel={`${wrongCount} / ${result.total_questions} (${wrongPct}%)`}
              pct={wrongPct}
              barColor="bg-rose-600"
              textColor="text-rose-700"
            />
            <ProgressLine
              label={`Time Used (out of ${timeSummary.budgetMins} min)`}
              valueLabel={timeSummary.label}
              pct={timeSummary.pct}
              barColor="bg-amber"
              textColor="text-amber"
            />
          </div>
        </div>
      </div>

      {passageStats.length > 0 && (
        <div className="grid gap-3 border-t border-border pt-5 sm:grid-cols-3">
          {passageStats.map((ps) => (
            <div key={ps.pNum} className="rounded-2xl bg-cream/55 p-4">
              <ProgressLine
                label={`Passage ${ps.pNum}`}
                valueLabel={`${ps.ok} / ${ps.total} (${ps.pct}%)`}
                pct={ps.pct}
                barColor="bg-forest"
                textColor="text-forest"
              />
            </div>
          ))}
        </div>
      )}

      {aiError && (
        <p className="rounded-2xl bg-amber-50 px-4 py-3 text-xs font-medium text-amber-950">
          {aiError}
        </p>
      )}

      {result.ai_feedback && (
        <div className="rounded-2xl bg-cream/65 p-5 space-y-3 border-t border-border">
          <h3 className="text-xs font-bold uppercase tracking-wider text-forest">
            Gemini AI Mistake Analysis
          </h3>
          <p className="text-xs leading-relaxed text-ink">
            {result.ai_feedback.summary}
          </p>
          {result.ai_feedback.mistake_explanations.length > 0 && (
            <ul className="space-y-2 text-xs">
              {result.ai_feedback.mistake_explanations.map((m, idx) => (
                <li key={idx} className="rounded-xl bg-surface p-3">
                  <p className="font-bold text-ink">
                    Question {m.question_number}: {m.why_wrong}
                  </p>
                  <p className="mt-1 text-forest">Clue: {m.passage_clue}</p>
                  <p className="mt-0.5 text-muted">Tip: {m.tip}</p>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </div>
  );
}
