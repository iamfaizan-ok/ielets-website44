"use client";

import { useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { Sparkles } from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import { WRITING_BOOK_SERIES } from "@/data/writingTests";
import {
  fetchMyWritingSubmissions,
  fetchWritingTests,
  type WritingHistoryResponse,
} from "@/services/testBankService";
import { getAccessToken } from "@/lib/apiClient";
import { TestBankLibrary } from "./TestBankLibrary";

const TASK1_LABELS: Record<string, string> = {
  line_chart: "Line Chart",
  bar_chart: "Bar Chart",
  pie_chart: "Pie Chart",
  table: "Table",
  process: "Process Diagram",
  map: "Map",
  formal_letter: "Formal Letter",
  informal_letter: "Informal Letter",
};

export function WritingLibrary() {
  const { user } = useAuth();
  const searchParams = useSearchParams();
  const initialQuery = (searchParams.get("test") ?? "").replace(/-/g, " ").trim();
  const [history, setHistory] = useState<WritingHistoryResponse | null>(null);

  useEffect(() => {
    if (!user?.id || !getAccessToken()) return;
    let active = true;
    fetchMyWritingSubmissions()
      .then((res) => {
        if (active) setHistory(res);
      })
      .catch(() => {
        // Ignore when unauthenticated
      });
    return () => {
      active = false;
    };
  }, [user?.id]);

  const visibleHistory = user?.id ? history : null;

  const progressFooter =
    visibleHistory && visibleHistory.total_completed > 0 ? (
      <div className="rounded-3xl border border-border bg-surface p-6 sm:p-8 space-y-4">
        <div className="flex items-center gap-2 text-forest">
          <Sparkles className="h-4 w-4 text-amber" />
          <h2 className="font-serif text-xl font-bold text-ink">
            Your Writing Progress
          </h2>
        </div>
        <div className="grid gap-3 sm:grid-cols-3">
          <div className="rounded-2xl bg-cream/60 p-4">
            <p className="text-[11px] font-bold uppercase tracking-wider text-muted">
              Completed Tests
            </p>
            <p className="mt-1 font-serif text-2xl font-bold text-ink">
              {visibleHistory.total_completed}
            </p>
          </div>
          <div className="rounded-2xl bg-cream/60 p-4">
            <p className="text-[11px] font-bold uppercase tracking-wider text-muted">
              Average Writing Band
            </p>
            <p className="mt-1 font-serif text-2xl font-bold text-forest">
              {visibleHistory.average_overall_band !== null
                ? visibleHistory.average_overall_band.toFixed(1)
                : "—"}
            </p>
          </div>
          <div className="rounded-2xl bg-cream/60 p-4">
            <p className="text-[11px] font-bold uppercase tracking-wider text-muted">
              Distinct Tests Solved
            </p>
            <p className="mt-1 font-serif text-2xl font-bold text-ink">
              {visibleHistory.distinct_tests_completed}
            </p>
          </div>
        </div>
      </div>
    ) : null;

  return (
    <TestBankLibrary
      pageTitle="Writing Practice Test"
      pageSubtitle="Practice timed IELTS Writing tests daily to sharpen Task 1 & Task 2 structure, refine your vocabulary, and achieve a higher Band score."
      trackerStorageKey="bandora_writing_tracker"
      seriesList={WRITING_BOOK_SERIES}
      allSeriesTitle="All Writing Test Series"
      allSeriesDescription="Browse 15 tests per page across all IELTS Writing books, or select a specific book above."
      emptyMessage="No writing tests matched your filter"
      loadErrorMessage="Could not load writing tests."
      searchInputId="writing-search"
      baseHref="/practice/writing"
      moduleType="writing"
      initialQuery={initialQuery}
      fetcher={fetchWritingTests}
      renderSubtitle={(test) =>
        `${TASK1_LABELS[test.task1_type] || test.task1_type} · ${
          test.module_scope === "general" ? "General Training" : "Academic"
        }`
      }
      footerSlot={progressFooter}
    />
  );
}
