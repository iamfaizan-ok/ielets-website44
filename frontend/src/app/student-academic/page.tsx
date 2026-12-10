"use client";

import { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import {
  Activity,
  ArrowLeft,
  ArrowRight,
  Calendar,
  CheckCircle2,
  Sparkles,
  Wallet,
  XCircle,
} from "lucide-react";
import { BrandLogo } from "@/components/Navbar";
import { useAuth } from "@/context/AuthContext";
import { apiFetch } from "@/lib/apiClient";

type AcademicTab = "mock-test" | "attendance" | "finance";

interface StudentAcademicResponse {
  student: {
    name: string;
    student_code: string;
    email: string;
  };
  finance: {
    total_fee: number;
    paid_amount: number;
    remaining_balance: number;
    payment_status: "Paid" | "Partial" | "Pending";
    course: string | null;
    start_date: string | null;
    payments: Array<{
      id: number;
      amount: number;
      note: string;
      paid_at: string;
    }>;
  };
  attendance: {
    total_sessions: number;
    present_count: number;
    absent_count: number;
    attendance_percentage: number;
    history: Array<{
      date: string;
      is_present: boolean;
      status: "Present" | "Absent";
    }>;
  };
}

function normalizeTab(raw: string | null): AcademicTab {
  if (raw === "attendance" || raw === "finance" || raw === "mock-test") {
    return raw;
  }
  return "mock-test";
}

function formatDate(iso: string | null | undefined): string {
  if (!iso) return "—";
  const dt = new Date(iso);
  if (Number.isNaN(dt.getTime())) return iso;
  return dt.toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

function formatShortMonthDay(iso: string): string {
  const dt = new Date(`${iso}T00:00:00`);
  if (Number.isNaN(dt.getTime())) return iso;
  return dt.toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
  });
}

function StudentAcademicContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { user, loading: authLoading } = useAuth();
  const activeTab = normalizeTab(searchParams.get("tab"));

  const [report, setReport] = useState<StudentAcademicResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!authLoading && !user) {
      router.replace("/login");
    }
  }, [authLoading, user, router]);

  useEffect(() => {
    if (authLoading || !user) return;
    let active = true;
    setLoading(true);
    setError("");
    apiFetch<StudentAcademicResponse>("/accounts/student-academic/")
      .then((data) => {
        if (active) setReport(data);
      })
      .catch((err) => {
        if (active) {
          setError(err instanceof Error ? err.message : "Failed to load academic report.");
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [authLoading, user]);

  function selectTab(next: AcademicTab) {
    router.replace(`/student-academic?tab=${next}`, { scroll: false });
  }

  if (authLoading || !user) {
    return (
      <main className="min-h-screen bg-cream px-4 py-16">
        <div className="site-container text-center text-sm font-semibold text-muted">
          Verifying your student session...
        </div>
      </main>
    );
  }

  const tabs: Array<{ id: AcademicTab; label: string; icon: typeof Activity }> = [
    { id: "mock-test", label: "Mock-Test Progress", icon: Activity },
    { id: "attendance", label: "Attendance", icon: Calendar },
    { id: "finance", label: "Finance", icon: Wallet },
  ];

  const statusBadgeClass =
    report?.finance.payment_status === "Paid"
      ? "border-emerald-200 bg-emerald-50 text-emerald-700"
      : report?.finance.payment_status === "Partial"
        ? "border-amber-200 bg-amber-50 text-amber-800"
        : "border-rose-200 bg-rose-50 text-[#c41e2e]";

  return (
    <main className="min-h-screen bg-cream pb-10">
      {/* Dedicated Header: Logo/Name Left, 3 Academic Tab Buttons Right */}
      <header className="sticky top-0 z-30 border-b border-border bg-surface/95 backdrop-blur-md">
        <div className="site-container flex flex-wrap items-center justify-between gap-4 py-3.5">
          <BrandLogo href="/dashboard" />

          <nav aria-label="Student Academic Sections" className="flex flex-wrap items-center gap-2">
            {tabs.map(({ id, label, icon: Icon }) => {
              const active = activeTab === id;
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => selectTab(id)}
                  aria-pressed={active}
                  className={`inline-flex items-center gap-2 rounded-full px-4 py-2 text-xs font-bold transition-all sm:px-5 sm:py-2.5 sm:text-sm ${
                    active
                      ? "bg-forest text-white shadow-xs"
                      : "border border-border bg-cream/70 text-ink hover:bg-cream-dark hover:text-forest"
                  }`}
                >
                  <Icon className="h-4 w-4" />
                  {label}
                </button>
              );
            })}
          </nav>
        </div>
      </header>

      <div className="site-container space-y-6 pt-6 sm:pt-8">
        {/* Centered Student Academic Report Title & Student Name + ID */}
        <section className="relative rounded-3xl border border-border bg-surface px-6 py-6 text-center shadow-xs sm:px-8 sm:py-7">
          <div className="mb-3 flex justify-center sm:mb-0 sm:justify-start">
            <Link
              href="/dashboard"
              className="inline-flex items-center gap-1.5 rounded-full border border-border bg-cream/70 px-3 py-1 text-xs font-semibold text-forest transition-colors hover:bg-cream-dark hover:text-amber sm:absolute sm:left-6 sm:top-6"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              Back to Dashboard
            </Link>
          </div>
          <h1 className="font-serif text-2xl font-bold tracking-tight text-ink sm:text-3xl">
            Student Academic Report
          </h1>
          <div className="mt-2 flex flex-wrap items-center justify-center gap-2 text-sm font-semibold text-muted">
            <span className="uppercase tracking-wide text-ink">
              {report?.student.name || user.first_name || user.username}
            </span>
            {(report?.student.student_code || user.student_code) && (
              <span className="rounded-md bg-rose-50 px-2.5 py-0.5 font-mono text-xs font-bold text-forest">
                #{report?.student.student_code || user.student_code}
              </span>
            )}
          </div>
        </section>

        {error && (
          <div
            role="alert"
            className="rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-medium text-rose-800"
          >
            {error}
          </div>
        )}

        {loading && activeTab !== "mock-test" ? (
          <div className="rounded-3xl border border-border bg-surface p-12 text-center text-sm font-medium text-muted">
            Loading your {activeTab} report...
          </div>
        ) : activeTab === "finance" && report ? (
          <section className="animate-auth-swap-forward space-y-6">
            <div className="grid gap-4 sm:grid-cols-3">
              <SummaryCard
                label="Total Fee"
                value={`Rs. ${report.finance.total_fee.toLocaleString()}`}
                sub={report.finance.course ? `Course: ${report.finance.course}` : "Enrollment Fee"}
              />
              <SummaryCard
                label="Paid Amount"
                value={`Rs. ${report.finance.paid_amount.toLocaleString()}`}
                sub={`${report.finance.payments.length} payment(s) recorded`}
                accent="emerald"
              />
              <SummaryCard
                label="Remaining / Pending Balance"
                value={`Rs. ${report.finance.remaining_balance.toLocaleString()}`}
                sub={
                  report.finance.start_date
                    ? `Start Date: ${formatDate(report.finance.start_date)}`
                    : "Current balance"
                }
                accent={report.finance.remaining_balance > 0 ? "crimson" : "emerald"}
              />
            </div>

            <div className="overflow-hidden rounded-3xl border border-border bg-surface shadow-xs">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border px-6 py-4">
                <div>
                  <h2 className="font-serif text-lg font-bold text-ink">Payment Breakdown</h2>
                  <p className="text-xs text-muted">
                    Course: {report.finance.course || "Not assigned"} · Start Date:{" "}
                    {formatDate(report.finance.start_date)}
                  </p>
                </div>
                <span
                  className={`inline-flex rounded-full border px-3 py-1 text-xs font-bold ${statusBadgeClass}`}
                >
                  {report.finance.payment_status}
                </span>
              </div>

              {report.finance.payments.length === 0 ? (
                <div className="p-8 text-center text-sm text-muted">
                  No fee payments have been recorded yet.
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-sm">
                    <thead className="border-b border-border bg-cream/70 text-xs font-bold uppercase tracking-wider text-muted">
                      <tr>
                        <th className="px-6 py-3.5">#</th>
                        <th className="px-6 py-3.5">Amount</th>
                        <th className="px-6 py-3.5">Note</th>
                        <th className="px-6 py-3.5">Date</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-border/70">
                      {report.finance.payments.map((p, idx) => (
                        <tr key={p.id} className="hover:bg-cream/40">
                          <td className="px-6 py-3.5 text-xs text-muted">{idx + 1}</td>
                          <td className="px-6 py-3.5 font-semibold text-ink">
                            Rs. {p.amount.toLocaleString()}
                          </td>
                          <td className="px-6 py-3.5 text-muted">{p.note || "Fee installment"}</td>
                          <td className="px-6 py-3.5 text-muted">{formatDate(p.paid_at)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </section>
        ) : activeTab === "attendance" && report ? (
          <section className="animate-auth-swap-forward space-y-6">
            <div className="grid gap-4 sm:grid-cols-4">
              <SummaryCard
                label="Attendance Rate"
                value={`${report.attendance.attendance_percentage}%`}
                sub="Overall presence"
                accent="emerald"
              />
              <SummaryCard
                label="Present"
                value={String(report.attendance.present_count)}
                sub="Sessions attended"
                accent="emerald"
              />
              <SummaryCard
                label="Absent"
                value={String(report.attendance.absent_count)}
                sub="Sessions missed"
                accent={report.attendance.absent_count > 0 ? "crimson" : "default"}
              />
              <SummaryCard
                label="Total Sessions"
                value={String(report.attendance.total_sessions)}
                sub="Recorded classes"
              />
            </div>

            <div className="overflow-hidden rounded-3xl border border-border bg-surface shadow-xs">
              <div className="border-b border-border px-6 py-4">
                <h2 className="font-serif text-lg font-bold text-ink">Attendance Log</h2>
                <p className="text-xs text-muted">
                  Your chronological classroom attendance history
                </p>
              </div>
              {report.attendance.history.length === 0 ? (
                <div className="p-8 text-center text-sm text-muted">
                  No attendance sessions have been marked yet.
                </div>
              ) : (
                <div className="grid grid-cols-2 gap-2.5 p-5 sm:grid-cols-4 md:grid-cols-6">
                  {report.attendance.history.map((row) => (
                    <div
                      key={row.date}
                      title={`${formatDate(row.date)} · ${row.status}`}
                      className={`flex items-center justify-between rounded-xl px-3 py-2.5 text-xs font-semibold ${
                        row.is_present
                          ? "border border-emerald-300 bg-emerald-50 text-emerald-800"
                          : "border-2 border-[#991623] bg-rose-50 text-[#991623]"
                      }`}
                    >
                      <span>{formatShortMonthDay(row.date)}</span>
                      {row.is_present ? (
                        <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
                      ) : (
                        <XCircle className="h-4 w-4 shrink-0 text-[#991623]" />
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          </section>
        ) : (
          <section className="animate-auth-swap-forward rounded-3xl border border-border bg-surface p-8 text-center shadow-xs sm:p-12">
            <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-rose-50 text-forest">
              <Sparkles className="h-6 w-6" />
            </span>
            <span className="mt-4 inline-flex rounded-full border border-border bg-cream px-3 py-1 text-[11px] font-bold uppercase tracking-wider text-forest">
              Coming Soon · Module Ready
            </span>
            <h2 className="mt-3 font-serif text-2xl font-bold text-ink">
              Mock-Test Progress Analytics
            </h2>
            <p className="mx-auto mt-2 max-w-lg text-sm leading-relaxed text-muted">
              Your detailed Mock-Test Progress analytics will be connected here soon. In the
              meantime, you can continue your daily IELTS practice or check your Attendance and
              Finance records above.
            </p>
            <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
              <Link
                href="/practice"
                className="inline-flex items-center gap-2 rounded-full bg-forest px-5 py-2.5 text-sm font-bold text-white transition-colors hover:bg-forest-dark"
              >
                Go to Daily Practice
                <ArrowRight className="h-4 w-4" />
              </Link>
              <button
                type="button"
                onClick={() => selectTab("finance")}
                className="inline-flex items-center gap-2 rounded-full border border-border bg-cream px-5 py-2.5 text-sm font-semibold text-ink hover:bg-cream-dark"
              >
                View Finance
              </button>
              <button
                type="button"
                onClick={() => selectTab("attendance")}
                className="inline-flex items-center gap-2 rounded-full border border-border bg-cream px-5 py-2.5 text-sm font-semibold text-ink hover:bg-cream-dark"
              >
                View Attendance
              </button>
            </div>
          </section>
        )}
      </div>
    </main>
  );
}

function SummaryCard({
  label,
  value,
  sub,
  accent = "default",
}: {
  label: string;
  value: string;
  sub: string;
  accent?: "default" | "emerald" | "crimson";
}) {
  const valueColor =
    accent === "emerald"
      ? "text-emerald-700"
      : accent === "crimson"
        ? "text-[#c41e2e]"
        : "text-ink";
  return (
    <div className="rounded-3xl border border-border bg-surface p-5 shadow-xs">
      <p className="text-xs font-bold uppercase tracking-wider text-muted">{label}</p>
      <p className={`mt-2 font-serif text-2xl font-bold ${valueColor}`}>{value}</p>
      <p className="mt-1 text-xs text-muted">{sub}</p>
    </div>
  );
}

export default function StudentAcademicPage() {
  return (
    <Suspense
      fallback={
        <main className="min-h-screen bg-cream px-4 py-16">
          <div className="site-container text-center text-sm font-semibold text-muted">
            Loading Student Academic Report...
          </div>
        </main>
      }
    >
      <StudentAcademicContent />
    </Suspense>
  );
}
