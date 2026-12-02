"use client";

import { useEffect, useState, type ReactNode } from "react";
import Link from "next/link";
import {
  ArrowUpRight,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  RotateCcw,
  Search,
  Star,
} from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import {
  fetchTestCategories,
  type PaginatedTestsResponse,
  type TestCategoryDto,
} from "@/services/testBankService";
import { useGlobalLoading } from "./BrandLoadingOverlay";
import { WritingTracker } from "./WritingTracker";

const PAGE_SIZE = 15;

export interface SeriesMeta {
  name: string;
  featured?: boolean;
  description: string;
}

export interface LibraryTestItem {
  id: number;
  title: string;
  slug: string;
  module_scope: "academic" | "general";
}

function toBookSlug(name: string): string {
  return name.toLowerCase().replace(/\s+/g, "-");
}

export function TestBankLibrary<T extends LibraryTestItem>({
  pageTitle,
  pageSubtitle,
  trackerStorageKey,
  seriesList,
  allSeriesTitle,
  allSeriesDescription,
  emptyMessage,
  loadErrorMessage,
  searchInputId,
  baseHref,
  moduleType,
  initialQuery = "",
  fetcher,
  renderSubtitle,
  footerSlot,
}: {
  pageTitle?: string;
  pageSubtitle?: string;
  trackerStorageKey?: string;
  seriesList: SeriesMeta[];
  allSeriesTitle: string;
  allSeriesDescription: string;
  emptyMessage: string;
  loadErrorMessage: string;
  searchInputId: string;
  baseHref: string;
  moduleType?: "reading" | "writing";
  initialQuery?: string;
  fetcher: (params: {
    category?: string;
    page?: number;
    search?: string;
    pageSize?: number;
  }) => Promise<PaginatedTestsResponse<T>>;
  renderSubtitle: (item: T) => string;
  footerSlot?: ReactNode;
}) {
  const { user } = useAuth();
  const [selectedBook, setSelectedBook] = useState<string>("All");
  const [searchInput, setSearchInput] = useState(initialQuery);
  const [appliedQuery, setAppliedQuery] = useState(initialQuery);
  const [page, setPage] = useState(1);

  const [data, setData] = useState<PaginatedTestsResponse<T> | null>(null);
  const [categoryStats, setCategoryStats] = useState<Record<string, TestCategoryDto>>({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  useGlobalLoading("test-bank-search", loading);

  useEffect(() => {
    let active = true;
    fetchTestCategories(moduleType)
      .then((cats) => {
        if (!active) return;
        const map: Record<string, TestCategoryDto> = {};
        for (const c of cats) {
          map[c.slug] = c;
        }
        setCategoryStats(map);
      })
      .catch(() => {
        if (active) setCategoryStats({});
      });
    return () => {
      active = false;
    };
  }, [moduleType, user?.id]);

  useEffect(() => {
    let active = true;
    const isCompletedTab = selectedBook === "Completed Tests";
    const categorySlug =
      selectedBook === "All"
        ? "all"
        : isCompletedTab
          ? "completed"
          : toBookSlug(selectedBook);

    Promise.resolve().then(() => {
      if (active) {
        setLoading(true);
        setError("");
      }
    });

    fetcher({
      category: categorySlug,
      page,
      search: appliedQuery,
      pageSize: isCompletedTab ? 50 : PAGE_SIZE,
    })
      .then((res) => {
        if (active) setData(res);
      })
      .catch((err) => {
        if (active) {
          setError(err instanceof Error ? err.message : loadErrorMessage);
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [selectedBook, page, appliedQuery, fetcher, loadErrorMessage, user?.id]);

  const isCompletedTab = selectedBook === "Completed Tests";
  const activeSeries = seriesList.find((s) => s.name === selectedBook);
  const completedCount = Object.values(categoryStats).reduce(
    (sum, cat) => sum + (cat.solved_tests ?? 0),
    0
  );
  const totalModuleTests = Object.values(categoryStats).reduce(
    (sum, cat) => sum + (cat.total_tests ?? 0),
    0
  );
  const completedProgressPercent =
    totalModuleTests > 0
      ? Math.min(100, Math.round((completedCount / totalModuleTests) * 1000) / 10)
      : 0;
  const activePageSize = isCompletedTab ? 50 : PAGE_SIZE;
  const totalCount = data?.count ?? 0;
  const totalPages = Math.max(1, Math.ceil(totalCount / activePageSize));
  const startItem = totalCount === 0 ? 0 : (page - 1) * activePageSize + 1;
  const endItem = Math.min(page * activePageSize, totalCount);

  function selectBook(name: string) {
    setSelectedBook(name);
    setPage(1);
  }

  return (
    <section className="site-container pt-6 pb-10 sm:px-6 lg:px-10 xl:px-12 sm:pt-8 space-y-8">
      {pageTitle && (
        <header className="text-center">
          <h1 className="font-serif text-3xl font-bold tracking-tight text-ink sm:text-4xl">
            {pageTitle}
          </h1>
          {pageSubtitle && (
            <p className="mx-auto mt-2 max-w-2xl text-sm text-muted">
              {pageSubtitle}
            </p>
          )}
        </header>
      )}
      {/* Full-width category pills starting from the left edge */}
      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          onClick={() => selectBook("All")}
          className={`rounded-xl px-3.5 py-2 text-xs font-bold transition-colors ${
            selectedBook === "All"
              ? "bg-forest text-white"
              : "border border-border bg-surface text-ink hover:bg-cream-dark"
          }`}
        >
          All
        </button>

        {seriesList.map((series) => {
          const active = selectedBook === series.name;
          const catSlug = toBookSlug(series.name);
          const stat = categoryStats[catSlug];
          const progressPercent = Math.min(
            100,
            Math.max(0, stat?.progress_percent ?? 0)
          );
          const solved = stat?.solved_tests ?? 0;
          const total = stat?.total_tests ?? 0;
          return (
            <button
              key={series.name}
              type="button"
              onClick={() => selectBook(series.name)}
              title={
                total > 0
                  ? `${solved} / ${total} completed (${progressPercent}%)`
                  : series.name
              }
              className={`relative overflow-hidden inline-flex items-center gap-1.5 rounded-xl border px-3.5 py-2 text-xs font-semibold transition-colors ${
                active
                  ? "border-forest bg-forest text-white"
                  : "border-border bg-surface text-ink hover:bg-cream-dark"
              }`}
            >
              <span
                aria-hidden="true"
                className={`pointer-events-none absolute inset-y-0 left-0 ${
                  active
                    ? "bg-forest-dark"
                    : "bg-forest/20"
                } ${
                  progressPercent > 0 && progressPercent < 100
                    ? active
                      ? "border-r border-white/45"
                      : "border-r border-forest/50"
                    : ""
                }`}
                style={{
                  width: `${progressPercent}%`,
                  transition: "width 0.3s ease",
                }}
              />
              <span className="relative z-10 inline-flex items-center gap-1.5">
                {series.name}
                {series.featured && (
                  <Star
                    className={`h-3 w-3 ${
                      active ? "fill-amber text-amber" : "fill-forest/80 text-forest"
                    }`}
                  />
                )}
              </span>
            </button>
          );
        })}

        <button
          type="button"
          onClick={() => selectBook("Completed Tests")}
          title={
            totalModuleTests > 0
              ? `${completedCount} / ${totalModuleTests} completed (${completedProgressPercent}%)`
              : `${completedCount} completed`
          }
          className={`relative overflow-hidden inline-flex items-center gap-1.5 rounded-xl border px-3.5 py-2 text-xs font-semibold transition-colors sm:ml-auto ${
            isCompletedTab
              ? "border-forest bg-forest text-white"
              : "border-border bg-surface text-ink hover:bg-cream-dark"
          }`}
        >
          <span
            aria-hidden="true"
            className={`pointer-events-none absolute inset-y-0 left-0 ${
              isCompletedTab ? "bg-forest-dark" : "bg-forest/20"
            } ${
              completedProgressPercent > 0 && completedProgressPercent < 100
                ? isCompletedTab
                  ? "border-r border-white/45"
                  : "border-r border-forest/50"
                : ""
            }`}
            style={{
              width: `${completedProgressPercent}%`,
              transition: "width 0.3s ease",
            }}
          />
          <span className="relative z-10 inline-flex items-center gap-1.5">
            <CheckCircle2
              className={`h-3.5 w-3.5 ${
                isCompletedTab ? "text-white" : "text-forest"
              }`}
            />
            Completed Tests
            <span
              className={`rounded-full px-1.5 py-0.5 text-[10px] font-bold leading-none ${
                isCompletedTab
                  ? "bg-white/20 text-white"
                  : "bg-forest/15 text-forest"
              }`}
            >
              {completedCount}
            </span>
          </span>
        </button>
      </div>

      {/* Filters + Practice Track aligned level with All Test Series card */}
      <div className="grid gap-6 lg:grid-cols-12 items-start">
        <aside className="lg:col-span-3 space-y-5">
          <div className="rounded-3xl border border-forest/15 bg-surface p-5">
            <h2 className="font-serif text-xl font-semibold text-ink">Filters</h2>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                setAppliedQuery(searchInput);
                setPage(1);
              }}
              className="mt-4 space-y-3"
            >
              <label
                htmlFor={searchInputId}
                className="block text-xs font-semibold text-ink"
              >
                Search
              </label>
              <div className="relative">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted" />
                <input
                  id={searchInputId}
                  type="text"
                  value={searchInput}
                  onChange={(e) => {
                    setSearchInput(e.target.value);
                    setAppliedQuery(e.target.value);
                    setPage(1);
                  }}
                  placeholder="Search books or tests..."
                  className="w-full rounded-xl border border-border bg-cream/50 py-2 pl-8 pr-3 text-xs text-ink placeholder:text-muted/70 focus:border-forest focus:bg-surface focus:outline-none"
                />
              </div>
              <p className="text-[11px] leading-snug text-muted">
                Search across book names or test numbers.
              </p>
              <button
                type="submit"
                className="w-full rounded-xl bg-forest py-2.5 text-xs font-bold text-white shadow-xs transition-colors hover:bg-forest-dark"
              >
                Filter
              </button>
            </form>
          </div>

          <WritingTracker storageKey={trackerStorageKey} moduleType={moduleType} />
        </aside>

        <div className="lg:col-span-9">
          <div className="rounded-3xl border border-forest/15 bg-surface p-5 sm:p-6">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-xs font-medium text-muted">
                Showing:{" "}
                <strong className="text-ink">
                  {selectedBook === "All" ? "All Tests" : selectedBook}
                </strong>
                {!loading && totalCount > 0 && (
                  <span className="ml-2 text-muted">
                    ({startItem}–{endItem} of {totalCount})
                  </span>
                )}
                {!loading && !isCompletedTab && (data?.cooldown_hidden_count ?? 0) > 0 && (
                  <span className="ml-2 rounded-full bg-emerald-50 px-2.5 py-0.5 text-[11px] font-semibold text-forest">
                    {data?.cooldown_hidden_count} completed (in Completed Tests)
                  </span>
                )}
              </p>

              {totalPages > 1 && (
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    disabled={page <= 1 || loading}
                    onClick={() => setPage((p) => Math.max(1, p - 1))}
                    aria-label="Previous page"
                    className="flex h-8 w-8 items-center justify-center rounded-full border border-border bg-cream/60 text-ink transition-colors hover:bg-cream-dark disabled:opacity-40"
                  >
                    <ChevronLeft className="h-4 w-4" />
                  </button>
                  <span className="px-1.5 text-xs font-semibold text-ink">
                    {page} / {totalPages}
                  </span>
                  <button
                    type="button"
                    disabled={page >= totalPages || loading}
                    onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                    aria-label="Next page"
                    className="flex h-8 w-8 items-center justify-center rounded-full border border-border bg-cream/60 text-ink transition-colors hover:bg-cream-dark disabled:opacity-40"
                  >
                    <ChevronRight className="h-4 w-4" />
                  </button>
                </div>
              )}
            </div>

            <div className="mt-3">
              <h2 className="font-serif text-xl font-semibold text-ink sm:text-2xl">
                {isCompletedTab
                  ? "Completed Tests"
                  : activeSeries
                    ? activeSeries.name
                    : allSeriesTitle}
              </h2>
              <p className="mt-1 text-xs leading-relaxed text-muted">
                {isCompletedTab
                  ? "All tests you have already submitted in this module. Click Retake on any card to practise it again."
                  : activeSeries
                    ? activeSeries.description
                    : allSeriesDescription}
              </p>
            </div>

            {error && (
              <p
                role="alert"
                className="mt-4 rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-medium text-rose-800"
              >
                {error}
              </p>
            )}

            {loading ? (
              <div className="mt-5 grid gap-3.5 sm:grid-cols-2 lg:grid-cols-3">
                {Array.from({ length: 6 }).map((_, i) => (
                  <div
                    key={i}
                    className="h-28 animate-pulse rounded-2xl border border-border bg-cream/60"
                  />
                ))}
              </div>
            ) : !data || data.results.length === 0 ? (
              <div className="mt-5 rounded-2xl border border-dashed border-border bg-cream/40 px-6 py-10 text-center">
                <p className="font-serif text-base font-semibold text-ink">
                  {isCompletedTab
                    ? user
                      ? "You haven't completed any tests in this module yet."
                      : "Sign in to view your completed tests and retake history."
                    : emptyMessage}
                </p>
                <button
                  type="button"
                  onClick={() => {
                    setSelectedBook("All");
                    setSearchInput("");
                    setAppliedQuery("");
                    setPage(1);
                  }}
                  className="mt-3 inline-flex rounded-full border border-border bg-surface px-4 py-1.5 text-xs font-semibold text-ink hover:bg-cream-dark"
                >
                  {isCompletedTab ? "Browse Available Tests" : "Reset Filters"}
                </button>
              </div>
            ) : (
              <div className="mt-5 grid gap-3.5 sm:grid-cols-2 lg:grid-cols-3">
                {data.results.map((test) => (
                  <Link
                    key={test.id}
                    href={`${baseHref}/${encodeURIComponent(test.slug)}`}
                    className="group flex items-start justify-between gap-3 rounded-2xl border border-border bg-surface p-4 transition-all hover:-translate-y-0.5 hover:border-forest hover:shadow-xs"
                  >
                    <div className="min-w-0">
                      <h3 className="text-sm font-bold leading-snug text-ink group-hover:text-forest transition-colors">
                        {test.title}
                      </h3>
                      <p className="mt-1.5 text-xs text-muted">
                        {renderSubtitle(test)}
                      </p>
                    </div>
                    {isCompletedTab ? (
                      <span className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-forest/30 bg-forest/10 px-2.5 py-1.5 text-[11px] font-bold text-forest transition-colors group-hover:bg-forest group-hover:text-white">
                        <RotateCcw className="h-3 w-3" />
                        Retake
                      </span>
                    ) : (
                      <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-border bg-cream text-muted transition-colors group-hover:border-forest/30 group-hover:bg-forest/10 group-hover:text-forest">
                        <ArrowUpRight className="h-4 w-4" />
                      </span>
                    )}
                  </Link>
                ))}
              </div>
            )}

            {totalPages > 1 && !loading && (
              <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-border pt-4">
                <p className="text-xs text-muted">
                  Showing{" "}
                  <strong className="text-ink">
                    {startItem}–{endItem}
                  </strong>{" "}
                  of <strong className="text-ink">{totalCount}</strong> tests
                </p>

                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    disabled={page <= 1}
                    onClick={() => setPage((p) => Math.max(1, p - 1))}
                    aria-label="Previous tests"
                    className="inline-flex items-center gap-1 rounded-xl border border-border bg-surface px-3 py-1.5 text-xs font-semibold text-ink transition-colors hover:bg-cream-dark disabled:opacity-40"
                  >
                    <ChevronLeft className="h-3.5 w-3.5" />
                    Prev
                  </button>

                  {Array.from({ length: totalPages }, (_, idx) => idx + 1).map(
                    (num) => (
                      <button
                        key={num}
                        type="button"
                        onClick={() => setPage(num)}
                        className={`h-8 min-w-8 rounded-xl px-2.5 text-xs font-bold transition-colors ${
                          num === page
                            ? "bg-forest text-white"
                            : "border border-border bg-surface text-ink hover:bg-cream-dark"
                        }`}
                      >
                        {num}
                      </button>
                    )
                  )}

                  <button
                    type="button"
                    disabled={page >= totalPages}
                    onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                    aria-label="Next tests"
                    className="inline-flex items-center gap-1 rounded-xl border border-border bg-surface px-3 py-1.5 text-xs font-semibold text-ink transition-colors hover:bg-cream-dark disabled:opacity-40"
                  >
                    Next
                    <ChevronRight className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>

      {footerSlot}
    </section>
  );
}
