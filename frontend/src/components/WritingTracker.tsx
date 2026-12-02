"use client";

import { useEffect, useState } from "react";
import { Flame } from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import { buildWeeklyPracticeGrid, type WeekOffset } from "@/lib/performanceData";
import {
  fetchMyReadingSubmissions,
  fetchMyWritingSubmissions,
  type ReadingHistoryResponse,
  type WritingHistoryResponse,
} from "@/services/testBankService";

const DAYS = ["M", "T", "W", "T", "F", "S", "S"];
const WEEKS = ["W1", "W2", "W3", "W4"];
const PRACTICE_UPDATED_EVENT = "bandora-practice-updated";

export function markTodayPracticed() {
  if (typeof window !== "undefined") {
    window.dispatchEvent(new Event(PRACTICE_UPDATED_EVENT));
  }
}

export function WritingTracker({
  moduleType = "writing",
}: {
  storageKey?: string;
  moduleType?: "reading" | "writing";
}) {
  const { user } = useAuth();
  const [activeDays, setActiveDays] = useState<number[]>([]);
  const [refreshTick, setRefreshTick] = useState(0);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const onUpdate = () => setRefreshTick((t) => t + 1);
    window.addEventListener(PRACTICE_UPDATED_EVENT, onUpdate);
    return () => window.removeEventListener(PRACTICE_UPDATED_EVENT, onUpdate);
  }, []);

  useEffect(() => {
    if (!user?.id) return;

    let active = true;
    const loadHistory =
      moduleType === "reading"
        ? fetchMyReadingSubmissions().then((reading) => ({
            reading: reading as ReadingHistoryResponse | null,
            writing: null as WritingHistoryResponse | null,
          }))
        : fetchMyWritingSubmissions().then((writing) => ({
            reading: null as ReadingHistoryResponse | null,
            writing: writing as WritingHistoryResponse | null,
          }));

    loadHistory
      .then(({ reading, writing }) => {
        if (!active) return;
        const now = new Date();
        const activeIndices: number[] = [];
        ([3, 2, 1, 0] as WeekOffset[]).forEach((weekOffset, rowIdx) => {
          const grid = buildWeeklyPracticeGrid({
            reading,
            writing,
            analytics: null,
            module: moduleType,
            weekOffset,
            now,
          });
          grid.days.forEach((day, colIdx) => {
            if (day.practiced) {
              activeIndices.push(rowIdx * 7 + colIdx);
            }
          });
        });
        setActiveDays(activeIndices);
      })
      .catch(() => {
        if (active) setActiveDays([]);
      });

    return () => {
      active = false;
    };
  }, [user?.id, moduleType, refreshTick]);

  const visibleActiveDays = user?.id ? activeDays : [];

  return (
    <div className="rounded-3xl border border-border bg-surface p-5">
      <div className="flex items-center justify-between gap-2">
        <h3 className="font-serif text-base font-semibold text-ink">
          Practice Track
        </h3>
        <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-2.5 py-0.5 text-[11px] font-bold text-amber-800">
          <Flame className="h-3 w-3 fill-amber text-amber" />
          {visibleActiveDays.length}d
        </span>
      </div>
      <p className="mt-1 text-[11px] text-muted">
        Updates automatically when you submit a test.
      </p>

      {/* M T W T F S S header */}
      <div className="mt-4 grid grid-cols-8 items-center gap-1.5 text-center">
        <span />
        {DAYS.map((d, i) => (
          <span key={i} className="text-[11px] font-semibold text-muted">
            {d}
          </span>
        ))}
      </div>

      {/* 4 Week Rows of Circles */}
      <div className="mt-2 space-y-2">
        {WEEKS.map((wk, rowIdx) => (
          <div key={wk} className="grid grid-cols-8 items-center gap-1.5">
            <span className="text-[10px] font-semibold text-muted">{wk}</span>
            {DAYS.map((_, colIdx) => {
              const idx = rowIdx * 7 + colIdx;
              const done = visibleActiveDays.includes(idx);
              return (
                <span
                  key={colIdx}
                  title={done ? "Test completed" : "No test yet"}
                  aria-label={`Week ${rowIdx + 1} Day ${colIdx + 1}: ${
                    done ? "completed" : "not completed"
                  }`}
                  className={`mx-auto h-5 w-5 rounded-full border-2 transition-colors ${
                    done
                      ? "border-forest bg-forest"
                      : "border-border bg-cream/60"
                  }`}
                />
              );
            })}
          </div>
        ))}
      </div>
    </div>
  );
}
