import { useCallback, useEffect, useState } from "react";
import {
  Activity,
  Calendar,
  CheckCircle2,
  Clock,
  Mail,
  Wallet,
  X,
  XCircle,
} from "lucide-react";
import { fetchStudentStatus, type StudentStatusDetail } from "../api/adminApi";
import type { AdminStudent } from "../data/adminData";

type StatusTab = "performance" | "attendance" | "finance";

function formatDateTime(iso: string | null | undefined): string {
  if (!iso) return "Never logged in";
  const dt = new Date(iso);
  if (Number.isNaN(dt.getTime())) return "Unknown";
  return dt.toLocaleString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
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

export function StudentStatusModal({
  student,
  onClose,
}: {
  student: AdminStudent;
  onClose: () => void;
}) {
  const [activeTab, setActiveTab] = useState<StatusTab>("performance");
  const [detail, setDetail] = useState<StudentStatusDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [closing, setClosing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleAnimatedClose = useCallback(() => {
    setClosing(true);
    window.setTimeout(() => onClose(), 170);
  }, [onClose]);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError(null);
    setActiveTab("performance");
    fetchStudentStatus(student.id)
      .then((res) => {
        if (active) setDetail(res);
      })
      .catch((err) => {
        if (active) {
          setError(err instanceof Error ? err.message : "Failed to load student status.");
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [student.id]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") handleAnimatedClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [handleAnimatedClose]);

  const initials = student.name
    .split(/\s+/)
    .map((p) => p[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`Student status for ${student.name}`}
      onClick={handleAnimatedClose}
      className={`fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 p-4 backdrop-blur-xs transition-opacity duration-200 ${
        closing ? "opacity-0" : "opacity-100"
      }`}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className={`${
          closing ? "animate-admin-modal-exit" : "animate-admin-page-swap"
        } w-full max-w-3xl overflow-hidden rounded-3xl border border-[#c41e2e]/20 bg-[#f5f6f8] shadow-2xl`}
      >
        {/* Student Header & Login Info */}
        <div className="border-b border-slate-200/80 bg-white px-6 py-5">
          <div className="flex items-start justify-between gap-4">
            <div className="flex items-center gap-3.5">
              <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-rose-50 text-sm font-bold text-[#c41e2e]">
                {initials}
              </span>
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="font-serif text-xl font-bold text-slate-900">
                    {student.name}
                  </h2>
                  <span className="rounded-full border border-slate-200 bg-slate-100 px-2.5 py-0.5 font-mono text-xs font-bold text-slate-700">
                    #{student.studentId}
                  </span>
                  <span className="rounded-full bg-rose-50 px-2.5 py-0.5 text-xs font-semibold text-[#c41e2e]">
                    {student.course}
                  </span>
                </div>

                <div className="mt-1.5 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-500">
                  <span className="inline-flex items-center gap-1.5">
                    <Clock className="h-3.5 w-3.5 text-[#c41e2e]" />
                    <strong className="font-semibold text-slate-700">Last Login:</strong>{" "}
                    {loading ? "Loading..." : formatDateTime(detail?.account?.last_login)}
                  </span>
                  {detail?.account?.email && (
                    <span className="inline-flex items-center gap-1.5">
                      <Mail className="h-3.5 w-3.5 text-slate-400" />
                      {detail.account.email}
                    </span>
                  )}
                </div>
              </div>
            </div>

            <button
              type="button"
              onClick={handleAnimatedClose}
              aria-label="Close student status modal"
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-slate-200 text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-900"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          {/* 3 Top Switch Buttons (Same Modal, No Page Navigation) */}
          <div className="mt-4 flex flex-wrap items-center gap-2">
            {(
              [
                { id: "performance", label: "Performance", icon: Activity },
                { id: "attendance", label: "Attendance", icon: Calendar },
                { id: "finance", label: "Finance", icon: Wallet },
              ] as const
            ).map(({ id, label, icon: Icon }) => {
              const active = activeTab === id;
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => setActiveTab(id)}
                  className={`inline-flex items-center gap-2 rounded-full px-4 py-2 text-xs font-bold transition-colors ${
                    active
                      ? "bg-[#c41e2e] text-white shadow-xs"
                      : "border border-slate-200 bg-slate-50 text-slate-600 hover:bg-rose-50 hover:text-[#c41e2e]"
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" />
                  {label}
                </button>
              );
            })}
          </div>
        </div>

        {/* Tab Body */}
        <div className="max-h-[60vh] overflow-y-auto p-6">
          {loading ? (
            <div className="py-10 text-center text-sm font-medium text-slate-500">
              Loading {student.name}&apos;s records...
            </div>
          ) : error ? (
            <div className="rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-medium text-rose-800">
              {error}
            </div>
          ) : detail && activeTab === "performance" ? (
            <div className="space-y-4">
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                <StatCard label="Avg Band" value={detail.performance.average_band?.toString() ?? "—"} />
                <StatCard label="Mock Attempts" value={String(detail.performance.total_attempts)} />
                <StatCard label="Reading Tests" value={String(detail.performance.reading_submissions)} />
                <StatCard label="Writing Tests" value={String(detail.performance.writing_submissions)} />
              </div>

              <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white">
                <div className="border-b border-slate-100 px-4 py-3 text-xs font-bold uppercase tracking-wider text-slate-500">
                  Recent Test Attempts ({student.name})
                </div>
                {detail.performance.recent_attempts.length === 0 ? (
                  <p className="px-4 py-6 text-center text-sm text-slate-500">
                    No test attempts recorded yet for {student.name}.
                  </p>
                ) : (
                  <div className="divide-y divide-slate-100">
                    {detail.performance.recent_attempts.map((a) => (
                      <div key={a.id} className="flex items-center justify-between px-4 py-3 text-sm">
                        <div>
                          <p className="font-semibold text-slate-900">{a.title}</p>
                          <p className="text-xs text-slate-500">
                            {a.module.toUpperCase()} · {formatDateTime(a.created_at)}
                          </p>
                        </div>
                        <span className="rounded-full bg-rose-50 px-3 py-1 font-mono text-xs font-bold text-[#991623]">
                          Band {a.band_score.toFixed(1)}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          ) : detail && activeTab === "attendance" ? (
            <div className="space-y-4">
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                <StatCard label="Present Days" value={String(detail.attendance.present_count)} />
                <StatCard label="Absent Days" value={String(detail.attendance.absent_count)} />
                <StatCard
                  label="Attendance Rate"
                  value={
                    detail.attendance.present_count + detail.attendance.absent_count > 0
                      ? `${Math.round(
                          (detail.attendance.present_count /
                            (detail.attendance.present_count + detail.attendance.absent_count)) *
                            100,
                        )}%`
                      : "—"
                  }
                />
              </div>

              <div className="rounded-2xl border border-slate-200 bg-white p-4">
                <p className="text-xs font-bold uppercase tracking-wider text-slate-500">
                  Last 4 Days ({student.name})
                </p>
                <div className="mt-3 grid grid-cols-2 gap-2.5 sm:grid-cols-4">
                  {detail.attendance.rolling_days.map((d) => (
                    <div
                      key={d.date}
                      className={`flex items-center justify-between rounded-xl border px-3 py-2.5 text-xs font-semibold ${
                        d.present
                          ? "border-emerald-200 bg-emerald-50 text-emerald-800"
                          : "border-rose-200 bg-rose-50 text-rose-800"
                      }`}
                    >
                      <span>{formatDate(d.date)}</span>
                      {d.present ? (
                        <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                      ) : (
                        <XCircle className="h-4 w-4 text-rose-500" />
                      )}
                    </div>
                  ))}
                </div>
              </div>
            </div>
          ) : detail && activeTab === "finance" ? (
            <div className="space-y-4">
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                <StatCard
                  label="Standard Fee"
                  value={`Rs. ${detail.finance.standard_fee.toLocaleString()}`}
                />
                <StatCard
                  label="Paid Amount"
                  value={`Rs. ${detail.finance.paid_amount.toLocaleString()}`}
                />
                <StatCard
                  label="Balance Due"
                  value={`Rs. ${detail.finance.balance_due.toLocaleString()}`}
                />
                <StatCard label="Status" value={detail.finance.fee_status} />
              </div>

              <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white">
                <div className="border-b border-slate-100 px-4 py-3 text-xs font-bold uppercase tracking-wider text-slate-500">
                  Payment History ({student.name})
                </div>
                {detail.finance.payments.length === 0 ? (
                  <p className="px-4 py-6 text-center text-sm text-slate-500">
                    No fee payments recorded yet for {student.name}.
                  </p>
                ) : (
                  <div className="divide-y divide-slate-100">
                    {detail.finance.payments.map((p) => (
                      <div key={p.id} className="flex items-center justify-between px-4 py-3 text-sm">
                        <div>
                          <p className="font-semibold text-slate-900">
                            Rs. {p.amount.toLocaleString()}
                          </p>
                          <p className="text-xs text-slate-500">
                            {p.note || "Fee installment"} · {formatDateTime(p.paid_at)}
                          </p>
                        </div>
                        <span className="rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-semibold text-emerald-700">
                          Recorded
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          ) : null}
        </div>
      </div>
    </div>
  );
}

function StatCard({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-2xl border border-slate-200 bg-white px-4 py-3">
      <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">{label}</p>
      <p className="mt-1 font-serif text-lg font-bold text-slate-900">{value}</p>
    </div>
  );
}
