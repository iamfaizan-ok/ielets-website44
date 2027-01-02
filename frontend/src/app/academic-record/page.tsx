"use client";

import { Suspense, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import {
  Activity,
  Calendar,
  CheckCircle2,
  Clock,
  GraduationCap,
  LayoutGrid,
  LogOut,
  Menu,
  Phone,
  ShieldCheck,
  Wallet,
  X,
  XCircle,
} from "lucide-react";
import { BrandLogo } from "@/components/Navbar";
import { useAuth } from "@/context/AuthContext";
import { apiFetch } from "@/lib/apiClient";

type PortalTab = "overview" | "attendance" | "finance" | "mock-progress";
type AttendanceFilter = "All" | "Present" | "Absent" | "Late";

interface AcademicRecordResponse {
  student: {
    name: string;
    student_code: string;
    email: string;
    course: string | null;
    shift: string | null;
    status: string;
    start_date: string | null;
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
      status: "Present" | "Absent" | "Late";
    }>;
  };
  mock_progress: {
    total_attempts: number;
    completed_attempts: number;
    average_band: number | null;
    recent_attempts: Array<{
      id: number;
      module: string;
      title: string;
      status: string;
      band_score: number | null;
      created_at: string;
    }>;
  };
}

const TABS: Array<{ id: PortalTab; label: string; icon: typeof LayoutGrid }> = [
  { id: "overview", label: "Overview", icon: LayoutGrid },
  { id: "attendance", label: "Attendance", icon: Calendar },
  { id: "finance", label: "Finance", icon: Wallet },
  { id: "mock-progress", label: "Mock-Test Progress", icon: Activity },
];

function normalizeTab(raw: string | null): PortalTab {
  if (
    raw === "overview" ||
    raw === "attendance" ||
    raw === "finance" ||
    raw === "mock-progress"
  ) {
    return raw;
  }
  return "overview";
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

function AcademicRecordPortalContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { user, loading: authLoading, logout } = useAuth();
  const activeTab = normalizeTab(searchParams.get("tab"));

  const [record, setRecord] = useState<AcademicRecordResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [attendanceFilter, setAttendanceFilter] = useState<AttendanceFilter>("All");

  useEffect(() => {
    if (!authLoading && !user) {
      router.replace("/academic-record/login");
    }
  }, [authLoading, user, router]);

  useEffect(() => {
    if (authLoading || !user) return;
    let active = true;
    setLoading(true);
    setError("");
    apiFetch<AcademicRecordResponse>("/accounts/academic-record/")
      .then((data) => {
        if (active) setRecord(data);
      })
      .catch((err) => {
        if (active) {
          setError(
            err instanceof Error ? err.message : "Failed to load academic record."
          );
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [authLoading, user]);

  function selectTab(tab: PortalTab) {
    setMobileNavOpen(false);
    router.replace(`/academic-record?tab=${tab}`, { scroll: false });
  }

  async function handleLogout() {
    setMobileNavOpen(false);
    await logout();
    router.replace("/academic-record/login");
  }

  const filteredAttendance = useMemo(() => {
    const history = record?.attendance.history ?? [];
    if (attendanceFilter === "All") return history;
    return history.filter((item) => item.status === attendanceFilter);
  }, [record, attendanceFilter]);

  if (authLoading || !user) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-cream text-sm font-medium text-muted">
        Verifying student session...
      </div>
    );
  }

  const student = record?.student;
  const finance = record?.finance;
  const attendance = record?.attendance;
  const mock = record?.mock_progress;

  return (
    <div className="min-h-screen flex flex-col bg-cream text-ink overflow-x-clip">
      {/* Compact Brand Header */}
      <header className="sticky top-0 z-30 border-b border-border bg-surface/95 backdrop-blur-md">
        <div className="site-container flex h-14 items-center justify-between gap-2">
          <div className="flex items-center gap-2.5 min-w-0">
            <BrandLogo href="/academic-record" />
            <span className="hidden sm:inline-flex rounded-full bg-forest/10 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-forest">
              Academic Record
            </span>
          </div>

          {/* Desktop Tabs + Logout */}
          <nav className="hidden md:flex items-center gap-1">
            {TABS.map(({ id, label, icon: Icon }) => {
              const active = activeTab === id;
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => selectTab(id)}
                  className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-semibold transition-colors ${
                    active
                      ? "bg-forest text-white shadow-2xs"
                      : "text-muted hover:bg-cream-dark hover:text-ink"
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" />
                  {label}
                </button>
              );
            })}
          </nav>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleLogout}
              className="hidden md:inline-flex items-center gap-1.5 rounded-full border border-border bg-cream px-3 py-1.5 text-xs font-semibold text-ink hover:border-rose-300 hover:bg-rose-50 hover:text-rose-700"
            >
              <LogOut className="h-3.5 w-3.5" />
              Logout
            </button>
            <button
              type="button"
              onClick={() => setMobileNavOpen((prev) => !prev)}
              aria-label="Toggle navigation menu"
              className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-border bg-cream text-ink md:hidden"
            >
              {mobileNavOpen ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
            </button>
          </div>
        </div>

        {/* Mobile Collapsible Nav */}
        {mobileNavOpen && (
          <div className="border-t border-border bg-surface px-4 py-2.5 md:hidden space-y-1.5">
            <div className="grid grid-cols-2 gap-1.5">
              {TABS.map(({ id, label, icon: Icon }) => {
                const active = activeTab === id;
                return (
                  <button
                    key={id}
                    type="button"
                    onClick={() => selectTab(id)}
                    className={`flex items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-semibold ${
                      active
                        ? "bg-forest text-white"
                        : "bg-cream text-ink"
                    }`}
                  >
                    <Icon className="h-3.5 w-3.5 shrink-0" />
                    <span className="truncate">{label}</span>
                  </button>
                );
              })}
            </div>
            <button
              type="button"
              onClick={handleLogout}
              className="flex w-full items-center justify-center gap-1.5 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-bold text-rose-700"
            >
              <LogOut className="h-3.5 w-3.5" />
              Logout
            </button>
          </div>
        )}
      </header>

      <main className="site-container flex-1 py-4 space-y-3.5">
        {error && (
          <div
            role="alert"
            className="rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-semibold text-rose-800"
          >
            {error}
          </div>
        )}

        {/* Student Identity Strip */}
        <section className="rounded-2xl border border-border bg-surface p-3.5 sm:p-4 shadow-2xs">
          <div className="flex flex-wrap items-center justify-between gap-2.5">
            <div className="flex items-center gap-3 min-w-0">
              <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-forest/10 text-forest">
                <GraduationCap className="h-5 w-5" />
              </div>
              <div className="min-w-0">
                <h1 className="truncate font-serif text-lg font-bold text-ink sm:text-xl">
                  {student?.name ||
                    `${user.first_name} ${user.last_name}`.trim() ||
                    user.username}
                </h1>
                <p className="truncate text-xs text-muted">
                  Roll ID:{" "}
                  <span className="font-mono font-bold text-ink">
                    #{student?.student_code || user.student_code || "----"}
                  </span>{" "}
                  • {student?.email || user.email}
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              {student?.course && (
                <span className="rounded-full border border-border bg-cream px-3 py-1 text-[11px] font-semibold text-ink">
                  {student.course}
                </span>
              )}
              {student?.shift && (
                <span className="rounded-full border border-forest/25 bg-forest/10 px-3 py-1 text-[11px] font-semibold text-forest">
                  {student.shift} Shift
                </span>
              )}
              <span
                className={`rounded-full px-3 py-1 text-[11px] font-bold ${
                  student?.status === "Graduated"
                    ? "bg-slate-100 text-slate-700"
                    : "bg-emerald-50 text-emerald-700 border border-emerald-200"
                }`}
              >
                {student?.status || "Active"}
              </span>
            </div>
          </div>
        </section>

        {/* 4 Tight KPI Cards */}
        <section className="grid grid-cols-2 gap-2.5 sm:gap-3 lg:grid-cols-4">
          <div className="rounded-2xl border border-border bg-surface p-3 sm:p-4">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-muted">
              Attendance Rate
            </p>
            <p className="mt-1 font-serif text-2xl font-bold text-ink">
              {loading ? "—" : `${attendance?.attendance_percentage ?? 0}%`}
            </p>
            <p className="text-[11px] text-muted">
              {attendance?.total_sessions ?? 0} total sessions
            </p>
          </div>

          <div className="rounded-2xl border border-border bg-surface p-3 sm:p-4">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-muted">
              Present
            </p>
            <p className="mt-1 font-serif text-2xl font-bold text-emerald-700">
              {loading ? "—" : attendance?.present_count ?? 0}
            </p>
            <p className="text-[11px] text-muted">Marked in class</p>
          </div>

          <div className="rounded-2xl border border-border bg-surface p-3 sm:p-4">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-muted">
              Absent
            </p>
            <p className="mt-1 font-serif text-2xl font-bold text-rose-700">
              {loading ? "—" : attendance?.absent_count ?? 0}
            </p>
            <p className="text-[11px] text-muted">Missed sessions</p>
          </div>

          <div className="rounded-2xl border border-border bg-surface p-3 sm:p-4">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-muted">
              Fee / Finance Status
            </p>
            <p className="mt-1 font-serif text-2xl font-bold text-ink">
              {loading ? "—" : finance?.payment_status || "Pending"}
            </p>
            <p className="text-[11px] text-muted">
              Balance: Rs. {(finance?.remaining_balance ?? 0).toLocaleString()}
            </p>
          </div>
        </section>

        {/* Tabbed Content */}
        {(activeTab === "overview" || activeTab === "attendance") && (
          <section className="rounded-2xl border border-border bg-surface p-3.5 sm:p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Calendar className="h-4 w-4 text-forest" />
                <h2 className="font-serif text-base font-bold text-ink">
                  Attendance Log
                </h2>
              </div>
              <div className="flex flex-wrap items-center gap-1.5">
                {(["All", "Present", "Absent", "Late"] as const).map((status) => (
                  <button
                    key={status}
                    type="button"
                    onClick={() => setAttendanceFilter(status)}
                    className={`rounded-full border px-3 py-1 text-[11px] font-semibold transition-colors ${
                      attendanceFilter === status
                        ? "border-forest bg-forest text-white"
                        : "border-border bg-cream text-muted hover:text-ink"
                    }`}
                  >
                    {status}
                  </button>
                ))}
              </div>
            </div>

            {loading ? (
              <p className="py-6 text-center text-xs text-muted">
                Loading attendance records...
              </p>
            ) : filteredAttendance.length === 0 ? (
              <p className="rounded-xl border border-dashed border-border bg-cream/40 py-6 text-center text-xs text-muted">
                No {attendanceFilter === "All" ? "" : attendanceFilter.toLowerCase()}{" "}
                attendance records found yet.
              </p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-border text-[11px] uppercase tracking-wider text-muted">
                      <th className="py-2 pr-3">Date</th>
                      <th className="py-2 px-3">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border/60">
                    {filteredAttendance.map((row) => (
                      <tr key={row.date}>
                        <td className="py-2 pr-3 font-medium text-ink">
                          {formatDate(row.date)}
                        </td>
                        <td className="py-2 px-3">
                          <span
                            className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                              row.is_present
                                ? "bg-emerald-50 text-emerald-700"
                                : "bg-rose-50 text-rose-700"
                            }`}
                          >
                            {row.is_present ? (
                              <CheckCircle2 className="h-3 w-3" />
                            ) : (
                              <XCircle className="h-3 w-3" />
                            )}
                            {row.status}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        )}

        {(activeTab === "overview" || activeTab === "finance") && (
          <section className="rounded-2xl border border-border bg-surface p-3.5 sm:p-4 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Wallet className="h-4 w-4 text-forest" />
                <h2 className="font-serif text-base font-bold text-ink">
                  Finance Summary
                </h2>
              </div>
              <span className="text-[11px] font-semibold text-muted">
                Read-only ledger
              </span>
            </div>

            <div className="grid grid-cols-3 gap-2.5">
              <div className="rounded-xl border border-border bg-cream/50 p-2.5">
                <p className="text-[10px] font-semibold uppercase text-muted">
                  Total Fee
                </p>
                <p className="mt-0.5 text-sm font-bold text-ink">
                  Rs. {(finance?.total_fee ?? 0).toLocaleString()}
                </p>
              </div>
              <div className="rounded-xl border border-border bg-cream/50 p-2.5">
                <p className="text-[10px] font-semibold uppercase text-muted">
                  Paid
                </p>
                <p className="mt-0.5 text-sm font-bold text-emerald-700">
                  Rs. {(finance?.paid_amount ?? 0).toLocaleString()}
                </p>
              </div>
              <div className="rounded-xl border border-border bg-cream/50 p-2.5">
                <p className="text-[10px] font-semibold uppercase text-muted">
                  Remaining
                </p>
                <p className="mt-0.5 text-sm font-bold text-rose-700">
                  Rs. {(finance?.remaining_balance ?? 0).toLocaleString()}
                </p>
              </div>
            </div>

            {!finance?.payments?.length ? (
              <p className="rounded-xl border border-dashed border-border bg-cream/40 py-5 text-center text-xs text-muted">
                No fee receipts recorded yet.
              </p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-border text-[11px] uppercase tracking-wider text-muted">
                      <th className="py-2 pr-3">Date</th>
                      <th className="py-2 px-3">Amount</th>
                      <th className="py-2 pl-3">Note</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border/60">
                    {finance.payments.map((p) => (
                      <tr key={p.id}>
                        <td className="py-2 pr-3 font-medium text-ink">
                          {formatDate(p.paid_at)}
                        </td>
                        <td className="py-2 px-3 font-bold text-emerald-700">
                          Rs. {p.amount.toLocaleString()}
                        </td>
                        <td className="py-2 pl-3 text-muted">{p.note || "Tuition installment"}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        )}

        {(activeTab === "overview" || activeTab === "mock-progress") && (
          <section className="rounded-2xl border border-border bg-surface p-3.5 sm:p-4 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Activity className="h-4 w-4 text-forest" />
                <h2 className="font-serif text-base font-bold text-ink">
                  Mock-Test Progress
                </h2>
              </div>
              <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-muted">
                <ShieldCheck className="h-3.5 w-3.5 text-forest" />
                Read-only summary
              </span>
            </div>

            <div className="grid grid-cols-3 gap-2.5">
              <div className="rounded-xl border border-border bg-cream/50 p-2.5">
                <p className="text-[10px] font-semibold uppercase text-muted">
                  Average Band
                </p>
                <p className="mt-0.5 text-sm font-bold text-ink">
                  {mock?.average_band != null ? mock.average_band.toFixed(1) : "—"}
                </p>
              </div>
              <div className="rounded-xl border border-border bg-cream/50 p-2.5">
                <p className="text-[10px] font-semibold uppercase text-muted">
                  Completed
                </p>
                <p className="mt-0.5 text-sm font-bold text-ink">
                  {mock?.completed_attempts ?? 0}
                </p>
              </div>
              <div className="rounded-xl border border-border bg-cream/50 p-2.5">
                <p className="text-[10px] font-semibold uppercase text-muted">
                  Total Attempts
                </p>
                <p className="mt-0.5 text-sm font-bold text-ink">
                  {mock?.total_attempts ?? 0}
                </p>
              </div>
            </div>

            {!mock?.recent_attempts?.length ? (
              <p className="rounded-xl border border-dashed border-border bg-cream/40 py-5 text-center text-xs text-muted">
                No mock-test attempts recorded yet.
              </p>
            ) : (
              <div className="grid gap-2 sm:grid-cols-2">
                {mock.recent_attempts.map((a) => (
                  <div
                    key={a.id}
                    className="flex items-center justify-between gap-2 rounded-xl border border-border bg-cream/40 px-3 py-2.5 text-xs"
                  >
                    <div className="min-w-0">
                      <p className="truncate font-semibold text-ink">{a.title}</p>
                      <p className="text-[11px] text-muted">
                        {a.module} • {formatDate(a.created_at)}
                      </p>
                    </div>
                    <span className="shrink-0 rounded-full bg-forest/10 px-2.5 py-0.5 text-[11px] font-bold text-forest">
                      {a.band_score != null ? `Band ${a.band_score.toFixed(1)}` : a.status}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </section>
        )}
      </main>

      {/* Clean Minimal College Footer */}
      <footer className="border-t border-border bg-surface py-4 text-xs text-muted">
        <div className="site-container flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
            <span className="inline-flex items-center gap-1.5 font-medium text-ink">
              <Clock className="h-3.5 w-3.5 text-forest" />
              Shifts: Morning 9:00 AM - 11:00 AM • Evening 4:00 PM - 7:00 PM
            </span>
            <span className="inline-flex items-center gap-1.5">
              <Phone className="h-3.5 w-3.5 text-forest" />
              Admin Support: Prime IELTS College Office
            </span>
          </div>
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px]">
            <span>© {new Date().getFullYear()} Prime IELTS College</span>
            <Link href="/privacy" className="hover:underline">
              Privacy &amp; Academic Notice
            </Link>
          </div>
        </div>
      </footer>
    </div>
  );
}

export default function AcademicRecordPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen flex items-center justify-center bg-cream text-sm text-muted">
          Loading academic record...
        </div>
      }
    >
      <AcademicRecordPortalContent />
    </Suspense>
  );
}
