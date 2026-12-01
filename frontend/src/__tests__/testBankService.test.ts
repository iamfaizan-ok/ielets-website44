import assert from "node:assert/strict";
import { afterEach, describe, it } from "node:test";
import { READING_TESTS } from "@/data/readingTests";
import {
  formatMinutesOutOfBudget,
  getReadingBandDescriptor,
  getReadingOptionVariant,
} from "@/components/ReadingProgressSection";
import {
  fetchMyReadingSubmissions,
  fetchMyWritingSubmissions,
  fetchRandomWritingTest,
  fetchReadingTests,
  fetchWritingTests,
  requestReadingAIReview,
  retryWritingAI,
  submitReadingTest,
  submitWritingTest,
} from "@/services/testBankService";

const originalFetch = globalThis.fetch;

describe("testBankService", () => {
  afterEach(() => {
    globalThis.fetch = originalFetch;
  });

  it("fetchWritingTests passes category, page, page_size, and search params", async () => {
    const calls: Array<[string, RequestInit | undefined]> = [];
    globalThis.fetch = (async (url: string | URL | Request, init?: RequestInit) => {
      calls.push([String(url), init]);
      return {
        ok: true,
        status: 200,
        json: async () => ({
          count: 1,
          next: null,
          previous: null,
          cooldown_hidden_count: 2,
          results: [],
        }),
      } as Response;
    }) as typeof fetch;

    const res = await fetchWritingTests({
      category: "cambridge-academic",
      page: 2,
      pageSize: 15,
      search: "bar chart",
    });

    assert.equal(res.cooldown_hidden_count, 2);
    const [calledUrl] = calls[0];
    assert.match(calledUrl, /\/tests\/writing\/\?/);
    assert.match(calledUrl, /category=cambridge-academic/);
    assert.match(calledUrl, /page=2/);
    assert.match(calledUrl, /page_size=15/);
    assert.match(calledUrl, /search=bar\+chart/);
  });

  it("fetchRandomWritingTest encodes category slug", async () => {
    const calls: string[] = [];
    globalThis.fetch = (async (url: string | URL | Request) => {
      calls.push(String(url));
      return {
        ok: true,
        status: 200,
        json: async () => ({ slug: "cambridge-academic-writing-4" }),
      } as Response;
    }) as typeof fetch;

    const res = await fetchRandomWritingTest("cambridge-academic");
    assert.equal(res.slug, "cambridge-academic-writing-4");
    assert.match(calls[0], /\/tests\/writing\/cambridge-academic\/random-test\//);
  });

  it("submitWritingTest posts task1 and task2 responses and returns ai_status", async () => {
    const calls: Array<[string, RequestInit | undefined]> = [];
    globalThis.fetch = (async (url: string | URL | Request, init?: RequestInit) => {
      calls.push([String(url), init]);
      return {
        ok: true,
        status: 201,
        json: async () => ({
          submission_id: 99,
          ai_status: "completed",
          ai_feedback: { overall_band: 7.5 },
        }),
      } as Response;
    }) as typeof fetch;

    const res = await submitWritingTest("cambridge-academic-writing-1", {
      task1_response: "Task 1 body",
      task2_response: "Task 2 body",
      time_spent_seconds: 1200,
    });

    assert.equal(res.submission_id, 99);
    assert.equal(res.ai_status, "completed");
    const [calledUrl, init] = calls[0];
    assert.match(calledUrl, /\/tests\/writing\/cambridge-academic-writing-1\/submit\//);
    assert.equal(init?.method, "POST");
    assert.deepEqual(JSON.parse(String(init?.body)), {
      task1_response: "Task 1 body",
      task2_response: "Task 2 body",
      time_spent_seconds: 1200,
    });
  });

  it("retryWritingAI and fetchMyWritingSubmissions hit expected endpoints", async () => {
    const calls: Array<[string, RequestInit | undefined]> = [];
    globalThis.fetch = (async (url: string | URL | Request, init?: RequestInit) => {
      calls.push([String(url), init]);
      return {
        ok: true,
        status: 200,
        json: async () => ({ total_completed: 3, cooldown_test_ids: [1, 2, 3] }),
      } as Response;
    }) as typeof fetch;

    const history = await fetchMyWritingSubmissions();
    assert.equal(history.total_completed, 3);
    assert.match(calls[0][0], /\/tests\/writing\/my-submissions\//);

    await retryWritingAI(42);
    assert.match(calls[1][0], /\/tests\/writing\/submissions\/42\/retry-ai\//);
    assert.equal(calls[1][1]?.method, "POST");
  });

  it("READING_TESTS entries have valid route ids and book names", () => {
    assert.ok(READING_TESTS.length > 0);
    for (const item of READING_TESTS) {
      assert.ok(item.id.trim().length > 0);
      expectNonEmpty(item.book);
    }
  });

  it("reading endpoints (list, submit, ai-review, my-submissions) hit expected paths", async () => {
    const calls: Array<[string, RequestInit | undefined]> = [];
    globalThis.fetch = (async (url: string | URL | Request, init?: RequestInit) => {
      calls.push([String(url), init]);
      return {
        ok: true,
        status: 200,
        json: async () => ({ count: 0, results: [], score: 1, total_questions: 1 }),
      } as Response;
    }) as typeof fetch;

    await fetchReadingTests({ category: "cambridge-academic", page: 1 });
    assert.match(calls[0][0], /\/tests\/reading\/\?category=cambridge-academic/);

    await submitReadingTest("cambridge-academic-reading-1", {
      answers: { "1": "TRUE" },
      time_spent_seconds: 600,
    });
    assert.match(calls[1][0], /\/tests\/reading\/cambridge-academic-reading-1\/submit\//);
    assert.equal(calls[1][1]?.method, "POST");

    await requestReadingAIReview(12);
    assert.match(calls[2][0], /\/tests\/reading\/submissions\/12\/ai-review\//);
    assert.equal(calls[2][1]?.method, "POST");

    await fetchMyReadingSubmissions();
    assert.match(calls[3][0], /\/tests\/reading\/my-submissions\//);
  });

  it("formatMinutesOutOfBudget formats 30 min out of 60 min accurately", () => {
    const res = formatMinutesOutOfBudget(1800, 60);
    assert.equal(res.minsUsed, 30);
    assert.equal(res.budgetMins, 60);
    assert.equal(res.pct, 50);
    assert.equal(res.label, "30 / 60 min (50%)");
  });

  it("getReadingOptionVariant highlights wrong choices and correct answers cleanly", () => {
    assert.equal(getReadingOptionVariant("TRUE", "TRUE"), "selected");
    assert.equal(getReadingOptionVariant("FALSE", "TRUE"), "neutral");

    const wrongQr = {
      number: "1",
      passage_number: 1,
      type: "tfng",
      prompt: "Q1",
      user_answer: "FALSE",
      correct_answer: "TRUE",
      is_correct: false,
      explanation: "",
    };
    assert.equal(
      getReadingOptionVariant("TRUE", "FALSE", wrongQr),
      "wrong_correct_answer"
    );
    assert.equal(
      getReadingOptionVariant("FALSE", "FALSE", wrongQr),
      "wrong_user_choice"
    );
    assert.equal(
      getReadingOptionVariant("NOT GIVEN", "FALSE", wrongQr),
      "neutral"
    );
  });

  it("getReadingBandDescriptor returns official IELTS band tiers", () => {
    assert.equal(getReadingBandDescriptor(8.5), "Very Good – Expert User");
    assert.equal(getReadingBandDescriptor(6.5), "Competent – Good User");
    assert.equal(getReadingBandDescriptor(3.0), "Developing User");
  });

  it("deduplicates concurrent 401 token refresh calls into a single refresh request", async () => {
    const g = globalThis as unknown as { window?: unknown; localStorage?: Storage };
    const prevWindow = g.window;
    const prevStorage = g.localStorage;
    const store = new Map<string, string>([
      ["bandora_access_token", "expired-access"],
      ["bandora_refresh_token", "valid-refresh"],
    ]);
    g.window = { location: { hostname: "localhost" } };
    g.localStorage = {
      getItem: (k: string) => store.get(k) ?? null,
      setItem: (k: string, v: string) => {
        store.set(k, v);
      },
      removeItem: (k: string) => {
        store.delete(k);
      },
      clear: () => store.clear(),
      key: () => null,
      length: 0,
    };

    try {
      let refreshCount = 0;
      globalThis.fetch = (async (url: string | URL | Request, init?: RequestInit) => {
        const target = String(url);
        if (target.endsWith("/accounts/token/refresh/")) {
          refreshCount += 1;
          await new Promise((r) => setTimeout(r, 15));
          return {
            ok: true,
            status: 200,
            json: async () => ({ access: "fresh-access", refresh: "fresh-refresh" }),
          } as Response;
        }
        const headers = new Headers(init?.headers);
        if (headers.get("Authorization") === "Bearer expired-access") {
          return { ok: false, status: 401, json: async () => ({ detail: "expired" }) } as Response;
        }
        return { ok: true, status: 200, json: async () => ({ ok: true }) } as Response;
      }) as typeof fetch;

      const [a, b] = await Promise.all([
        fetchMyWritingSubmissions(),
        fetchMyReadingSubmissions(),
      ]);
      assert.ok(a && b);
      assert.equal(refreshCount, 1);
    } finally {
      if (prevWindow === undefined) delete g.window;
      else g.window = prevWindow;
      if (prevStorage === undefined) delete g.localStorage;
      else g.localStorage = prevStorage;
    }
  });
});

function expectNonEmpty(value: string) {
  assert.ok(value.trim().length > 0);
}
