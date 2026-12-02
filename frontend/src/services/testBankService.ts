import { apiFetch } from "@/lib/apiClient";

export interface TestCategoryDto {
  id: number;
  name: string;
  slug: string;
  module_scope: "academic" | "general";
  description: string;
  display_order: number;
  reading_count: number;
  writing_count: number;
  total_tests?: number;
  solved_tests?: number;
  progress_percent?: number;
}

export interface ReadingTestSummary {
  id: number;
  test_number: number;
  title: string;
  slug: string;
  duration_minutes: number;
  category_name: string;
  category_slug: string;
  module_scope: "academic" | "general";
  has_answers?: boolean;
  created_at: string;
}

export interface ReadingQuestion {
  number: string | number;
  type:
    | "mcq"
    | "tfng"
    | "ynng"
    | "matching_headings"
    | "matching"
    | "fill_blank"
    | "short_answer"
    | string;
  prompt: string;
  options?: string[];
  instruction?: string;
}

export interface ReadingPassageDto {
  id: number;
  passage_number: 1 | 2 | 3 | number;
  heading: string;
  subheading: string;
  body_paragraphs: Array<{ label?: string; text: string }>;
  questions: ReadingQuestion[];
}

export interface ReadingTestDetail extends ReadingTestSummary {
  passages: ReadingPassageDto[];
}

export interface ReadingQuestionResult {
  number: string;
  passage_number: number;
  type: string;
  prompt: string;
  user_answer: string;
  correct_answer: string;
  is_correct: boolean;
  explanation: string;
}

export interface ReadingAIReviewFeedback {
  summary: string;
  weak_question_types: string[];
  mistake_explanations: Array<{
    question_number: string;
    why_wrong: string;
    passage_clue: string;
    tip: string;
  }>;
  study_tips: string[];
}

export interface ReadingSubmitResponse {
  submission_id: number;
  reading_test_slug: string;
  score: number;
  total_questions: number;
  estimated_band: number;
  time_spent_seconds: number;
  question_results: ReadingQuestionResult[];
  answer_key: Record<string, string>;
  explanations: Record<string, string>;
  ai_status: AIStatus;
  ai_feedback: ReadingAIReviewFeedback | null;
  ai_evaluated_at: string | null;
}

export interface ReadingAIReviewResponse {
  submission_id: number;
  ai_status: AIStatus;
  ai_feedback: ReadingAIReviewFeedback | null;
  ai_message?: string | null;
  ai_evaluated_at: string | null;
}

export interface ReadingHistoryResponse {
  total_completed: number;
  distinct_tests_completed: number;
  cooldown_test_ids: number[];
  average_overall_band: number | null;
  band_trend: Array<{
    submission_id: number;
    test_slug: string;
    test_title: string;
    submitted_at: string;
    estimated_band: number;
    score: number;
    total_questions: number;
  }>;
  submissions: Array<{
    id: number;
    reading_test_slug: string;
    reading_test_title: string;
    category_slug: string;
    category_name: string;
    score: number;
    total_questions: number;
    estimated_band: number;
    time_spent_seconds: number;
    ai_status: AIStatus;
    ai_feedback: ReadingAIReviewFeedback | null;
    ai_evaluated_at: string | null;
    created_at: string;
  }>;
}

export interface WritingTestSummary {
  id: number;
  test_number: number;
  title: string;
  slug: string;
  duration_minutes: number;
  task1_type: string;
  category_name: string;
  category_slug: string;
  module_scope: "academic" | "general";
  created_at: string;
}

export interface PaginatedTestsResponse<T> {
  count: number;
  next: string | null;
  previous: string | null;
  cooldown_hidden_count?: number;
  results: T[];
}

function buildTestQuery(params: {
  category?: string;
  page?: number;
  search?: string;
  pageSize?: number;
}): string {
  const qs = new URLSearchParams();
  if (params.category && params.category !== "all") {
    qs.set("category", params.category);
  }
  if (params.page && params.page > 1) {
    qs.set("page", String(params.page));
  }
  if (params.pageSize) {
    qs.set("page_size", String(params.pageSize));
  }
  if (params.search?.trim()) {
    qs.set("search", params.search.trim());
  }
  const encoded = qs.toString();
  return encoded ? `?${encoded}` : "";
}

export function fetchTestCategories(
  module?: "reading" | "writing"
): Promise<TestCategoryDto[]> {
  const qs = module ? `?module=${encodeURIComponent(module)}` : "";
  return apiFetch<TestCategoryDto[]>(`/tests/categories/${qs}`, { auth: true });
}

export function fetchReadingTests(params: {
  category?: string;
  page?: number;
  search?: string;
  pageSize?: number;
}): Promise<PaginatedTestsResponse<ReadingTestSummary>> {
  return apiFetch<PaginatedTestsResponse<ReadingTestSummary>>(
    `/tests/reading/${buildTestQuery(params)}`
  );
}

export function fetchRandomReadingTest(
  categorySlug: string
): Promise<ReadingTestDetail> {
  return apiFetch<ReadingTestDetail>(
    `/tests/reading/${encodeURIComponent(categorySlug)}/random-test/`
  );
}

export function fetchReadingTestDetail(
  slug: string
): Promise<ReadingTestDetail> {
  return apiFetch<ReadingTestDetail>(
    `/tests/reading/${encodeURIComponent(slug)}/`
  );
}

export function submitReadingTest(
  slug: string,
  payload: {
    answers: Record<string, string>;
    time_spent_seconds: number;
  }
): Promise<ReadingSubmitResponse> {
  return apiFetch<ReadingSubmitResponse>(
    `/tests/reading/${encodeURIComponent(slug)}/submit/`,
    {
      method: "POST",
      body: JSON.stringify(payload),
    }
  );
}

export function requestReadingAIReview(
  submissionId: number
): Promise<ReadingAIReviewResponse> {
  return apiFetch<ReadingAIReviewResponse>(
    `/tests/reading/submissions/${submissionId}/ai-review/`,
    { method: "POST" }
  );
}

export function fetchMyReadingSubmissions(): Promise<ReadingHistoryResponse> {
  return apiFetch<ReadingHistoryResponse>("/tests/reading/my-submissions/");
}

export interface WritingTestDetail extends WritingTestSummary {
  task1_prompt: string;
  task1_chart_data: Record<string, unknown> | null;
  task2_prompt: string;
}

export type AIStatus =
  | "not_requested"
  | "pending"
  | "completed"
  | "failed"
  | "rate_limited";

export interface AIKeyCorrection {
  task?: "task1" | "task2" | null;
  original: string;
  improved: string;
  reason: string;
}

export interface WritingAIFeedback {
  overall_estimated_band: number;
  task1: {
    estimated_band: number;
    task_achievement: number;
    coherence_cohesion: number;
    lexical_resource: number;
    grammatical_range: number;
    task_achievement_feedback?: string;
    coherence_cohesion_feedback?: string;
    lexical_resource_feedback?: string;
    grammatical_range_feedback?: string;
    strengths: string[];
    improvements: string[];
  };
  task2: {
    estimated_band: number;
    task_response: number;
    coherence_cohesion: number;
    lexical_resource: number;
    grammatical_range: number;
    task_response_feedback?: string;
    coherence_cohesion_feedback?: string;
    lexical_resource_feedback?: string;
    grammatical_range_feedback?: string;
    strengths: string[];
    improvements: string[];
  };
  key_corrections: AIKeyCorrection[];
}

export interface WritingSubmitResponse {
  submission_id: number;
  writing_test_slug: string;
  task1_word_count: number;
  task2_word_count: number;
  time_spent_seconds: number;
  task1_response: string;
  task2_response: string;
  task1_sample_answer: string;
  task2_sample_answer: string;
  band_rubric_notes: Record<string, unknown>;
  ai_status: AIStatus;
  ai_feedback: WritingAIFeedback | null;
  ai_message?: string | null;
  ai_evaluated_at: string | null;
}

export interface WritingRetryAIResponse {
  submission_id: number;
  ai_status: AIStatus;
  ai_feedback: WritingAIFeedback | null;
  ai_message?: string | null;
  ai_evaluated_at: string | null;
}

export function fetchWritingTests(params: {
  category?: string;
  page?: number;
  search?: string;
  pageSize?: number;
}): Promise<PaginatedTestsResponse<WritingTestSummary>> {
  return apiFetch<PaginatedTestsResponse<WritingTestSummary>>(
    `/tests/writing/${buildTestQuery(params)}`
  );
}

export function fetchRandomWritingTest(
  categorySlug: string
): Promise<WritingTestDetail> {
  return apiFetch<WritingTestDetail>(
    `/tests/writing/${encodeURIComponent(categorySlug)}/random-test/`
  );
}

export function fetchWritingTestDetail(
  slug: string
): Promise<WritingTestDetail> {
  return apiFetch<WritingTestDetail>(
    `/tests/writing/${encodeURIComponent(slug)}/`
  );
}

export function submitWritingTest(
  slug: string,
  payload: {
    task1_response: string;
    task2_response: string;
    time_spent_seconds: number;
  }
): Promise<WritingSubmitResponse> {
  return apiFetch<WritingSubmitResponse>(
    `/tests/writing/${encodeURIComponent(slug)}/submit/`,
    {
      method: "POST",
      body: JSON.stringify(payload),
    }
  );
}

export interface WritingHistoryResponse {
  total_completed: number;
  distinct_tests_completed: number;
  cooldown_test_ids: number[];
  average_overall_band: number | null;
  criteria_averages: Record<string, number | null>;
  band_trend: Array<{
    submission_id: number;
    test_slug: string;
    test_title: string;
    submitted_at: string;
    overall_estimated_band: number;
  }>;
  submissions: Array<{
    id: number;
    writing_test_slug: string;
    writing_test_title: string;
    category_slug: string;
    category_name: string;
    task1_word_count: number;
    task2_word_count: number;
    time_spent_seconds: number;
    ai_status: AIStatus;
    ai_feedback: WritingAIFeedback | null;
    ai_evaluated_at: string | null;
    created_at: string;
  }>;
}

export function retryWritingAI(
  submissionId: number
): Promise<WritingRetryAIResponse> {
  return apiFetch<WritingRetryAIResponse>(
    `/tests/writing/submissions/${submissionId}/retry-ai/`,
    { method: "POST" }
  );
}

export function fetchMyWritingSubmissions(): Promise<WritingHistoryResponse> {
  return apiFetch<WritingHistoryResponse>("/tests/writing/my-submissions/");
}
