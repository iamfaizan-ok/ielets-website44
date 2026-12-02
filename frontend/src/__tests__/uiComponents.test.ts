import assert from "node:assert/strict";
import test from "node:test";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";

import { ReadingProgressSection } from "../components/ReadingProgressSection";
import { BrandLogo } from "../components/Navbar";
import { BrandLoadingOverlay } from "../components/BrandLoadingOverlay";
import {
  BandCircle,
  TaskMistakePanel,
  WritingSubmissionProgress,
} from "../components/WritingProgressReport";
import type {
  ReadingSubmitResponse,
  WritingSubmitResponse,
} from "../services/testBankService";

const baseReadingResult: ReadingSubmitResponse = {
  submission_id: 42,
  reading_test_slug: "cambridge-academic-reading-test-7",
  score: 30,
  total_questions: 40,
  estimated_band: 7.0,
  time_spent_seconds: 1800,
  question_results: [],
  answer_key: {},
  explanations: {},
  ai_status: "pending",
  ai_feedback: null,
  ai_evaluated_at: null,
};

const baseWritingResult: WritingSubmitResponse = {
  submission_id: 99,
  writing_test_slug: "cambridge-academic-writing-test-12",
  task1_word_count: 170,
  task2_word_count: 280,
  time_spent_seconds: 2700,
  task1_response: "The chart illustrates changes in energy consumption over a decade.",
  task2_response: "Public transport investment reduces urban congestion and air pollution.",
  task1_sample_answer: "Sample T1",
  task2_sample_answer: "Sample T2",
  band_rubric_notes: {},
  ai_status: "failed",
  ai_feedback: null,
  ai_message: "Timed out",
  ai_evaluated_at: null,
};

test("BandCircle renders formatted score and dash when value is null", () => {
  const withScore = renderToStaticMarkup(
    React.createElement(BandCircle, {
      value: 7.5,
      max: 9,
      label: "Band Score",
    })
  );
  assert.match(withScore, />7\.5</);
  assert.match(withScore, />Band Score</);

  const withoutScore = renderToStaticMarkup(
    React.createElement(BandCircle, {
      value: null,
      max: 9,
      label: "Overall Band",
    })
  );
  assert.match(withoutScore, />—</);
});

test("ReadingProgressSection hides Time Elapsed pre-submit and renders time breakdown + aria-busy post-submit", () => {
  const preSubmitHtml = renderToStaticMarkup(
    React.createElement(ReadingProgressSection, {
      result: null,
      moduleScope: "academic",
      durationMinutes: 60,
      answeredCount: 12,
      totalQuestions: 40,
      aiLoading: false,
      aiError: "",
      onRequestAI: () => {},
    })
  );
  assert.doesNotMatch(preSubmitHtml, /Time Used/);
  assert.match(preSubmitHtml, /12 \/ 40 \(30%\)/);

  const postSubmitHtml = renderToStaticMarkup(
    React.createElement(ReadingProgressSection, {
      result: baseReadingResult,
      moduleScope: "academic",
      durationMinutes: 60,
      answeredCount: 40,
      totalQuestions: 40,
      aiLoading: true,
      aiError: "",
      onRequestAI: () => {},
    })
  );
  assert.match(postSubmitHtml, /Time Used/);
  assert.match(postSubmitHtml, /30 \/ 60 min \(50%\)/);
  assert.match(postSubmitHtml, /aria-busy="true"/);
});

test("WritingSubmissionProgress shows AI Band Pending and retry button when ai_status is failed", () => {
  const html = renderToStaticMarkup(
    React.createElement(WritingSubmissionProgress, {
      result: baseWritingResult,
      retryingAI: false,
      onRetryAI: () => {},
    })
  );
  assert.match(html, /AI Band Pending/);
  assert.match(html, /Retry AI Evaluation/);
  assert.match(html, /Timed out/);
});

test("TaskMistakePanel renders Task Achievement for task 1 and Task Response for task 2", () => {
  const task1Html = renderToStaticMarkup(
    React.createElement(TaskMistakePanel, {
      taskNumber: 1,
      result: baseWritingResult,
    })
  );
  assert.match(task1Html, /1\. Task Achievement/);

  const task2Html = renderToStaticMarkup(
    React.createElement(TaskMistakePanel, {
      taskNumber: 2,
      result: baseWritingResult,
    })
  );
  assert.match(task2Html, /1\. Task Response/);
});

test("BrandLogo renders PRIME IELTS COLLEGE shield emblem and tagline without Bandora", () => {
  const html = renderToStaticMarkup(React.createElement(BrandLogo));
  assert.match(html, /(\/|%2F)logo\.png/);
  assert.match(html, /PRIME IELTS COLLEGE/);
  assert.match(html, /FROM PREP TO PERFECT/);
  assert.doesNotMatch(html, /Bandora/i);
});

test("BrandLoadingOverlay renders centered logo with dark outline trace when visible and null when hidden", () => {
  const shown = renderToStaticMarkup(
    React.createElement(BrandLoadingOverlay, { visible: true })
  );
  assert.match(shown, /role="status"/);
  assert.match(shown, /(\/|%2F)logo\.png/);
  assert.match(shown, /stroke="#0F172A"/);
  assert.match(shown, /animate-logo-trace/);

  const hidden = renderToStaticMarkup(
    React.createElement(BrandLoadingOverlay, { visible: false })
  );
  assert.equal(hidden, "");
});
