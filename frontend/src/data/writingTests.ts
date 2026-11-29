export type WritingReportPeriod = "day" | "week" | "month";

export interface WritingBookSeries {
  name: string;
  featured?: boolean;
  description: string;
}

export const WRITING_BOOK_SERIES: WritingBookSeries[] = [
  {
    name: "Cambridge Academic",
    featured: true,
    description:
      "Authentic past-paper style Academic Writing tasks matching the real exam format and difficulty.",
  },
  {
    name: "Cambridge General",
    featured: true,
    description:
      "General Training letters (Task 1) and essay prompts (Task 2) modeled on official Cambridge tests.",
  },
  {
    name: "Forecast Academic",
    featured: true,
    description:
      "Recent high-frequency Academic Writing prompts curated for upcoming exam dates.",
  },
  {
    name: "IELTS Trainer Academic",
    description:
      "Guided step-by-step Academic Writing tests with clear structure outlines.",
  },
  {
    name: "Collins Practice Tests",
    description:
      "Structured Academic & General Writing tasks focused on coherence and lexical variety.",
  },
  {
    name: "Official Guide to IELTS",
    description:
      "Core exam-style Writing Task 1 and Task 2 practice sets for steady band improvement.",
  },
  {
    name: "Recent Actual Tests",
    description:
      "Real exam-inspired topics recently reported by IELTS candidates.",
  },
];

export const WRITING_REPORT_DATA: Record<
  WritingReportPeriod,
  {
    band: string;
    avgWords: string;
    testsDone: string;
    onTimeRate: string;
    points: { label: string; score: number }[];
  }
> = {
  day: {
    band: "7.0",
    avgWords: "415 words",
    testsDone: "5 tests",
    onTimeRate: "86%",
    points: [
      { label: "Mon", score: 65 },
      { label: "Tue", score: 70 },
      { label: "Wed", score: 72 },
      { label: "Thu", score: 76 },
      { label: "Fri", score: 78 },
      { label: "Sat", score: 82 },
      { label: "Sun", score: 80 },
    ],
  },
  week: {
    band: "7.0",
    avgWords: "420 words",
    testsDone: "14 tests",
    onTimeRate: "84%",
    points: [
      { label: "Week 1", score: 64 },
      { label: "Week 2", score: 71 },
      { label: "Week 3", score: 77 },
      { label: "Week 4", score: 83 },
    ],
  },
  month: {
    band: "7.0",
    avgWords: "410 words",
    testsDone: "42 tests",
    onTimeRate: "81%",
    points: [
      { label: "Aug", score: 60 },
      { label: "Sep", score: 68 },
      { label: "Oct", score: 75 },
      { label: "Nov", score: 82 },
    ],
  },
};

export const WRITING_CRITERIA_STATS = [
  { label: "Task Achievement / Response", score: 78 },
  { label: "Coherence & Cohesion", score: 82 },
  { label: "Lexical Resource", score: 74 },
  { label: "Grammatical Range & Accuracy", score: 76 },
];
