"use client";

import { useEffect, useMemo, useState } from "react";
import {
  BookOpen,
  Check,
  Clock,
  Headphones,
  Info,
  Mic,
  PenLine,
  TrendingUp,
} from "lucide-react";
import {
  buildPerformanceDataset,
  buildWeeklyPracticeGrid,
  formatSecondsMmSs,
  MODULE_META,
  MODULE_ORDER,
  type BreakdownBar,
  type DateRangeKey,
  type ModuleSeries,
  type PerformanceModule,
  type WeekOffset,
} from "@/lib/performanceData";
import { fetchUserAnalytics, type UserAnalytics } from "@/services/ieltsService";
import {
  fetchMyReadingSubmissions,
  fetchMyWritingSubmissions,
  type ReadingHistoryResponse,
  type WritingHistoryResponse,
} from "@/services/testBankService";

type GraphTab = "progress" | "score" | "time";

const TAB_ITEMS: Array<{ id: GraphTab; label: string }> = [
  { id: "progress", label: "Progress Graph" },
  { id: "score", label: "Score Graph" },
  { id: "time", label: "Time Graph" },
];

const RANGE_OPTIONS: Array<{ value: DateRangeKey; label: string }> = [
  { value: "7d", label: "Last 7 days" },
  { value: "30d", label: "Last 30 days" },
  { value: "90d", label: "Last 90 days" },
  { value: "all", label: "All time" },
];

const MODULE_ICONS: Record<PerformanceModule, typeof BookOpen> = {
  listening: Headphones,
  reading: BookOpen,
  writing: PenLine,
  speaking: Mic,
};

function smoothPath(pts: Array<{ x: number; y: number }>): string {
  if (pts.length === 0) return "";
  if (pts.length === 1) return `M ${pts[0].x} ${pts[0].y}`;
  let d = `M ${pts[0].x} ${pts[0].y}`;
  for (let i = 0; i < pts.length - 1; i++) {
    const p0 = pts[i];
    const p1 = pts[i + 1];
    const cx = (p0.x + p1.x) / 2;
    d += ` C ${cx} ${p0.y}, ${cx} ${p1.y}, ${p1.x} ${p1.y}`;
  }
  return d;
}

function ProgressLineChart({
  dates,
  series,
  hiddenModules,
}: {
  dates: string[];
  series: ModuleSeries[];
  hiddenModules: Set<PerformanceModule>;
}) {
  const [hover, setHover] = useState<{
    x: number;
    y: number;
    label: string;
    moduleLabel: string;
    band: number;
    color: string;
  } | null>(null);

  const visibleSeries = series.filter((s) => !hiddenModules.has(s.module));
  const width = 820;
  const height = 280;
  const padL = 38;
  const padR = 24;
  const padT = 20;
  const padB = 34;
  const plotW = width - padL - padR;
  const plotH = height - padT - padB;

  const xForIndex = (idx: number) => {
    if (dates.length <= 1) return padL + plotW / 2;
    return padL + (idx / (dates.length - 1)) * plotW;
  };
  const yForBand = (band: number) =>
    padT + plotH - (Math.min(9, Math.max(0, band)) / 9) * plotH;

  if (dates.length === 0) {
    return (
      <div className="relative w-full overflow-x-auto">
        <svg
          viewBox={`0 0 ${width} ${height}`}
          className="w-full min-w-[540px] h-auto opacity-65"
          role="img"
          aria-label="Empty IELTS Band Progress Line Chart"
        >
          {[0, 1, 2, 3, 4, 5, 6, 7, 8, 9].map((tick) => {
            const y = yForBand(tick);
            return (
              <g key={tick}>
                <line
                  x1={padL}
                  y1={y}
                  x2={width - padR}
                  y2={y}
                  stroke="#E2E8F0"
                  strokeDasharray={tick === 0 ? undefined : "3 3"}
                />
                <text
                  x={padL - 10}
                  y={y + 4}
                  textAnchor="end"
                  fontSize="11"
                  fill="#64748B"
                >
                  {tick}
                </text>
              </g>
            );
          })}
        </svg>
        <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
          <span className="rounded-full border border-border bg-surface/95 px-4 py-2 text-xs font-semibold text-muted shadow-2xs">
            No scored submissions in this date range yet. Complete a Reading or Writing test to plot your curve.
          </span>
        </div>
      </div>
    );
  }

  const labelStep = Math.max(1, Math.ceil(dates.length / 10));

  return (
    <div className="relative w-full overflow-x-auto">
      <svg
        viewBox={`0 0 ${width} ${height}`}
        className="w-full min-w-[540px] h-auto"
        role="img"
        aria-label="IELTS Band Progress Line Chart"
      >
        {[0, 1, 2, 3, 4, 5, 6, 7, 8, 9].map((tick) => {
          const y = yForBand(tick);
          return (
            <g key={tick}>
              <line
                x1={padL}
                y1={y}
                x2={width - padR}
                y2={y}
                stroke="#E2E8F0"
                strokeDasharray={tick === 0 ? undefined : "3 3"}
              />
              <text
                x={padL - 10}
                y={y + 4}
                textAnchor="end"
                fontSize="11"
                fill="#64748B"
              >
                {tick}
              </text>
            </g>
          );
        })}

        {dates.map((d, idx) => {
          if (idx % labelStep !== 0 && idx !== dates.length - 1) return null;
          const x = xForIndex(idx);
          const lbl = new Date(`${d}T00:00:00Z`).toLocaleDateString("en-US", {
            month: "short",
            day: "numeric",
            timeZone: "UTC",
          });
          return (
            <text
              key={d}
              x={x}
              y={height - 10}
              textAnchor="middle"
              fontSize="11"
              fill="#64748B"
            >
              {lbl}
            </text>
          );
        })}

        {visibleSeries.map((s) => {
          const coords = s.points.map((pt) => {
            const idx = dates.indexOf(pt.date);
            return {
              x: xForIndex(idx >= 0 ? idx : 0),
              y: yForBand(pt.band),
              ...pt,
            };
          });
          const path = smoothPath(coords);
          const isDashed = s.module === "listening" || s.module === "reading";
          return (
            <g key={s.module}>
              {coords.length > 1 && (
                <path
                  d={path}
                  fill="none"
                  stroke={s.color}
                  strokeWidth="2.5"
                  strokeDasharray={isDashed ? "5 4" : undefined}
                />
              )}
              {coords.map((pt) => (
                <circle
                  key={`${s.module}-${pt.date}`}
                  cx={pt.x}
                  cy={pt.y}
                  r="5"
                  fill={s.color}
                  stroke="#FFFFFF"
                  strokeWidth="2"
                  className="cursor-pointer transition-transform hover:scale-125"
                  onMouseEnter={() =>
                    setHover({
                      x: pt.x,
                      y: pt.y,
                      label: pt.label,
                      moduleLabel: s.label,
                      band: pt.band,
                      color: s.color,
                    })
                  }
                  onMouseLeave={() => setHover(null)}
                />
              ))}
            </g>
          );
        })}

        {hover && (
          <g transform={`translate(${Math.min(width - 150, Math.max(padL, hover.x - 65))}, ${Math.max(8, hover.y - 48)})`}>
            <rect
              width="130"
              height="38"
              rx="8"
              fill="#0F172A"
              fillOpacity="0.94"
            />
            <text x="10" y="16" fontSize="11" fontWeight="700" fill="#FFFFFF">
              {hover.moduleLabel} · Band {hover.band}
            </text>
            <text x="10" y="30" fontSize="10" fill="#CBD5E1">
              {hover.label}
            </text>
          </g>
        )}
      </svg>
    </div>
  );
}

function VerticalBarChart({
  bars,
  mode,
}: {
  bars: BreakdownBar[];
  mode: "score" | "time";
}) {
  const width = 620;
  const height = 270;
  const padL = 52;
  const padR = 20;
  const padT = 24;
  const padB = 34;
  const plotW = width - padL - padR;
  const plotH = height - padT - padB;

  const maxVal =
    mode === "score"
      ? 9
      : Math.max(60, ...bars.map((b) => b.seconds));

  const slotW = plotW / Math.max(1, bars.length);
  const barW = Math.min(28, slotW * 0.48);

  const yTicks =
    mode === "score"
      ? [0, 3, 6, 9]
      : [0, Math.round(maxVal / 3), Math.round((maxVal * 2) / 3), maxVal];

  return (
    <div className="w-full overflow-x-auto">
      <svg
        viewBox={`0 0 ${width} ${height}`}
        className="w-full min-w-[460px] h-auto"
        role="img"
        aria-label={mode === "score" ? "Score Bar Chart" : "Time Bar Chart"}
      >
        {yTicks.map((tick) => {
          const y = padT + plotH - (tick / maxVal) * plotH;
          return (
            <g key={tick}>
              <line
                x1={padL}
                y1={y}
                x2={width - padR}
                y2={y}
                stroke="#E2E8F0"
                strokeDasharray={tick === 0 ? undefined : "3 3"}
              />
              <text
                x={padL - 8}
                y={y + 4}
                textAnchor="end"
                fontSize="11"
                fill="#64748B"
              >
                {mode === "score" ? tick : formatSecondsMmSs(tick)}
              </text>
            </g>
          );
        })}

        {bars.map((bar, idx) => {
          const val = mode === "score" ? (bar.band ?? 0) : bar.seconds;
          const barH = val > 0 ? Math.max(6, (val / maxVal) * plotH) : 0;
          const x = padL + idx * slotW + (slotW - barW) / 2;
          const y = padT + plotH - barH;
          const color = MODULE_META[bar.module].color;
          const valueLabel =
            mode === "score"
              ? bar.band !== null
                ? String(bar.band)
                : ""
              : bar.seconds > 0
                ? formatSecondsMmSs(bar.seconds)
                : "";
          return (
            <g key={bar.key}>
              {barH > 0 && (
                <>
                  <rect
                    x={x}
                    y={y}
                    width={barW}
                    height={barH}
                    rx={barW / 2}
                    fill={color}
                  />
                  <text
                    x={x + barW / 2}
                    y={y - 6}
                    textAnchor="middle"
                    fontSize="11"
                    fontWeight="600"
                    fill="#0F172A"
                  >
                    {valueLabel}
                  </text>
                </>
              )}
              <text
                x={x + barW / 2}
                y={height - 10}
                textAnchor="middle"
                fontSize="11"
                fill="#475569"
              >
                {bar.label}
              </text>
            </g>
          );
        })}
      </svg>
    </div>
  );
}

function ArcGauge({
  value,
  max,
  displayText,
  subText,
}: {
  value: number;
  max: number;
  displayText: string;
  subText?: string;
}) {
  const ratio = Math.min(1, Math.max(0, max > 0 ? value / max : 0));
  const radius = 52;
  const arcLen = Math.PI * radius;
  const offset = arcLen * (1 - ratio);

  return (
    <div className="flex flex-col items-center">
      <svg width="144" height="86" viewBox="0 0 144 86" aria-hidden="true">
        <path
          d="M 20 74 A 52 52 0 0 1 124 74"
          fill="none"
          stroke="#E2E8F0"
          strokeWidth="9"
          strokeLinecap="round"
        />
        {ratio > 0 && (
          <path
            d="M 20 74 A 52 52 0 0 1 124 74"
            fill="none"
            stroke="#C41E2E"
            strokeWidth="9"
            strokeLinecap="round"
            strokeDasharray={arcLen}
            strokeDashoffset={offset}
          />
        )}
      </svg>
      <div className="-mt-8 text-center">
        <p className="text-2xl font-bold text-ink">{displayText}</p>
        {subText && <p className="text-xs text-muted">{subText}</p>}
      </div>
    </div>
  );
}

const WEEK_OPTIONS: Array<{ offset: WeekOffset; label: string }> = [
  { offset: 0, label: "This Week" },
  { offset: 1, label: "Last Week" },
  { offset: 2, label: "2 Weeks Ago" },
];

export function PerformanceDashboard() {
  const [tab, setTab] = useState<GraphTab>("progress");
  const [range, setRange] = useState<DateRangeKey>("30d");
  const [hiddenModules, setHiddenModules] = useState<Set<PerformanceModule>>(
    () => new Set()
  );
  const [selectedScoreModule, setSelectedScoreModule] =
    useState<PerformanceModule>("reading");
  const [trackModule, setTrackModule] = useState<PerformanceModule>("reading");
  const [weekOffset, setWeekOffset] = useState<WeekOffset>(0);

  const [reading, setReading] = useState<ReadingHistoryResponse | null>(null);
  const [writing, setWriting] = useState<WritingHistoryResponse | null>(null);
  const [analytics, setAnalytics] = useState<UserAnalytics | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    Promise.allSettled([
      fetchMyReadingSubmissions(),
      fetchMyWritingSubmissions(),
      fetchUserAnalytics(),
    ])
      .then(([r, w, a]) => {
        if (!active) return;
        if (r.status === "fulfilled") setReading(r.value);
        if (w.status === "fulfilled") setWriting(w.value);
        if (a.status === "fulfilled") setAnalytics(a.value);
        if (
          r.status === "rejected" &&
          w.status === "rejected" &&
          a.status === "rejected"
        ) {
          setError("Could not load your performance data. Please try again.");
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const dataset = useMemo(
    () => buildPerformanceDataset({ reading, writing, analytics, range }),
    [reading, writing, analytics, range]
  );
  const fourWeekRows = useMemo(
    () =>
      ([3, 2, 1, 0] as const).map((offset, idx) => ({
        label: `W${idx + 1}`,
        offset,
        ...buildWeeklyPracticeGrid({
          reading,
          writing,
          analytics,
          module: trackModule,
          weekOffset: offset,
        }),
      })),
    [reading, writing, analytics, trackModule]
  );
  const activeWeekRow =
    fourWeekRows.find((r) => r.offset === weekOffset) ?? fourWeekRows[3];

  function toggleModule(mod: PerformanceModule) {
    setHiddenModules((prev) => {
      const next = new Set(prev);
      if (next.has(mod)) {
        next.delete(mod);
      } else {
        next.add(mod);
      }
      return next;
    });
  }

  const visibleBars = dataset.breakdownBars.filter(
    (b) => !hiddenModules.has(b.module)
  );
  const activeScoreStat = dataset.moduleStats[selectedScoreModule];

  return (
    <section className="site-container py-4 md:py-5">
      <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-[0.16em] text-forest">
            <TrendingUp className="h-3.5 w-3.5" />
            Personal Performance Analytics
          </p>
          <h1 className="mt-1.5 font-serif text-3xl font-semibold tracking-tight text-ink sm:text-4xl">
            Performance &amp; Progress
          </h1>
        </div>
      </div>

      <div className="rounded-3xl border border-border bg-surface p-3.5 sm:p-4 shadow-2xs">
        {/* Top Controls: Graph Tabs + Date Range */}
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex flex-wrap items-center gap-2.5" role="tablist">
            {TAB_ITEMS.map((item) => {
              const active = tab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setTab(item.id)}
                  className={`h-10 rounded-full px-5 text-sm font-semibold transition-colors ${
                    active
                      ? "bg-forest text-white shadow-xs"
                      : "border border-ink/25 bg-surface text-ink hover:border-forest hover:text-forest"
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <span className="text-sm font-medium text-muted">
              {dataset.rangeLabel}
            </span>
            <select
              aria-label="Select performance date range"
              value={range}
              onChange={(e) => setRange(e.target.value as DateRangeKey)}
              className="h-10 rounded-full border border-border bg-surface px-4 text-sm font-semibold text-ink focus:border-forest focus:outline-none"
            >
              {RANGE_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Interactive Module Toggles */}
        <div className="mt-5 flex flex-wrap items-center justify-center gap-3 border-b border-border pb-4">
          {MODULE_ORDER.map((mod) => {
            const meta = MODULE_META[mod];
            const isHidden = hiddenModules.has(mod);
            return (
              <button
                key={mod}
                type="button"
                aria-pressed={!isHidden}
                onClick={() => toggleModule(mod)}
                className={`inline-flex h-9 items-center gap-2 rounded-full px-4 text-sm font-semibold transition-all ${
                  isHidden
                    ? "border border-dashed border-border bg-cream/60 text-muted opacity-70 hover:opacity-100"
                    : "border border-border bg-surface text-ink shadow-2xs hover:border-forest/40"
                }`}
              >
                <span
                  className="h-2.5 w-2.5 rounded-full"
                  style={{
                    backgroundColor: isHidden ? "transparent" : meta.color,
                    border: `2px solid ${meta.color}`,
                  }}
                />
                <span className={isHidden ? "line-through" : ""}>
                  {meta.label}
                </span>
              </button>
            );
          })}
        </div>

        {loading ? (
          <div className="flex h-64 items-center justify-center text-sm text-muted">
            Loading your personal performance data...
          </div>
        ) : error ? (
          <p className="mt-6 rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800">
            {error}
          </p>
        ) : tab === "progress" ? (
          <div className="mt-6">
            <ProgressLineChart
              dates={dataset.dates}
              series={dataset.series}
              hiddenModules={hiddenModules}
            />
            <p className="mt-4 inline-flex w-full items-center gap-2 rounded-xl bg-cream px-4 py-2.5 text-xs font-medium text-muted">
              <Info className="h-4 w-4 shrink-0 text-forest" />
              This graph is generated solely from your authenticated personal
              submissions and AI/auto-graded band scores.
            </p>
          </div>
        ) : tab === "score" ? (
          <div className="mt-4 grid gap-3 md:gap-4 lg:grid-cols-12 items-start">
            <div className="lg:col-span-8 rounded-2xl border border-border bg-surface p-4">
              <VerticalBarChart bars={visibleBars} mode="score" />
            </div>

            <div className="lg:col-span-4 space-y-4">
              <div className="flex flex-wrap gap-1.5">
                {MODULE_ORDER.map((mod) => {
                  const active = selectedScoreModule === mod;
                  return (
                    <button
                      key={mod}
                      type="button"
                      onClick={() => setSelectedScoreModule(mod)}
                      className={`rounded-full px-3 py-1 text-xs font-semibold transition-colors ${
                        active
                          ? "bg-forest text-white"
                          : "border border-border bg-surface text-ink hover:border-forest/40"
                      }`}
                    >
                      {MODULE_META[mod].label}
                    </button>
                  );
                })}
              </div>

              <div className="rounded-2xl border border-border bg-surface p-4">
                <p className="text-xs font-bold text-forest">Average Band</p>
                <ArcGauge
                  value={activeScoreStat.averageBand ?? 0}
                  max={9}
                  displayText={
                    activeScoreStat.averageBand !== null
                      ? String(activeScoreStat.averageBand)
                      : "—"
                  }
                  subText="out of 9.0"
                />
              </div>

              <div className="rounded-2xl border border-border bg-surface p-4">
                <p className="text-xs font-bold text-forest">
                  Attempted Tests &amp; Questions
                </p>
                <ArcGauge
                  value={activeScoreStat.attempts}
                  max={Math.max(10, activeScoreStat.attempts)}
                  displayText={String(activeScoreStat.attemptedQuestions)}
                  subText={`${activeScoreStat.attempts} completed test(s)`}
                />
              </div>
            </div>
          </div>
        ) : (
          <div className="mt-4 grid gap-3 md:gap-4 lg:grid-cols-12 items-start">
            <div className="lg:col-span-8 rounded-2xl border border-border bg-surface p-4">
              <VerticalBarChart bars={visibleBars} mode="time" />
            </div>

            <div className="lg:col-span-4 space-y-3">
              {MODULE_ORDER.map((mod) => {
                const Icon = MODULE_ICONS[mod];
                const stat = dataset.moduleStats[mod];
                return (
                  <div
                    key={mod}
                    className="flex items-center justify-between rounded-2xl border border-border bg-surface px-4 py-3.5"
                  >
                    <div className="flex items-center gap-3">
                      <span className="flex h-10 w-10 items-center justify-center rounded-full bg-forest/10 text-forest">
                        <Icon className="h-4 w-4" />
                      </span>
                      <span className="text-sm font-bold text-ink">
                        {MODULE_META[mod].label}
                      </span>
                    </div>
                    <div className="text-right">
                      <p className="inline-flex items-center gap-1 text-base font-bold text-ink">
                        <Clock className="h-3.5 w-3.5 text-muted" />
                        {formatSecondsMmSs(stat.totalSeconds)}
                      </p>
                      <p className="text-[11px] text-muted">(MM:SS)</p>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </div>

      {/* Practice Track (Balanced 2-column W1-W4 matrix + Week Breakdown) */}
      <div className="mt-4 rounded-3xl border border-border bg-surface p-3.5 sm:p-4 shadow-2xs">
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-border pb-4">
          <div>
            <div className="flex items-center gap-3">
              <h2 className="font-serif text-xl font-semibold text-ink sm:text-2xl">
                Practice Track
              </h2>
              <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-2.5 py-0.5 text-xs font-bold text-amber-800">
                🔥 {fourWeekRows.reduce((acc, r) => acc + r.practicedDaysCount, 0)}d
              </span>
            </div>
            <p className="mt-1 text-xs text-muted">
              Updates automatically when you submit a test.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {MODULE_ORDER.map((mod) => {
              const active = trackModule === mod;
              const meta = MODULE_META[mod];
              const Icon = MODULE_ICONS[mod];
              return (
                <button
                  key={mod}
                  type="button"
                  aria-expanded={active}
                  onClick={() => setTrackModule(mod)}
                  className={`inline-flex items-center gap-2 rounded-full px-4 py-1.5 text-xs font-semibold transition-all ${
                    active
                      ? "bg-ink text-white shadow-xs"
                      : "border border-border bg-surface text-ink hover:border-forest/40 hover:bg-cream"
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" />
                  {meta.label}
                </button>
              );
            })}
          </div>
        </div>

        <div className="mt-4 grid gap-3 md:gap-4 lg:grid-cols-12 items-stretch">
          {/* Left: W1-W4 x M T W T F S S Circle Matrix */}
          <div className="lg:col-span-6 flex items-center justify-center rounded-2xl border border-border bg-cream/30 p-3.5 sm:p-4">
            <div className="w-full max-w-md">
              <div className="grid grid-cols-8 items-center gap-2 sm:gap-3 text-center">
                <span />
                {["M", "T", "W", "T", "F", "S", "S"].map((d, idx) => (
                  <span key={idx} className="text-xs font-semibold text-muted">
                    {d}
                  </span>
                ))}
              </div>

              <div className="mt-3 space-y-3">
                {fourWeekRows.map((row) => {
                  const isHighlighted = row.offset === weekOffset;
                  return (
                    <div
                      key={row.label}
                      className="grid grid-cols-8 items-center gap-2 sm:gap-3"
                    >
                      <span
                        className={`text-xs font-bold ${
                          isHighlighted ? "text-forest" : "text-muted"
                        }`}
                      >
                        {row.label}
                      </span>
                      {row.days.map((day) => (
                        <span
                          key={day.date}
                          title={`${day.dayLabel} ${day.dateLabel}: ${
                            day.practiced
                              ? `${day.count} ${day.count === 1 ? "test" : "tests"}`
                              : "No practice"
                          }`}
                          className={`mx-auto flex h-8 w-8 sm:h-9 sm:w-9 items-center justify-center rounded-full border-2 transition-all ${
                            day.practiced
                              ? "border-forest bg-forest text-white shadow-2xs"
                              : isHighlighted
                                ? "border-forest/45 bg-white"
                                : "border-forest/20 bg-white"
                          }`}
                          aria-label={
                            day.practiced
                              ? `Practiced ${MODULE_META[trackModule].label} on ${day.dateLabel}`
                              : `No ${MODULE_META[trackModule].label} practice on ${day.dateLabel}`
                          }
                        >
                          {day.practiced && (
                            <Check className="h-3.5 w-3.5 stroke-[2.5]" />
                          )}
                        </span>
                      ))}
                    </div>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Right: Week Selector & Daily Breakdown */}
          <div className="lg:col-span-6 flex flex-col justify-between rounded-2xl border border-border bg-surface p-5 sm:p-6">
            <div>
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <p className="text-xs font-bold uppercase tracking-wider text-forest">
                    {activeWeekRow.label} ·{" "}
                    {WEEK_OPTIONS.find((w) => w.offset === weekOffset)?.label}
                  </p>
                  <p className="mt-0.5 text-sm font-bold text-ink">
                    {activeWeekRow.weekLabel}
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-1.5">
                  {WEEK_OPTIONS.map((w) => {
                    const active = weekOffset === w.offset;
                    return (
                      <button
                        key={w.offset}
                        type="button"
                        aria-pressed={active}
                        onClick={() => setWeekOffset(w.offset)}
                        className={`rounded-full px-3 py-1 text-xs font-semibold transition-colors ${
                          active
                            ? "bg-forest text-white shadow-2xs"
                            : "border border-border bg-surface text-ink hover:border-forest hover:text-forest"
                        }`}
                      >
                        {w.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="mt-5 grid grid-cols-7 gap-2">
                {activeWeekRow.days.map((day) => (
                  <div
                    key={day.date}
                    className={`flex flex-col items-center rounded-xl border px-1.5 py-2.5 text-center ${
                      day.practiced
                        ? "border-forest/30 bg-forest/5"
                        : "border-border bg-cream/40"
                    }`}
                  >
                    <span className="text-[11px] font-bold text-ink">
                      {day.dayLabel}
                    </span>
                    <span className="mt-0.5 text-[10px] text-muted">
                      {day.dateLabel.split(" ")[1]}
                    </span>
                    <span
                      className={`mt-2 h-2.5 w-2.5 rounded-full ${
                        day.practiced ? "bg-forest" : "bg-border"
                      }`}
                    />
                  </div>
                ))}
              </div>
            </div>

            <div className="mt-5 flex items-center justify-between border-t border-border pt-3.5 text-xs">
              <span className="text-muted">
                Selected:{" "}
                <strong className="text-ink">
                  {MODULE_META[trackModule].label}
                </strong>
              </span>
              <span className="font-semibold text-forest">
                {activeWeekRow.practicedDaysCount} of 7 days practiced
              </span>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
