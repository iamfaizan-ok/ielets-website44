"use client";

import { useEffect, useMemo, useState } from "react";
import { BarChart3 } from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import { getAccessToken } from "@/lib/apiClient";
import {
  fetchMyWritingSubmissions,
  type WritingHistoryResponse,
} from "@/services/testBankService";

type WritingReportPeriod = "day" | "week" | "month";

const PERIODS: { id: WritingReportPeriod; label: string }[] = [
  { id: "day", label: "Day by Day" },
  { id: "week", label: "Week by Week" },
  { id: "month", label: "Month by Month" },
];

function bucketLabel(iso: string, period: WritingReportPeriod): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso.slice(0, 10);
  if (period === "month") {
    return d.toLocaleDateString("en-US", { month: "short", year: "2-digit" });
  }
  if (period === "week") {
    const day = d.getUTCDay();
    const diff = (day + 6) % 7;
    const mon = new Date(d.getTime() - diff * 86_400_000);
    return `Wk ${mon.toLocaleDateString("en-US", { month: "short", day: "numeric" })}`;
  }
  return d.toLocaleDateString("en-US", { month: "short", day: "numeric" });
}

export function WritingReport() {
  const { user } = useAuth();
  const [period, setPeriod] = useState<WritingReportPeriod>("day");
  const [history, setHistory] = useState<WritingHistoryResponse | null>(null);

  useEffect(() => {
    if (!user?.id || !getAccessToken()) return;
    let active = true;
    fetchMyWritingSubmissions()
      .then((res) => {
        if (active) setHistory(res);
      })
      .catch(() => {
        if (active) setHistory(null);
      });
    return () => {
      active = false;
    };
  }, [user?.id]);

  const visibleHistory = user?.id ? history : null;
  const submissions = useMemo(
    () => visibleHistory?.submissions ?? [],
    [visibleHistory]
  );

  const avgWords = useMemo(() => {
    if (submissions.length === 0) return null;
    const total = submissions.reduce(
      (sum, s) => sum + (s.task1_word_count || 0) + (s.task2_word_count || 0),
      0
    );
    return Math.round(total / submissions.length);
  }, [submissions]);

  const aiScoredCount = useMemo(
    () =>
      submissions.filter(
        (s) =>
          s.ai_status === "completed" &&
          s.ai_feedback?.overall_estimated_band !== undefined
      ).length,
    [submissions]
  );

  const points = useMemo(() => {
    const groups = new Map<string, { sumBand: number; count: number }>();
    const ordered = [...submissions].sort(
      (a, b) => new Date(a.created_at).getTime() - new Date(b.created_at).getTime()
    );
    for (const s of ordered) {
      const band = Number(s.ai_feedback?.overall_estimated_band);
      if (!Number.isFinite(band) || band <= 0) continue;
      const label = bucketLabel(s.created_at, period);
      const prev = groups.get(label) ?? { sumBand: 0, count: 0 };
      groups.set(label, { sumBand: prev.sumBand + band, count: prev.count + 1 });
    }
    return Array.from(groups.entries())
      .slice(-7)
      .map(([label, g]) => {
        const avg = g.sumBand / g.count;
        return {
          label,
          band: Number(avg.toFixed(1)),
          pct: Math.min(100, Math.round((avg / 9) * 100)),
        };
      });
  }, [submissions, period]);

  const criteriaStats = useMemo(() => {
    const sums = { tr: 0, cc: 0, lr: 0, gra: 0, count: 0 };
    for (const s of submissions) {
      const fb = s.ai_feedback;
      if (!fb) continue;
      const items = [fb.task1, fb.task2].filter(Boolean);
      for (const task of items) {
        if (!task) continue;
        const tr = Number(
          "task_achievement" in task ? task.task_achievement : task.task_response
        );
        const cc = Number(task.coherence_cohesion);
        const lr = Number(task.lexical_resource);
        const gra = Number(task.grammatical_range);
        if (
          Number.isFinite(tr) &&
          Number.isFinite(cc) &&
          Number.isFinite(lr) &&
          Number.isFinite(gra)
        ) {
          sums.tr += tr;
          sums.cc += cc;
          sums.lr += lr;
          sums.gra += gra;
          sums.count += 1;
        }
      }
    }
    if (sums.count === 0) return [];
    const toRow = (label: string, total: number) => {
      const band = Number((total / sums.count).toFixed(1));
      return { label, band, pct: Math.min(100, Math.round((band / 9) * 100)) };
    };
    return [
      toRow("Task Achievement / Response", sums.tr),
      toRow("Coherence & Cohesion", sums.cc),
      toRow("Lexical Resource", sums.lr),
      toRow("Grammatical Range & Accuracy", sums.gra),
    ];
  }, [submissions]);

  return (
    <section
      id="writing-report"
      className="site-container pb-14 sm:px-6 lg:px-10 xl:px-12"
    >
      <div className="rounded-3xl border border-border bg-surface p-6 sm:p-8">
        <div className="flex flex-col justify-between gap-4 border-b border-border pb-5 sm:flex-row sm:items-center">
          <div>
            <p className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-[0.15em] text-forest">
              <BarChart3 className="h-3.5 w-3.5" />
              Progress in Writing Test
            </p>
            <h2 className="mt-1 font-serif text-2xl font-semibold tracking-tight text-ink sm:text-3xl">
              Your Writing Performance
            </h2>
          </div>

          <div className="inline-flex rounded-full border border-border bg-cream p-1 self-start sm:self-auto">
            {PERIODS.map((p) => (
              <button
                key={p.id}
                type="button"
                onClick={() => setPeriod(p.id)}
                className={`rounded-full px-3.5 py-1.5 text-xs font-semibold transition-colors ${
                  period === p.id
                    ? "bg-forest text-white"
                    : "text-muted hover:text-ink"
                }`}
              >
                {p.label}
              </button>
            ))}
          </div>
        </div>

        <div className="mt-6 grid grid-cols-2 gap-4 lg:grid-cols-4">
          <div className="rounded-2xl border border-border bg-cream/60 p-4">
            <p className="text-xs text-muted">Writing Band</p>
            <p className="mt-1 font-serif text-2xl font-semibold text-forest">
              {visibleHistory?.average_overall_band !== null &&
              visibleHistory?.average_overall_band !== undefined
                ? visibleHistory.average_overall_band.toFixed(1)
                : "—"}
            </p>
          </div>
          <div className="rounded-2xl border border-border bg-cream/60 p-4">
            <p className="text-xs text-muted">Avg Word Count</p>
            <p className="mt-1 font-serif text-2xl font-semibold text-ink">
              {avgWords !== null ? avgWords : "—"}
            </p>
          </div>
          <div className="rounded-2xl border border-border bg-cream/60 p-4">
            <p className="text-xs text-muted">AI Evaluated</p>
            <p className="mt-1 font-serif text-2xl font-semibold text-ink">
              {aiScoredCount} / {visibleHistory?.total_completed ?? 0}
            </p>
          </div>
          <div className="rounded-2xl border border-border bg-cream/60 p-4">
            <p className="text-xs text-muted">Tests Completed</p>
            <p className="mt-1 font-serif text-2xl font-semibold text-amber">
              {visibleHistory?.total_completed ?? 0}
            </p>
          </div>
        </div>

        <div className="mt-6 grid gap-6 lg:grid-cols-12">
          <div className="lg:col-span-7 rounded-2xl border border-border bg-cream/40 p-5">
            <p className="text-xs font-semibold uppercase tracking-wider text-muted">
              Writing Score Trend ({PERIODS.find((p) => p.id === period)?.label})
            </p>
            {points.length === 0 ? (
              <div className="mt-5 flex h-44 items-center justify-center rounded-xl border border-dashed border-border bg-surface/60 px-4 text-center text-xs text-muted">
                No AI-scored Writing submissions yet. Complete a Writing test to
                see your live band trend.
              </div>
            ) : (
              <div className="mt-5 flex h-44 items-end justify-between gap-3">
                {points.map((pt) => (
                  <div
                    key={pt.label}
                    className="flex flex-1 flex-col items-center gap-2 h-full justify-end"
                  >
                    <span className="text-[11px] font-bold text-forest">
                      {pt.band.toFixed(1)}
                    </span>
                    <div className="w-full max-w-10 rounded-t-xl bg-cream-dark h-32 flex items-end overflow-hidden">
                      <div
                        style={{ height: `${pt.pct}%` }}
                        className="w-full rounded-t-xl bg-forest transition-all duration-300"
                      />
                    </div>
                    <span className="text-[11px] font-medium text-muted">
                      {pt.label}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="lg:col-span-5 rounded-2xl border border-border bg-cream/40 p-5">
            <p className="text-xs font-semibold uppercase tracking-wider text-muted">
              Examiner Criteria Breakdown
            </p>
            {criteriaStats.length === 0 ? (
              <div className="mt-4 flex h-40 items-center justify-center rounded-xl border border-dashed border-border bg-surface/60 px-4 text-center text-xs text-muted">
                Criteria averages will appear here once your Writing submissions
                are AI-evaluated.
              </div>
            ) : (
              <div className="mt-4 space-y-4">
                {criteriaStats.map((stat) => (
                  <div key={stat.label}>
                    <div className="flex items-center justify-between text-xs font-semibold text-ink">
                      <span>{stat.label}</span>
                      <span className="text-forest">Band {stat.band.toFixed(1)}</span>
                    </div>
                    <div className="mt-1.5 h-2 w-full rounded-full bg-cream-dark overflow-hidden">
                      <div
                        style={{ width: `${stat.pct}%` }}
                        className="h-full rounded-full bg-amber"
                      />
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
