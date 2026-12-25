import { useCallback, useEffect, useState, type FormEvent } from "react";
import { createPortal } from "react-dom";
import {
  Activity,
  Calendar,
  CheckCircle2,
  Clock,
  Mail,
  Mic,
  Pencil,
  Plus,
  Wallet,
  X,
  XCircle,
} from "lucide-react";
import {
  fetchStudentStatus,
  recordStudentPayment,
  saveRollingAttendance,
  type RollingAttendanceEntry,
  type StudentStatusDetail,
} from "../api/adminApi";
import { useAdmin } from "../context/AdminContext";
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

function formatShortMonthDay(iso: string | null | undefined): string {
  if (!iso) return "—";
  const dt = new Date(`${iso}T00:00:00`);
  if (Number.isNaN(dt.getTime())) return iso;
  return dt.toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
  });
}

export function StudentStatusModal({
  student,
  onClose,
}: {
  student: AdminStudent;
  onClose: () => void;
}) {
  const { refreshStudents } = useAdmin();
  const [activeTab, setActiveTab] = useState<StatusTab>("performance");
  const [detail, setDetail] = useState<StudentStatusDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [closing, setClosing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [paymentModalOpen, setPaymentModalOpen] = useState(false);
  const [feeAmountInput, setFeeAmountInput] = useState("");
  const [feeNoteInput, setFeeNoteInput] = useState("");
  const [paymentError, setPaymentError] = useState<string | null>(null);
  const [savingPayment, setSavingPayment] = useState(false);

  const [editingAttendance, setEditingAttendance] = useState(false);
  const [attendanceDraft, setAttendanceDraft] = useState<RollingAttendanceEntry[]>([]);
  const [savingAttendance, setSavingAttendance] = useState(false);
  const [attendanceError, setAttendanceError] = useState<string | null>(null);

  const handleAnimatedClose = useCallback(() => {
    setClosing(true);
    window.setTimeout(() => onClose(), 170);
  }, [onClose]);

  const loadDetail = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetchStudentStatus(student.id);
      setDetail(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load student status.");
    } finally {
      setLoading(false);
    }
  }, [student.id]);

  useEffect(() => {
    setActiveTab("performance");
    setPaymentModalOpen(false);
    setEditingAttendance(false);
    setAttendanceDraft([]);
    setAttendanceError(null);
    void loadDetail();
  }, [loadDetail]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        if (paymentModalOpen && !savingPayment) {
          setPaymentModalOpen(false);
        } else {
          handleAnimatedClose();
        }
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [handleAnimatedClose, paymentModalOpen, savingPayment]);

  function openPaymentModal() {
    setFeeAmountInput("");
    setFeeNoteInput("");
    setPaymentError(null);
    setPaymentModalOpen(true);
  }

  function startAttendanceEdit() {
    if (!detail) return;
    setAttendanceDraft(detail.attendance.rolling_days.map((d) => ({ ...d })));
    setAttendanceError(null);
    setEditingAttendance(true);
  }

  function cancelAttendanceEdit() {
    if (savingAttendance) return;
    setEditingAttendance(false);
    setAttendanceDraft([]);
    setAttendanceError(null);
  }

  function toggleDraftDay(dateIso: string) {
    setAttendanceDraft((prev) =>
      prev.map((item) =>
        item.date === dateIso ? { ...item, present: !item.present } : item,
      ),
    );
  }

  async function handleSaveAttendance() {
    if (savingAttendance || attendanceDraft.length === 0) return;
    setSavingAttendance(true);
    setAttendanceError(null);
    try {
      await saveRollingAttendance(student.id, attendanceDraft);
      setEditingAttendance(false);
      setAttendanceDraft([]);
      await Promise.all([loadDetail(), refreshStudents()]);
    } catch (err) {
      setAttendanceError(
        err instanceof Error ? err.message : "Failed to save attendance changes.",
      );
    } finally {
      setSavingAttendance(false);
    }
  }

  async function handleSavePayment(e: FormEvent) {
    e.preventDefault();
    if (!detail || savingPayment) return;

    const parsedAmount = Number(feeAmountInput.replace(/,/g, ""));
    if (!Number.isInteger(parsedAmount) || parsedAmount <= 0) {
      setPaymentError("Please enter a valid positive fee amount.");
      return;
    }
    if (parsedAmount > detail.finance.balance_due) {
      setPaymentError(
        `Amount cannot exceed remaining balance of Rs. ${detail.finance.balance_due.toLocaleString()}.`,
      );
      return;
    }

    setSavingPayment(true);
    setPaymentError(null);
    try {
      await recordStudentPayment(student.id, parsedAmount, feeNoteInput.trim());
      setPaymentModalOpen(false);
      await Promise.all([loadDetail(), refreshStudents()]);
    } catch (err) {
      setPaymentError(err instanceof Error ? err.message : "Failed to record fee payment.");
    } finally {
      setSavingPayment(false);
    }
  }

  const initials = student.name
    .split(/\s+/)
    .map((p) => p[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();

  return createPortal(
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
        } max-h-[90vh] w-full max-w-4xl overflow-y-auto rounded-3xl border border-[#c41e2e]/20 bg-[#f5f6f8] shadow-2xl`}
      >
        {/* Student Header & Login Info */}
        <div className="border-b border-slate-200/80 bg-white px-6 py-5 sm:px-7">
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
                    {detail?.student.course || student.course}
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
        <div className="max-h-[68vh] overflow-y-auto p-6 sm:p-7">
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

              <div className="pt-1">
                <div className="flex items-center justify-between gap-3 border-b border-slate-200/80 pb-2.5">
                  <span className="text-xs font-bold uppercase tracking-wider text-slate-500">
                    Recent Test Attempts ({student.name})
                  </span>
                  <button
                    type="button"
                    className="inline-flex h-9 items-center gap-1.5 rounded-full bg-[#c41e2e] px-4 text-xs font-semibold text-white shadow-xs transition-colors hover:bg-[#991623]"
                  >
                    <Mic className="h-3.5 w-3.5" />
                    Speaking
                  </button>
                </div>
                {detail.performance.recent_attempts.length === 0 ? (
                  <p className="py-6 text-center text-sm text-slate-500">
                    No test attempts recorded yet for {student.name}.
                  </p>
                ) : (
                  <div className="divide-y divide-slate-200/70">
                    {detail.performance.recent_attempts.map((a) => (
                      <div key={a.id} className="flex items-center justify-between py-3 text-sm">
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

              <div className="rounded-2xl border border-slate-200 bg-white p-5">
                <div className="flex items-center justify-between gap-3">
                  <p className="text-xs font-bold uppercase tracking-wider text-slate-500">
                    Last 4 Days ({student.name})
                  </p>
                  {!editingAttendance ? (
                    <button
                      type="button"
                      onClick={startAttendanceEdit}
                      className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-slate-50 px-3 py-1 text-xs font-semibold text-slate-700 transition-colors hover:border-[#c41e2e]/30 hover:bg-rose-50 hover:text-[#c41e2e]"
                    >
                      <Pencil className="h-3 w-3" />
                      Edit
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={cancelAttendanceEdit}
                      disabled={savingAttendance}
                      className="inline-flex items-center gap-1 rounded-full border border-slate-200 bg-white px-3 py-1 text-xs font-semibold text-slate-600 transition-colors hover:bg-slate-100 disabled:opacity-50"
                    >
                      Cancel
                    </button>
                  )}
                </div>

                {editingAttendance && (
                  <p className="mt-1.5 text-xs text-slate-500">
                    Click any day below to toggle between Present and Absent, then click Save.
                  </p>
                )}

                <div className="mt-3 grid grid-cols-2 gap-2.5 sm:grid-cols-4">
                  {(editingAttendance ? attendanceDraft : detail.attendance.rolling_days).map((d) => {
                    const colorClass = d.present
                      ? "border-emerald-300 bg-emerald-50 text-emerald-800"
                      : "border-[#991623] bg-rose-50 text-[#991623]";

                    if (editingAttendance) {
                      return (
                        <button
                          key={d.date}
                          type="button"
                          onClick={() => toggleDraftDay(d.date)}
                          disabled={savingAttendance}
                          className={`flex items-center justify-between rounded-xl border-2 px-3 py-2.5 text-left text-xs font-semibold transition-all hover:shadow-xs disabled:opacity-60 ${colorClass}`}
                        >
                          <div>
                            <span className="block">{formatShortMonthDay(d.date)}</span>
                            <span className="text-[10px] font-bold uppercase opacity-80">
                              {d.present ? "Present" : "Absent"}
                            </span>
                          </div>
                          {d.present ? (
                            <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
                          ) : (
                            <XCircle className="h-4 w-4 shrink-0 text-[#991623]" />
                          )}
                        </button>
                      );
                    }

                    return (
                      <div
                        key={d.date}
                        className={`flex items-center justify-between rounded-xl border px-3 py-2.5 text-xs font-semibold ${colorClass}`}
                      >
                        <div>
                          <span className="block">{formatShortMonthDay(d.date)}</span>
                          <span className="text-[10px] font-bold uppercase opacity-75">
                            {d.present ? "Present" : "Absent"}
                          </span>
                        </div>
                        {d.present ? (
                          <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
                        ) : (
                          <XCircle className="h-4 w-4 shrink-0 text-[#991623]" />
                        )}
                      </div>
                    );
                  })}
                </div>

                {attendanceError && (
                  <div className="mt-3 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-medium text-rose-800">
                    {attendanceError}
                  </div>
                )}

                {editingAttendance && (
                  <div className="mt-4 flex justify-end">
                    <button
                      type="button"
                      onClick={() => void handleSaveAttendance()}
                      disabled={savingAttendance}
                      className="rounded-xl bg-[#c41e2e] px-5 py-2 text-xs font-bold text-white shadow-xs transition-colors hover:bg-[#991623] disabled:cursor-not-allowed disabled:opacity-60"
                    >
                      {savingAttendance ? "Saving..." : "Save"}
                    </button>
                  </div>
                )}
              </div>
            </div>
          ) : detail && activeTab === "finance" ? (
            <div className="space-y-5">
              <div className="grid grid-cols-2 gap-3.5 sm:grid-cols-4">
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
                <div className="flex items-center justify-between gap-3 border-b border-slate-100 px-5 py-3.5">
                  <span className="text-xs font-bold uppercase tracking-wider text-slate-500">
                    Payment History ({student.name})
                  </span>
                  <button
                    type="button"
                    onClick={openPaymentModal}
                    disabled={detail.finance.balance_due <= 0}
                    aria-label="Add fee payment"
                    title={
                      detail.finance.balance_due <= 0
                        ? "Fee is already fully paid"
                        : "Add fee payment"
                    }
                    className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-[#c41e2e]/25 bg-rose-50 text-[#c41e2e] transition-colors hover:bg-[#c41e2e] hover:text-white disabled:cursor-not-allowed disabled:opacity-40"
                  >
                    <Plus className="h-4 w-4" />
                  </button>
                </div>

                {detail.finance.payments.length === 0 ? (
                  <p className="px-5 py-7 text-center text-sm text-slate-500">
                    No fee payments recorded yet for {student.name}.
                  </p>
                ) : (
                  <div className="divide-y divide-slate-100">
                    {detail.finance.payments.map((p) => (
                      <div key={p.id} className="flex items-center justify-between px-5 py-3.5 text-sm">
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

      {paymentModalOpen && detail && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Record fee payment"
          onClick={(e) => {
            e.stopPropagation();
            if (!savingPayment) setPaymentModalOpen(false);
          }}
          className="fixed inset-0 z-[60] flex items-center justify-center bg-slate-900/40 p-4 backdrop-blur-xs"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="animate-admin-page-swap w-full max-w-sm rounded-3xl border border-[#c41e2e]/20 bg-white p-6 shadow-2xl"
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-[11px] font-bold uppercase tracking-wider text-[#c41e2e]">
                  Record Fee Payment
                </p>
                <h3 className="mt-1 font-serif text-lg font-bold text-slate-900">
                  {student.name}
                </h3>
                <p className="mt-0.5 text-xs text-slate-500">
                  ID: <span className="font-mono font-bold text-slate-700">#{student.studentId}</span>{" "}
                  · Balance Due:{" "}
                  <span className="font-semibold text-slate-900">
                    Rs. {detail.finance.balance_due.toLocaleString()}
                  </span>
                </p>
              </div>
              <button
                type="button"
                disabled={savingPayment}
                onClick={() => setPaymentModalOpen(false)}
                aria-label="Close payment modal"
                className="flex h-8 w-8 items-center justify-center rounded-full border border-slate-200 text-slate-500 hover:bg-slate-100"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleSavePayment} className="mt-5 space-y-4">
              {paymentError && (
                <p
                  role="alert"
                  className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-semibold text-rose-800"
                >
                  {paymentError}
                </p>
              )}

              <div>
                <label className="block text-xs font-semibold text-slate-700">
                  Fee Amount (PKR)
                </label>
                <input
                  type="text"
                  inputMode="numeric"
                  required
                  autoFocus
                  value={feeAmountInput}
                  onChange={(e) => {
                    setPaymentError(null);
                    const digits = e.target.value.replace(/\D/g, "");
                    setFeeAmountInput(digits ? Number(digits).toLocaleString("en-US") : "");
                  }}
                  placeholder={`Max Rs. ${detail.finance.balance_due.toLocaleString()}`}
                  className="mt-1.5 w-full rounded-xl border border-slate-300 bg-slate-50/70 px-3.5 py-2.5 text-sm font-semibold tabular-nums text-slate-900 focus:border-[#c41e2e] focus:bg-white focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700">
                  Note (optional)
                </label>
                <input
                  type="text"
                  maxLength={255}
                  value={feeNoteInput}
                  onChange={(e) => setFeeNoteInput(e.target.value)}
                  placeholder="e.g., 1st installment"
                  className="mt-1.5 w-full rounded-xl border border-slate-300 bg-slate-50/70 px-3.5 py-2.5 text-sm text-slate-900 focus:border-[#c41e2e] focus:bg-white focus:outline-none"
                />
              </div>

              <div className="flex items-center justify-end gap-2.5 pt-1">
                <button
                  type="button"
                  disabled={savingPayment}
                  onClick={() => setPaymentModalOpen(false)}
                  className="rounded-full border border-slate-300 px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingPayment}
                  className="rounded-full bg-[#c41e2e] px-5 py-2 text-xs font-bold text-white hover:bg-[#991623] disabled:opacity-50"
                >
                  {savingPayment ? "Saving..." : "Save"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>,
    document.body,
  );
}

function StatCard({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-2xl border border-slate-200 bg-white px-4 py-3.5">
      <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">{label}</p>
      <p className="mt-1 font-serif text-lg font-bold text-slate-900">{value}</p>
    </div>
  );
}
