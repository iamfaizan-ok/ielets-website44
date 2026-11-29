"use client";

import { WRITING_BOOK_SERIES } from "@/data/writingTests";
import { fetchWritingTests } from "@/services/testBankService";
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
  return (
    <TestBankLibrary
      pageTitle="Writing Test"
      pageSubtitle="Practice timed IELTS Writing tests daily to sharpen Task 1 & Task 2 structure, refine your vocabulary, and achieve a higher Band score."
      seriesList={WRITING_BOOK_SERIES}
      allSeriesTitle="All Writing Test Series"
      allSeriesDescription="Browse 15 tests per page across all IELTS Writing books, or select a specific book above."
      emptyMessage="No writing tests matched your filter"
      loadErrorMessage="Could not load writing tests."
      searchInputId="writing-search"
      baseHref="/practice/writing"
      fetcher={fetchWritingTests}
      renderSubtitle={(test) =>
        `${TASK1_LABELS[test.task1_type] || test.task1_type} · ${
          test.module_scope === "general" ? "General Training" : "Academic"
        }`
      }
    />
  );
}
