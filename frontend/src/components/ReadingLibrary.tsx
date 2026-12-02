"use client";

import { useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { Sparkles } from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import { READING_BOOK_SERIES } from "@/data/readingTests";
import {
  fetchMyReadingSubmissions,
  fetchReadingTests,
  type ReadingHistoryResponse,
} from "@/services/testBankService";
import { getAccessToken } from "@/lib/apiClient";
import { TestBankLibrary } from "./TestBankLibrary";

export function ReadingLibrary() {
  const { user } = useAuth();
  const searchParams = useSearchParams();
  const initialQuery = (searchParams.get("test") ?? "").replace(/-/g, " ").trim();
  const [history, setHistory] = useState<ReadingHistoryResponse | null>(null);

  useEffect(() => {
    if (!user?.id || !getAccessToken()) return;
    let active = true;
    fetchMyReadingSubmissions()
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
            Your Reading Progress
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
              Average Reading Band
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
      pageTitle="Reading Test"
      pageSubtitle="Practice timed IELTS Reading tests daily to boost skimming, scanning, and accuracy across Academic and General Training passages."
      trackerStorageKey="bandora_reading_tracker"
      seriesList={READING_BOOK_SERIES}
      allSeriesTitle="All Reading Test Series"
      allSeriesDescription="Browse 15 tests per page across all IELTS Reading books, or select a specific book above."
      emptyMessage="No reading tests matched your filter"
      loadErrorMessage="Could not load reading tests."
      searchInputId="reading-search"
      baseHref="/practice/reading"
      moduleType="reading"
      initialQuery={initialQuery}
      fetcher={fetchReadingTests}
      renderSubtitle={(test) =>
        `3 Passages · 40 Questions · ${
          test.module_scope === "general" ? "General" : "Academic"
        }`
      }
      footerSlot={progressFooter}
    />
  );
}
