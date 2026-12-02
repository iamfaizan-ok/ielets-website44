"use client";

import { AlertTriangle, CheckCircle2, RefreshCw, Sparkles } from "lucide-react";
import type { WritingSubmitResponse } from "@/services/testBankService";

const STOP_WORDS = new Set([
  "the", "and", "that", "have", "for", "not", "with", "you", "this", "but",
  "his", "from", "they", "say", "her", "she", "will", "one", "all", "would",
  "there", "their", "what", "out", "about", "who", "get", "which", "when",
  "make", "can", "like", "time", "just", "him", "know", "take", "into",
  "year", "your", "good", "some", "could", "them", "see", "other", "than",
  "then", "now", "look", "only", "come", "its", "over", "think", "also",
  "back", "after", "use", "two", "how", "our", "work", "first", "well",
  "way", "even", "new", "want", "because", "any", "these", "give", "most",
  "are", "was", "were", "been", "has", "had", "more", "very", "such", "many",
  "much", "should", "must", "being", "where", "while", "both", "each",
]);

function countWords(text: string): number {
  const trimmed = text.trim();
  return trimmed ? trimmed.split(/\s+/).length : 0;
}

function getBandDescriptor(band: number): string {
  if (band >= 8.5) return "Very Good – Expert User";
  if (band >= 7.5) return "Very Good User";
  if (band >= 6.5) return "Competent – Good User";
  if (band >= 5.5) return "Modest – Competent User";
  return "Developing User";
}

function analyzeVocabulary(text: string): {
  cefr: string;
  cefrNote: string;
  repeated: Array<{ word: string; count: number }>;
} {
  const words = (text.toLowerCase().match(/[a-z]{4,}/g) || []).filter(
    (w) => !STOP_WORDS.has(w)
  );
  const counts = new Map<string, number>();
  for (const w of words) {
    counts.set(w, (counts.get(w) ?? 0) + 1);
  }
  const uniqueRatio = words.length > 0 ? counts.size / words.length : 0;
  const avgLen =
    words.length > 0
      ? words.reduce((sum, w) => sum + w.length, 0) / words.length
      : 0;

  let cefr = "B2 - Upper Intermediate";
  let cefrNote = "Solid core vocabulary; aim for more precise academic collocations.";
  if (uniqueRatio >= 0.62 && avgLen >= 6.2) {
    cefr = "C2 - Complex";
    cefrNote = "Continue to challenge and refine your language choices.";
  } else if (uniqueRatio >= 0.52 && avgLen >= 5.7) {
    cefr = "C1 - Advanced";
    cefrNote = "Strong lexical range; reduce repeated keywords with synonyms.";
  }

  const repeated = Array.from(counts.entries())
    .filter(([, c]) => c >= 3)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 10)
    .map(([word, count]) => ({ word, count }));

  return { cefr, cefrNote, repeated };
}

export function BandCircle({
  value,
  max = 9,
  label,
  sublabel,
  denominatorLabel = "±0.5",
}: {
  value: number | null;
  max?: number;
  label: string;
  sublabel?: string;
  denominatorLabel?: string;
}) {
  const radius = 40;
  const circumference = 2 * Math.PI * radius;
  const ratio = value === null ? 0 : Math.max(0, Math.min(1, value / max));
  const offset = circumference * (1 - ratio);

  return (
    <div className="flex flex-col items-center justify-center rounded-2xl bg-cream/70 px-5 py-5 text-center">
      <div className="relative flex h-24 w-24 items-center justify-center">
        <svg className="h-24 w-24 -rotate-90" viewBox="0 0 96 96" aria-hidden="true">
          <circle
            cx="48"
            cy="48"
            r={radius}
            fill="none"
            stroke="#e6e1d6"
            strokeWidth="7"
          />
          {value !== null && (
            <circle
              cx="48"
              cy="48"
              r={radius}
              fill="none"
              stroke="#c41e2e"
              strokeWidth="7"
              strokeLinecap="round"
              strokeDasharray={circumference}
              strokeDashoffset={offset}
            />
          )}
        </svg>
        <div className="absolute inset-0 flex flex-col items-center justify-center">
          <span className="font-serif text-2xl font-bold leading-none text-ink">
            {value === null ? "—" : max === 100 ? `${Math.round(value)}%` : value.toFixed(1)}
          </span>
          {value !== null && max === 9 && (
            <span className="mt-0.5 text-[10px] font-semibold text-muted">
              {denominatorLabel}
            </span>
          )}
        </div>
      </div>
      <p className="mt-2.5 text-xs font-bold text-forest">{label}</p>
      {sublabel && <p className="mt-0.5 text-[11px] text-muted">{sublabel}</p>}
    </div>
  );
}

export function WritingLiveProgress({
  task1Text,
  task2Text,
  secondsElapsed,
}: {
  task1Text: string;
  task2Text: string;
  secondsElapsed: number;
}) {
  const w1 = countWords(task1Text);
  const w2 = countWords(task2Text);
  const p1 = Math.min(100, Math.round((w1 / 150) * 100));
  const p2 = Math.min(100, Math.round((w2 / 250) * 100));
  const overallPct = Math.round((p1 + p2) / 2);
  const mins = Math.floor(secondsElapsed / 60);

  return (
    <div className="mt-5 rounded-3xl border border-border bg-surface p-5 sm:p-6">
      <div className="grid gap-5 sm:grid-cols-[auto_1fr] items-center">
        <BandCircle
          value={overallPct}
          max={100}
          label="Test Progress"
          sublabel={overallPct === 100 ? "Ready to submit" : "In progress"}
        />

        <div className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="font-serif text-lg font-semibold text-ink">
              Progress of This Test
            </h3>
            <span className="rounded-full bg-cream-dark px-3 py-1 text-[11px] font-semibold text-ink">
              Time Elapsed: {mins}m
            </span>
          </div>

          <div className="space-y-2.5">
            <div>
              <div className="flex justify-between text-xs font-semibold">
                <span className="text-ink">Task 1 Word Target</span>
                <span className={w1 >= 150 ? "text-forest" : "text-muted"}>
                  {w1} / 150 words ({p1}%)
                </span>
              </div>
              <div className="mt-1 h-2 overflow-hidden rounded-full bg-cream-dark">
                <div
                  className="h-full rounded-full bg-forest transition-all"
                  style={{ width: `${p1}%` }}
                />
              </div>
            </div>

            <div>
              <div className="flex justify-between text-xs font-semibold">
                <span className="text-ink">Task 2 Word Target</span>
                <span className={w2 >= 250 ? "text-forest" : "text-muted"}>
                  {w2} / 250 words ({p2}%)
                </span>
              </div>
              <div className="mt-1 h-2 overflow-hidden rounded-full bg-cream-dark">
                <div
                  className="h-full rounded-full bg-amber transition-all"
                  style={{ width: `${p2}%` }}
                />
              </div>
            </div>
          </div>

          <p className="text-[11px] text-muted">
            After submitting, your full IELTS Band Score circle, criteria breakdown,
            vocabulary repetition, and grammar feedback will appear here.
          </p>
        </div>
      </div>
    </div>
  );
}

export function WritingSubmissionProgress({
  result,
  retryingAI,
  onRetryAI,
}: {
  result: WritingSubmitResponse;
  retryingAI: boolean;
  onRetryAI: () => void;
}) {
  const combinedText = `${result.task1_response}\n${result.task2_response}`;
  const vocab = analyzeVocabulary(combinedText);
  const ai = result.ai_status === "completed" ? result.ai_feedback : null;

  const overallBand = ai ? ai.overall_estimated_band : null;
  const grammarMistakes = ai ? ai.key_corrections.length : null;

  const criteria: Array<{
    name: string;
    score: number | null;
    notes: string;
    tips: string;
  }> = ai
    ? [
        {
          name: "Task Response & Achievement",
          score: (ai.task1.task_achievement + ai.task2.task_response) / 2,
          notes: [...ai.task1.strengths, ...ai.task2.strengths].join(" "),
          tips: [...ai.task1.improvements, ...ai.task2.improvements].join(" "),
        },
        {
          name: "Coherence & Cohesion",
          score: (ai.task1.coherence_cohesion + ai.task2.coherence_cohesion) / 2,
          notes:
            "Paragraphing, overview clarity, and logical progression across Task 1 & Task 2.",
          tips: ai.task2.improvements[0] || "Maintain clear topic sentences.",
        },
        {
          name: "Lexical Resource",
          score: (ai.task1.lexical_resource + ai.task2.lexical_resource) / 2,
          notes: `Vocabulary Complexity: ${vocab.cefr}. ${vocab.cefrNote}`,
          tips:
            vocab.repeated.length > 0
              ? "Try using synonyms for your most repeated words."
              : "Good lexical variety with minimal repetition.",
        },
        {
          name: "Grammatical Range & Accuracy",
          score: (ai.task1.grammatical_range + ai.task2.grammatical_range) / 2,
          notes:
            grammarMistakes === 0
              ? "No major grammatical errors flagged in key corrections."
              : `${grammarMistakes} targeted grammar/phrasing improvement(s) identified below.`,
          tips: ai.task1.improvements[0] || "Mix complex clauses with accurate punctuation.",
        },
      ]
    : [
        {
          name: "Task Response & Achievement",
          score: null,
          notes: `Word targets: Task 1 (${result.task1_word_count}/150), Task 2 (${result.task2_word_count}/250). Compare your overview and arguments with the Band 8.5 sample answers below.`,
          tips: "",
        },
        {
          name: "Coherence & Cohesion",
          score: null,
          notes: "Review paragraph transitions and clear overview separation against the Band 8.5 model.",
          tips: "",
        },
        {
          name: "Lexical Resource",
          score: null,
          notes: `${vocab.cefr}. ${vocab.cefrNote}`,
          tips: "",
        },
        {
          name: "Grammatical Range & Accuracy",
          score: null,
          notes: "Compare sentence variety and complex clause accuracy alongside the Band 8.5 sample.",
          tips: "",
        },
      ];

  return (
    <div className="rounded-3xl border border-border bg-surface p-6 sm:p-8 space-y-6">
      {/* Header matching PRIME IELTS COLLEGE Report style */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border pb-4">
        <div>
          <p className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-[0.15em] text-forest">
            <Sparkles className="h-3.5 w-3.5 text-amber" />
            Progress in Writing Test
          </p>
          <h2 className="mt-1 font-serif text-xl font-semibold tracking-tight text-ink sm:text-2xl">
            {overallBand !== null ? "Your IELTS Writing Evaluation" : "Submission Saved & Local Analysis"}
          </h2>
        </div>
        <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-3 py-1 text-[11px] font-bold text-forest">
          <CheckCircle2 className="h-3.5 w-3.5" />
          Saved to History
        </span>
      </div>

      {/* Top Row: Compact Band Circle + 3 Summary Tiles */}
      <div className="grid gap-5 md:grid-cols-[190px_1fr] items-center">
        <BandCircle
          value={overallBand}
          max={9}
          label={overallBand !== null ? "Overall Band Score" : "AI Band Pending"}
          sublabel={
            overallBand !== null
              ? getBandDescriptor(overallBand)
              : "Use Retry AI or review Band 8.5 samples"
          }
        />

        <div className="space-y-3">
          <div className="grid gap-3 sm:grid-cols-3">
            <div className="rounded-2xl bg-cream/65 px-4 py-3">
              <p className="text-[10px] font-bold uppercase tracking-wider text-muted">
                Vocabulary Complexity
              </p>
              <p className="mt-1 text-sm font-bold text-forest">{vocab.cefr}</p>
            </div>
            <div className="rounded-2xl bg-cream/65 px-4 py-3">
              <p className="text-[10px] font-bold uppercase tracking-wider text-muted">
                Grammar Corrections
              </p>
              <p className="mt-1 text-sm font-bold text-ink">
                {grammarMistakes !== null ? grammarMistakes : "Pending AI"}
              </p>
            </div>
            <div className="rounded-2xl bg-cream/65 px-4 py-3">
              <p className="text-[10px] font-bold uppercase tracking-wider text-muted">
                Total Words Written
              </p>
              <p className="mt-1 text-sm font-bold text-ink">
                {result.task1_word_count + result.task2_word_count} words
              </p>
            </div>
          </div>

          <p className="text-[11px] text-muted">
            Estimated AI Practice Score — for study guidance only, not an official IELTS grade.
          </p>
        </div>
      </div>

      {/* AI Retry / Rate Limit Banner if Gemini didn't complete */}
      {result.ai_status === "rate_limited" && (
        <div className="flex items-start gap-2.5 rounded-2xl bg-amber-50 px-4 py-3 text-xs font-medium text-amber-950">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber" />
          <span>
            {result.ai_message ||
              "Daily limit of 5 AI evaluations per 24 hours reached. Showing local lexical & word-count analysis alongside Band 8.5 sample answers."}
          </span>
        </div>
      )}

      {(result.ai_status === "failed" || result.ai_status === "not_requested") && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-cream/70 px-4 py-3 text-xs text-ink">
          <span>
            {result.ai_message ||
              "Live Gemini examiner feedback is unavailable right now. Review the Band 8.5 sample answers below."}
          </span>
          <button
            type="button"
            disabled={retryingAI}
            onClick={onRetryAI}
            className="inline-flex items-center gap-1.5 rounded-full bg-forest px-4 py-1.5 text-xs font-bold text-white transition-colors hover:bg-forest-dark disabled:opacity-60"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${retryingAI ? "animate-spin" : ""}`} />
            {retryingAI ? "Retrying..." : "Retry AI Evaluation"}
          </button>
        </div>
      )}

      {/* 4 IELTS Criteria Breakdown with Progress Bars */}
      <div className="grid gap-4 border-t border-border pt-5 md:grid-cols-2">
        {criteria.map((c) => {
          const snapped = c.score !== null ? Math.round(c.score * 2) / 2 : null;
          const pct = snapped !== null ? Math.min(100, Math.round((snapped / 9) * 100)) : 0;
          return (
            <div key={c.name} className="rounded-2xl bg-cream/55 p-4">
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-sm font-bold text-ink">{c.name}</h3>
                <span className="rounded-full bg-forest px-2.5 py-0.5 text-xs font-bold text-white">
                  {snapped !== null ? snapped.toFixed(1) : "—"}
                </span>
              </div>
              <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-cream-dark">
                <div
                  className="h-full rounded-full bg-forest transition-all"
                  style={{ width: `${pct}%` }}
                />
              </div>
              <p className="mt-2.5 text-xs leading-relaxed text-ink">{c.notes}</p>
              {c.tips && (
                <p className="mt-1.5 text-[11px] leading-relaxed text-muted">
                  <strong>Tip:</strong> {c.tips}
                </p>
              )}
            </div>
          );
        })}
      </div>

      {/* Vocabulary Repetition */}
      {vocab.repeated.length > 0 && (
        <div className="border-t border-border pt-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-xs font-bold uppercase tracking-wider text-ink">
              Vocabulary Repetition
            </h3>
            <span className="text-[11px] text-muted">
              Try using synonyms for the words below
            </span>
          </div>
          <div className="mt-2.5 flex flex-wrap gap-2">
            {vocab.repeated.map((r) => (
              <span
                key={r.word}
                className="rounded-full bg-cream/70 px-3 py-1 text-xs font-medium text-ink"
              >
                {r.word}: <strong className="text-forest">{r.count}</strong>
              </span>
            ))}
          </div>
        </div>
      )}

      {/* Key Mistakes & Corrections */}
      {ai && ai.key_corrections.length > 0 && (
        <div className="border-t border-border pt-4">
          <h3 className="text-xs font-bold uppercase tracking-wider text-forest">
            Key Grammar &amp; Vocabulary Corrections
          </h3>
          <ul className="mt-2.5 space-y-2 text-xs">
            {ai.key_corrections.map((c, idx) => (
              <li
                key={idx}
                className="rounded-xl bg-cream/55 p-3"
              >
                <p className="text-rose-700 line-through">{c.original}</p>
                <p className="mt-0.5 font-semibold text-forest">{c.improved}</p>
                <p className="mt-1 text-muted">{c.reason}</p>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}

export function TaskMistakePanel({
  taskNumber,
  result,
}: {
  taskNumber: 1 | 2;
  result: WritingSubmitResponse;
}) {
  const ai = result.ai_status === "completed" ? result.ai_feedback : null;
  const responseText =
    taskNumber === 1 ? result.task1_response : result.task2_response;
  const sampleAnswer =
    taskNumber === 1 ? result.task1_sample_answer : result.task2_sample_answer;
  const wordCount =
    taskNumber === 1 ? result.task1_word_count : result.task2_word_count;
  const minWords = taskNumber === 1 ? 150 : 250;
  const vocab = analyzeVocabulary(responseText);

  const taskBand = ai
    ? taskNumber === 1
      ? ai.task1.estimated_band
      : ai.task2.estimated_band
    : null;
  const taskPercent =
    taskBand !== null
      ? Math.round((taskBand / 9) * 100)
      : Math.min(100, Math.round((wordCount / minWords) * 100));

  const criteriaRows = [
    {
      label:
        taskNumber === 1
          ? "1. Task Achievement"
          : "1. Task Response",
      desc:
        (ai
          ? taskNumber === 1
            ? ai.task1.task_achievement_feedback
            : ai.task2.task_response_feedback
          : "") ||
        (taskNumber === 1
          ? "Complete & relevant answer, clear overview, main trends, comparisons & accurate data."
          : "Complete & relevant answer, clear opinion, relevant reasons, examples & conclusion."),
      score: ai
        ? taskNumber === 1
          ? ai.task1.task_achievement
          : ai.task2.task_response
        : null,
    },
    {
      label: "2. Coherence & Cohesion",
      desc:
        (ai
          ? taskNumber === 1
            ? ai.task1.coherence_cohesion_feedback
            : ai.task2.coherence_cohesion_feedback
          : "") || "Paragraph structure, logical flow of ideas & linking words.",
      score: ai
        ? taskNumber === 1
          ? ai.task1.coherence_cohesion
          : ai.task2.coherence_cohesion
        : null,
    },
    {
      label: "3. Lexical Resource",
      desc:
        (ai
          ? taskNumber === 1
            ? ai.task1.lexical_resource_feedback
            : ai.task2.lexical_resource_feedback
          : "") ||
        `Vocabulary range, spelling, word selection & repetition (${vocab.cefr}).`,
      score: ai
        ? taskNumber === 1
          ? ai.task1.lexical_resource
          : ai.task2.lexical_resource
        : null,
    },
    {
      label: "4. Grammatical Range & Accuracy",
      desc:
        (ai
          ? taskNumber === 1
            ? ai.task1.grammatical_range_feedback
            : ai.task2.grammatical_range_feedback
          : "") ||
        "Grammar, tenses, articles, prepositions, sentence structure & punctuation.",
      score: ai
        ? taskNumber === 1
          ? ai.task1.grammatical_range
          : ai.task2.grammatical_range
        : null,
    },
  ];

  const taskTag = taskNumber === 1 ? "task1" : "task2";
  const taggedCorrections = ai
    ? ai.key_corrections.filter((c) => !c.task || c.task === taskTag)
    : [];
  const strengths = ai
    ? taskNumber === 1
      ? ai.task1.strengths
      : ai.task2.strengths
    : [];
  const improvements = ai
    ? taskNumber === 1
      ? ai.task1.improvements
      : ai.task2.improvements
    : [];

  return (
    <div className="mt-5 grid gap-5 border-t border-border pt-5 lg:grid-cols-2">
      {/* Left Side: Heading + Percentage + 4 Official IELTS Criteria */}
      <div className="rounded-2xl bg-cream/60 p-4 sm:p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-wider text-forest">
              Task {taskNumber} IELTS Assessment
            </p>
            <h3 className="font-serif text-lg font-semibold text-ink">
              Score &amp; Criteria Breakdown
            </h3>
          </div>
          <div className="rounded-2xl bg-forest px-3.5 py-1.5 text-right text-white">
            <p className="text-sm font-bold leading-tight">{taskPercent}%</p>
            <p className="text-[10px] opacity-85">
              {taskBand !== null ? `Band ${taskBand.toFixed(1)}` : `${wordCount}/${minWords} words`}
            </p>
          </div>
        </div>

        <div className="space-y-3">
          {criteriaRows.map((row) => {
            const pct =
              row.score !== null
                ? Math.min(100, Math.round((row.score / 9) * 100))
                : null;
            return (
              <div key={row.label} className="rounded-xl bg-surface p-3">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-bold text-ink">{row.label}</span>
                  <span className="text-xs font-bold text-forest">
                    {row.score !== null
                      ? `${pct}% · Band ${row.score.toFixed(1)}`
                      : "Pending AI"}
                  </span>
                </div>
                <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-cream-dark">
                  <div
                    className="h-full rounded-full bg-forest transition-all"
                    style={{ width: `${pct ?? 0}%` }}
                  />
                </div>
                <p className="mt-1.5 text-[11px] leading-relaxed text-muted">
                  {row.desc}
                </p>
              </div>
            );
          })}
        </div>
      </div>

      {/* Right Side: Mistakes, AI Improvements & Band 8.5 Sample */}
      <div className="space-y-4">
        <div className="rounded-2xl bg-cream/60 p-4 sm:p-5 space-y-3">
          <h4 className="text-xs font-bold uppercase tracking-wider text-forest">
            Task {taskNumber} Mistakes &amp; AI Feedback
          </h4>

          {taggedCorrections.length > 0 ? (
            <ul className="space-y-2 text-xs">
              {taggedCorrections.map((c, idx) => (
                <li key={idx} className="rounded-xl bg-surface p-3">
                  <p className="text-rose-700 line-through">{c.original}</p>
                  <p className="mt-0.5 font-semibold text-forest">{c.improved}</p>
                  <p className="mt-1 text-muted">{c.reason}</p>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-xs text-muted">
              {ai
                ? "No major sentence-level errors flagged for this task."
                : "AI mistakes will appear once Gemini evaluates this submission (check Retry AI Evaluation below)."}
            </p>
          )}

          {(strengths.length > 0 || improvements.length > 0) && (
            <div className="grid gap-2.5 pt-1 sm:grid-cols-2 text-xs">
              {strengths.length > 0 && (
                <div className="rounded-xl bg-emerald-50/70 p-3">
                  <p className="font-bold text-forest">Strengths</p>
                  <ul className="mt-1 list-disc pl-4 space-y-0.5 text-ink">
                    {strengths.map((s, i) => (
                      <li key={i}>{s}</li>
                    ))}
                  </ul>
                </div>
              )}
              {improvements.length > 0 && (
                <div className="rounded-xl bg-amber-50/80 p-3">
                  <p className="font-bold text-amber-900">To Improve</p>
                  <ul className="mt-1 list-disc pl-4 space-y-0.5 text-ink">
                    {improvements.map((imp, i) => (
                      <li key={i}>{imp}</li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          )}

          {vocab.repeated.length > 0 && (
            <div className="pt-1">
              <p className="text-[11px] font-semibold text-muted">
                Repeated words in Task {taskNumber}:{" "}
                <span className="text-ink">
                  {vocab.repeated
                    .slice(0, 6)
                    .map((r) => `${r.word} (${r.count})`)
                    .join(", ")}
                </span>
              </p>
            </div>
          )}
        </div>

        <div className="rounded-2xl border border-emerald-200 bg-emerald-50/40 p-4 sm:p-5">
          <h4 className="font-serif text-base font-semibold text-forest">
            Band 8.5 Model Sample Answer (Task {taskNumber})
          </h4>
          <p className="mt-2 whitespace-pre-line text-xs leading-relaxed text-ink">
            {sampleAnswer || "No sample answer provided."}
          </p>
        </div>
      </div>
    </div>
  );
}
