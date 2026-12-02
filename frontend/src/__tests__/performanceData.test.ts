import assert from "node:assert/strict";
import test from "node:test";

import {
  buildPerformanceDataset,
  formatSecondsMmSs,
  type PerformanceModule,
} from "../lib/performanceData";
import type { UserAnalytics } from "../services/ieltsService";
import type {
  ReadingHistoryResponse,
  WritingHistoryResponse,
} from "../services/testBankService";

const NOW = new Date("2026-12-02T12:00:00Z");

const sampleReading: ReadingHistoryResponse = {
  total_completed: 2,
  distinct_tests_completed: 2,
  cooldown_test_ids: [1, 2],
  average_overall_band: 6.5,
  band_trend: [],
  submissions: [
    {
      id: 10,
      reading_test_slug: "cam-1",
      reading_test_title: "Reading Test 1",
      category_slug: "cambridge-academic",
      category_name: "Cambridge Academic",
      score: 28,
      total_questions: 40,
      estimated_band: 6.5,
      time_spent_seconds: 1800,
      ai_status: "completed",
      ai_feedback: null,
      ai_evaluated_at: null,
      created_at: "2026-11-28T10:00:00Z",
    },
    {
      id: 11,
      reading_test_slug: "cam-2",
      reading_test_title: "Reading Test 2",
      category_slug: "cambridge-academic",
      category_name: "Cambridge Academic",
      score: 30,
      total_questions: 40,
      estimated_band: 7.0,
      time_spent_seconds: 1500,
      ai_status: "completed",
      ai_feedback: null,
      ai_evaluated_at: null,
      created_at: "2026-10-15T10:00:00Z",
    },
  ],
};

const sampleWriting: WritingHistoryResponse = {
  total_completed: 1,
  distinct_tests_completed: 1,
  cooldown_test_ids: [3],
  average_overall_band: 7.0,
  criteria_averages: {},
  band_trend: [],
  submissions: [
    {
      id: 20,
      writing_test_slug: "w-1",
      writing_test_title: "Writing Test 1",
      category_slug: "cambridge-academic",
      category_name: "Cambridge Academic",
      task1_word_count: 165,
      task2_word_count: 270,
      time_spent_seconds: 2400,
      ai_status: "completed",
      ai_feedback: {
        overall_estimated_band: 7.0,
        task1: {
          estimated_band: 6.5,
          task_achievement: 6.5,
          coherence_cohesion: 6.5,
          lexical_resource: 6.5,
          grammatical_range: 6.5,
          strengths: [],
          improvements: [],
        },
        task2: {
          estimated_band: 7.5,
          task_response: 7.5,
          coherence_cohesion: 7.5,
          lexical_resource: 7.5,
          grammatical_range: 7.5,
          strengths: [],
          improvements: [],
        },
        key_corrections: [],
      },
      ai_evaluated_at: "2026-12-01T10:00:00Z",
      created_at: "2026-12-01T10:00:00Z",
    },
  ],
};

const sampleAnalytics: UserAnalytics = {
  total_attempts: 2,
  overall_average_band: 6.0,
  module_averages: { listening: 5.5, speaking: 6.0 },
  weakest_question_type: null,
  progression: [
    { date: "2026-11-29", module: "listening", band_score: 5.5 },
    { date: "2026-11-30", module: "speaking", band_score: 6.0 },
  ],
};

test("formatSecondsMmSs formats total seconds as MM:SS accurately", () => {
  assert.equal(formatSecondsMmSs(0), "00:00");
  assert.equal(formatSecondsMmSs(95), "01:35");
  assert.equal(formatSecondsMmSs(3300), "55:00");
});

test("buildPerformanceDataset filters by range and hides toggled-off modules", () => {
  const dataset30 = buildPerformanceDataset({
    reading: sampleReading,
    writing: sampleWriting,
    analytics: sampleAnalytics,
    range: "30d",
    now: NOW,
  });

  // 2026-10-15 reading submission is outside Last 30 days
  assert.equal(dataset30.moduleStats.reading.attempts, 1);
  assert.equal(dataset30.moduleStats.reading.averageBand, 6.5);
  assert.equal(dataset30.moduleStats.reading.totalSeconds, 1800);
  assert.equal(dataset30.moduleStats.reading.attemptedQuestions, 40);

  assert.equal(dataset30.moduleStats.writing.attempts, 1);
  assert.equal(dataset30.moduleStats.writing.averageBand, 7.0);
  assert.equal(dataset30.moduleStats.writing.totalSeconds, 2400);

  // Toggling off reading removes reading series points
  const hiddenModules = new Set<PerformanceModule>(["reading"]);
  const visibleModules = dataset30.series.filter((s) => !hiddenModules.has(s.module));
  assert.equal(
    visibleModules.some((s) => s.module === "reading"),
    false
  );
  assert.equal(
    visibleModules.some((s) => s.module === "writing"),
    true
  );

  // "all" includes the older reading submission
  const datasetAll = buildPerformanceDataset({
    reading: sampleReading,
    writing: sampleWriting,
    analytics: sampleAnalytics,
    range: "all",
    now: NOW,
  });
  assert.equal(datasetAll.moduleStats.reading.attempts, 2);
  assert.equal(datasetAll.moduleStats.reading.averageBand, 6.75);
});
