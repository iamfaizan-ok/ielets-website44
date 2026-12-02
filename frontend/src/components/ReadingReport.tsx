"use client";

import { useEffect, useMemo, useState } from "react";
import { BarChart3 } from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import { getAccessToken } from "@/lib/apiClient";
import { formatSecondsMmSs } from "@/lib/performanceData";
import {
  fetchMyReadingSubmissions,
  type ReadingHistoryResponse,
} from "@/services/testBankService";

type ReportPeriod = "day" | "week" | "month";

const PERIODS: { id: ReportPeriod; label: string }[] = [
  { id: "day", label: "Day by Day" },
  { id: "week", label: "Week by Week" },
  { id: "month", label: "Month by Month" },
];

function bucketLabel(iso: string, period: ReportPeriod): string {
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

export function ReadingReport({
  latestAccuracy = null,
}: {
  latestAccuracy?: number | null;
}) {
  const { user } = useAuth();
  const [period, setPeriod] = useState<ReportPeriod>("day");
  const [history, setHistory] = useState<ReadingHistoryResponse | null>(null);

  useEffect(() => {
    if (!user?.id || !getAccessToken()) return;
    let active = true;
    fetchMyReadingSubmissions()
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

  const avgAccuracy = useMemo(() => {
    if (latestAccuracy !== null) return latestAccuracy;
    if (submissions.length === 0) return null;
    const totalPct = submissions.reduce((sum, s) => {
      const totalQ = s.total_questions > 0 ? s.total_questions : 40;
      return sum + (s.score / totalQ) * 100;
    }, 0);
    return Math.round(totalPct / submissions.length);
  }, [submissions, latestAccuracy]);

  const avgPace = useMemo(() => {
    const withTime = submissions.filter((s) => s.time_spent_seconds > 0);
    if (withTime.length === 0) return null;
    const avgSec = Math.round(
      withTime.reduce((sum, s) => sum + s.time_spent_seconds, 0) / withTime.length
    );
    return formatSecondsMmSs(avgSec);
  }, [submissions]);

  const points = useMemo(() => {
    const groups = new Map<string, { sumPct: number; count: number }>();
    const ordered = [...submissions].sort(
      (a, b) => new Date(a.created_at).getTime() - new Date(b.created_at).getTime()
    );
    for (const s of ordered) {
      const label = bucketLabel(s.created_at, period);
      const totalQ = s.total_questions > 0 ? s.total_questions : 40;
      const pct = Math.round((s.score / totalQ) * 100);
      const prev = groups.get(label) ?? { sumPct: 0, count: 0 };
      groups.set(label, { sumPct: prev.sumPct + pct, count: prev.count + 1 });
    }
    return Array.from(groups.entries())
      .slice(-7)
      .map(([label, g]) => ({
        label,
        accuracy: Math.round(g.sumPct / g.count),
      }));
  }, [submissions, period]);

  const recentSubmissions = useMemo(
    () => submissions.slice(0, 4),
    [submissions]
  );

  return (
    <section
      id="reading-report"
      className="site-container pb-14 sm:px-6 lg:px-10 xl:px-12"
    >
      <div className="rounded-3xl border border-border bg-surface p-6 sm:p-8">
        <div className="flex flex-col justify-between gap-4 border-b border-border pb-5 sm:flex-row sm:items-center">
          <div>
            <p className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-[0.15em] text-forest">
              <BarChart3 className="h-3.5 w-3.5" />
              Reading Performance Report
            </p>
            <h2 className="mt-1 font-serif text-2xl font-semibold tracking-tight text-ink sm:text-3xl">
              Track Your Reading Progress
            </h2>
          </div>

          {/* Day / Week / Month Switcher */}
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

        {/* Summary KPI Strip */}
        <div className="mt-6 grid grid-cols-2 gap-4 lg:grid-cols-4">
          <div className="rounded-2xl border border-border bg-cream/60 p-4">
            <p className="text-xs text-muted">Reading Band</p>
            <p className="mt-1 font-serif text-2xl font-semibold text-forest">
              {visibleHistory?.average_overall_band !== null &&
              visibleHistory?.average_overall_band !== undefined
                ? visibleHistory.average_overall_band.toFixed(1)
                : "—"}
            </p>
          </div>
          <div className="rounded-2xl border border-border bg-cream/60 p-4">
            <p className="text-xs text-muted">Accuracy</p>
            <p className="mt-1 font-serif text-2xl font-semibold text-ink">
              {avgAccuracy !== null ? `${avgAccuracy}%` : "—"}
            </p>
          </div>
          <div className="rounded-2xl border border-border bg-cream/60 p-4">
            <p className="text-xs text-muted">Avg Pace</p>
            <p className="mt-1 font-serif text-2xl font-semibold text-ink">
              {avgPace ?? "—"}
            </p>
          </div>
          <div className="rounded-2xl border border-border bg-cream/60 p-4">
            <p className="text-xs text-muted">Completed</p>
            <p className="mt-1 font-serif text-2xl font-semibold text-amber">
              {visibleHistory?.total_completed ?? 0}
            </p>
          </div>
        </div>

        {/* Chart + Recent Reading Results */}
        <div className="mt-6 grid gap-6 lg:grid-cols-12">
          <div className="lg:col-span-7 rounded-2xl border border-border bg-cream/40 p-5">
            <p className="text-xs font-semibold uppercase tracking-wider text-muted">
              Accuracy Trend ({PERIODS.find((p) => p.id === period)?.label})
            </p>
            {points.length === 0 ? (
              <div className="mt-5 flex h-44 items-center justify-center rounded-xl border border-dashed border-border bg-surface/60 px-4 text-center text-xs text-muted">
                No Reading submissions yet. Complete a Reading test to see your
                live accuracy trend.
              </div>
            ) : (
              <div className="mt-5 flex h-44 items-end justify-between gap-3">
                {points.map((pt) => (
                  <div
                    key={pt.label}
                    className="flex flex-1 flex-col items-center gap-2 h-full justify-end"
                  >
                    <span className="text-[11px] font-bold text-forest">
                      {pt.accuracy}%
                    </span>
                    <div className="w-full max-w-10 rounded-t-xl bg-cream-dark h-32 flex items-end overflow-hidden">
                      <div
                        style={{ height: `${pt.accuracy}%` }}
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
              Recent Reading Results
            </p>
            {recentSubmissions.length === 0 ? (
              <div className="mt-4 flex h-40 items-center justify-center rounded-xl border border-dashed border-border bg-surface/60 px-4 text-center text-xs text-muted">
                Your real submission scores will appear here once you complete a
                test.
              </div>
            ) : (
              <div className="mt-4 space-y-3.5">
                {recentSubmissions.map((sub) => {
                  const totalQ = sub.total_questions > 0 ? sub.total_questions : 40;
                  const pct = Math.round((sub.score / totalQ) * 100);
                  return (
                    <div key={sub.id}>
                      <div className="flex items-center justify-between gap-2 text-xs font-semibold text-ink">
                        <span className="truncate">{sub.reading_test_title}</span>
                        <span className="shrink-0 text-forest">
                          Band {Number(sub.estimated_band).toFixed(1)} · {pct}%
                        </span>
                      </div>
                      <div className="mt-1.5 h-2 w-full rounded-full bg-cream-dark overflow-hidden">
                        <div
                          style={{ width: `${pct}%` }}
                          className="h-full rounded-full bg-amber"
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
