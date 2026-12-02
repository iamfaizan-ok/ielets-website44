import type { UserAnalytics } from "@/services/ieltsService";
import type {
  ReadingHistoryResponse,
  WritingHistoryResponse,
} from "@/services/testBankService";

export type PerformanceModule = "listening" | "reading" | "writing" | "speaking";
export type DateRangeKey = "7d" | "30d" | "90d" | "all";

export const MODULE_ORDER: PerformanceModule[] = [
  "listening",
  "reading",
  "writing",
  "speaking",
];

export const MODULE_META: Record<
  PerformanceModule,
  { label: string; color: string; bgClass: string }
> = {
  listening: { label: "Listening", color: "#0E2B5C", bgClass: "bg-[#0E2B5C]/10" },
  reading: { label: "Reading", color: "#C41E2E", bgClass: "bg-[#C41E2E]/10" },
  writing: { label: "Writing", color: "#64748B", bgClass: "bg-[#64748B]/10" },
  speaking: { label: "Speaking", color: "#E87968", bgClass: "bg-[#E87968]/10" },
};

export interface SeriesPoint {
  date: string;
  label: string;
  band: number;
}

export interface ModuleSeries {
  module: PerformanceModule;
  label: string;
  color: string;
  points: SeriesPoint[];
}

export interface ModuleStat {
  attempts: number;
  averageBand: number | null;
  totalSeconds: number;
  attemptedQuestions: number;
}

export interface BreakdownBar {
  key: string;
  label: string;
  module: PerformanceModule;
  band: number | null;
  seconds: number;
}

export interface PerformanceDataset {
  rangeLabel: string;
  dates: string[];
  series: ModuleSeries[];
  moduleStats: Record<PerformanceModule, ModuleStat>;
  breakdownBars: BreakdownBar[];
}

const RANGE_DAYS: Record<Exclude<DateRangeKey, "all">, number> = {
  "7d": 7,
  "30d": 30,
  "90d": 90,
};

export function formatSecondsMmSs(totalSeconds: number): string {
  const safe = Math.max(0, Math.round(totalSeconds));
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  return `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
}

function toDayKey(isoOrDate: string): string {
  return isoOrDate.slice(0, 10);
}

function formatShortDate(dayKey: string): string {
  const d = new Date(`${dayKey}T00:00:00Z`);
  return d.toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    timeZone: "UTC",
  });
}

function formatFullDate(d: Date): string {
  return d.toLocaleDateString("en-US", {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  });
}

function avg(nums: number[]): number | null {
  if (nums.length === 0) return null;
  const total = nums.reduce((acc, n) => acc + n, 0);
  return Math.round((total / nums.length) * 100) / 100;
}

/**
 * Aggregates authenticated user-only Reading, Writing, Listening, and Speaking
 * metrics into chart-ready series and module summaries.
 */
export function buildPerformanceDataset(params: {
  reading: ReadingHistoryResponse | null;
  writing: WritingHistoryResponse | null;
  analytics: UserAnalytics | null;
  range: DateRangeKey;
  now?: Date;
}): PerformanceDataset {
  const now = params.now ?? new Date();
  const cutoffMs =
    params.range === "all"
      ? null
      : now.getTime() - RANGE_DAYS[params.range] * 86_400_000;

  const inRange = (iso: string) => {
    if (cutoffMs === null) return true;
    const t = new Date(iso).getTime();
    return Number.isFinite(t) && t >= cutoffMs;
  };

  const readingSubs = (params.reading?.submissions ?? []).filter((s) =>
    inRange(s.created_at)
  );
  const writingSubs = (params.writing?.submissions ?? []).filter((s) =>
    inRange(s.created_at)
  );
  const prog = (params.analytics?.progression ?? []).filter((p) =>
    inRange(p.date)
  );

  const byModuleDate: Record<PerformanceModule, Map<string, number[]>> = {
    listening: new Map(),
    reading: new Map(),
    writing: new Map(),
    speaking: new Map(),
  };

  const pushPoint = (mod: PerformanceModule, dateKey: string, band: number) => {
    const map = byModuleDate[mod];
    const list = map.get(dateKey) ?? [];
    list.push(band);
    map.set(dateKey, list);
  };

  const readingBands: number[] = [];
  let readingSeconds = 0;
  let readingQuestions = 0;
  for (const s of readingSubs) {
    readingSeconds += s.time_spent_seconds || 0;
    readingQuestions += s.total_questions || 0;
    const band = Number(s.estimated_band);
    if (s.estimated_band !== null && s.estimated_band !== undefined && Number.isFinite(band)) {
      readingBands.push(band);
      pushPoint("reading", toDayKey(s.created_at), band);
    }
  }

  const writingBands: number[] = [];
  const task1Bands: number[] = [];
  const task2Bands: number[] = [];
  let writingSeconds = 0;
  for (const s of writingSubs) {
    writingSeconds += s.time_spent_seconds || 0;
    const fb = s.ai_feedback;
    const overall = fb ? Number(fb.overall_estimated_band) : NaN;
    if (fb && Number.isFinite(overall)) {
      writingBands.push(overall);
      pushPoint("writing", toDayKey(s.created_at), overall);
      const t1 = Number(fb.task1?.estimated_band);
      const t2 = Number(fb.task2?.estimated_band);
      if (Number.isFinite(t1)) task1Bands.push(t1);
      if (Number.isFinite(t2)) task2Bands.push(t2);
    }
  }

  const listeningBands: number[] = [];
  const speakingBands: number[] = [];
  for (const p of prog) {
    if (p.module === "listening") {
      listeningBands.push(p.band_score);
      pushPoint("listening", toDayKey(p.date), p.band_score);
    } else if (p.module === "speaking") {
      speakingBands.push(p.band_score);
      pushPoint("speaking", toDayKey(p.date), p.band_score);
    }
  }

  const dateSet = new Set<string>();
  for (const mod of MODULE_ORDER) {
    for (const k of byModuleDate[mod].keys()) dateSet.add(k);
  }
  const dates = Array.from(dateSet).sort();

  const series: ModuleSeries[] = MODULE_ORDER.map((mod) => {
    const meta = MODULE_META[mod];
    const points: SeriesPoint[] = [];
    for (const d of dates) {
      const vals = byModuleDate[mod].get(d);
      if (vals && vals.length > 0) {
        const b = avg(vals);
        if (b !== null) {
          points.push({ date: d, label: formatShortDate(d), band: b });
        }
      }
    }
    return { module: mod, label: meta.label, color: meta.color, points };
  });

  const moduleStats: Record<PerformanceModule, ModuleStat> = {
    listening: {
      attempts: listeningBands.length,
      averageBand: avg(listeningBands) ?? params.analytics?.module_averages?.listening ?? null,
      totalSeconds: 0,
      attemptedQuestions: listeningBands.length,
    },
    reading: {
      attempts: readingSubs.length,
      averageBand: avg(readingBands),
      totalSeconds: readingSeconds,
      attemptedQuestions: readingQuestions,
    },
    writing: {
      attempts: writingSubs.length,
      averageBand: avg(writingBands),
      totalSeconds: writingSeconds,
      attemptedQuestions: writingSubs.length * 2,
    },
    speaking: {
      attempts: speakingBands.length,
      averageBand: avg(speakingBands) ?? params.analytics?.module_averages?.speaking ?? null,
      totalSeconds: 0,
      attemptedQuestions: speakingBands.length,
    },
  };

  const breakdownBars: BreakdownBar[] = [
    {
      key: "listening",
      label: "Listening",
      module: "listening",
      band: moduleStats.listening.averageBand,
      seconds: moduleStats.listening.totalSeconds,
    },
    {
      key: "reading",
      label: "Reading",
      module: "reading",
      band: moduleStats.reading.averageBand,
      seconds: moduleStats.reading.totalSeconds,
    },
    {
      key: "writing-t1",
      label: "W Task 1",
      module: "writing",
      band: avg(task1Bands) ?? moduleStats.writing.averageBand,
      seconds: Math.round(moduleStats.writing.totalSeconds * 0.35),
    },
    {
      key: "writing-t2",
      label: "W Task 2",
      module: "writing",
      band: avg(task2Bands) ?? moduleStats.writing.averageBand,
      seconds: Math.round(moduleStats.writing.totalSeconds * 0.65),
    },
    {
      key: "speaking",
      label: "Speaking",
      module: "speaking",
      band: moduleStats.speaking.averageBand,
      seconds: moduleStats.speaking.totalSeconds,
    },
  ];

  const startDate =
    cutoffMs !== null
      ? new Date(cutoffMs)
      : dates.length > 0
        ? new Date(`${dates[0]}T00:00:00Z`)
        : now;
  const rangeLabel =
    params.range === "all" && dates.length === 0
      ? "All Time"
      : `${formatFullDate(startDate)} to ${formatFullDate(now)}`;

  return { rangeLabel, dates, series, moduleStats, breakdownBars };
}

export type WeekOffset = 0 | 1 | 2 | 3;

export interface WeeklyDayStatus {
  date: string;
  dayLabel: string;
  dateLabel: string;
  count: number;
  practiced: boolean;
}

export interface WeeklyPracticeGrid {
  weekLabel: string;
  practicedDaysCount: number;
  days: WeeklyDayStatus[];
}

const WEEKDAY_LABELS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

/**
 * Builds a Monday-to-Sunday 7-day practice grid for the selected module and
 * weekOffset (0 = This Week, 1 = Last Week, 2 = 2 Weeks Ago, 3 = 3 Weeks Ago).
 */
export function buildWeeklyPracticeGrid(params: {
  reading: ReadingHistoryResponse | null;
  writing: WritingHistoryResponse | null;
  analytics: UserAnalytics | null;
  module: PerformanceModule;
  weekOffset: WeekOffset;
  now?: Date;
}): WeeklyPracticeGrid {
  const now = params.now ?? new Date();
  const countsByDay = new Map<string, number>();
  const bump = (isoOrDate: string) => {
    const key = toDayKey(isoOrDate);
    countsByDay.set(key, (countsByDay.get(key) ?? 0) + 1);
  };

  if (params.module === "reading") {
    for (const s of params.reading?.submissions ?? []) bump(s.created_at);
  } else if (params.module === "writing") {
    for (const s of params.writing?.submissions ?? []) bump(s.created_at);
  } else {
    for (const p of params.analytics?.progression ?? []) {
      if (p.module === params.module) bump(p.date);
    }
  }

  const utcDay = now.getUTCDay();
  const diffToMon = (utcDay + 6) % 7;
  const mondayMs =
    Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()) -
    (diffToMon + params.weekOffset * 7) * 86_400_000;

  const days: WeeklyDayStatus[] = WEEKDAY_LABELS.map((dayLabel, idx) => {
    const d = new Date(mondayMs + idx * 86_400_000);
    const date = d.toISOString().slice(0, 10);
    const count = countsByDay.get(date) ?? 0;
    return {
      date,
      dayLabel,
      dateLabel: formatShortDate(date),
      count,
      practiced: count > 0,
    };
  });

  const practicedDaysCount = days.filter((d) => d.practiced).length;
  const weekLabel = `${days[0].dateLabel} – ${days[6].dateLabel}`;

  return { weekLabel, practicedDaysCount, days };
}
