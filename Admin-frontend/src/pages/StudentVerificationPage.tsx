import { useCallback, useEffect, useState, type FormEvent } from "react";
import { createPortal } from "react-dom";
import {
  AlertTriangle,
  CheckCircle2,
  RefreshCw,
  ShieldCheck,
  Trash2,
  UserCheck,
  X,
} from "lucide-react";
import {
  approvePendingUser,
  deletePendingUser,
  fetchPendingUsers,
  type ApprovePendingPayload,
  type PendingVerificationUser,
} from "../api/adminApi";
import { useAdmin } from "../context/AdminContext";
import { CooldownButton } from "../components/CooldownButton";

const COURSE_OPTIONS: ApprovePendingPayload["course"][] = [
  "IELTS",
  "PTE",
  "Duolingo",
  "Spoken English",
];

function getTodayIsoDate(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export function StudentVerificationPage() {
  const { refreshStudents } = useAdmin();
  const [users, setUsers] = useState<PendingVerificationUser[]>([]);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState<number | null>(null);
  const [confirmTarget, setConfirmTarget] = useState<PendingVerificationUser | null>(null);
  const [confirmApproveTarget, setConfirmApproveTarget] =
    useState<PendingVerificationUser | null>(null);
  const [approveName, setApproveName] = useState("");
  const [approveStartDate, setApproveStartDate] = useState(getTodayIsoDate);
  const [approveCourse, setApproveCourse] =
    useState<ApprovePendingPayload["course"]>("IELTS");
  const [approveShift, setApproveShift] =
    useState<ApprovePendingPayload["shift"]>("Morning");
  const [approveFees, setApproveFees] = useState("60,000");
  const [approveFormError, setApproveFormError] = useState<string | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const loadPending = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const list = await fetchPendingUsers();
      setUsers(list.filter((u) => u.is_verified && Boolean(u.student_code)));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load pending users.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadPending();
  }, [loadPending]);

  useEffect(() => {
    if (!statusMessage) return;
    const timer = window.setTimeout(() => setStatusMessage(null), 4500);
    return () => window.clearTimeout(timer);
  }, [statusMessage]);

  useEffect(() => {
    if (!error) return;
    const timer = window.setTimeout(() => setError(null), 4500);
    return () => window.clearTimeout(timer);
  }, [error]);

  function openConfirmModal(target: PendingVerificationUser) {
    setConfirmApproveTarget(target);
    setApproveName(target.name);
    setApproveStartDate(getTodayIsoDate());
    setApproveCourse("IELTS");
    setApproveShift("Morning");
    setApproveFees("60,000");
    setApproveFormError(null);
  }

  async function handleConfirmApprove(e: FormEvent) {
    e.preventDefault();
    if (!confirmApproveTarget || busyId !== null) return;
    const trimmedName = approveName.trim();
    if (!trimmedName) {
      setApproveFormError("Student name is required.");
      return;
    }
    if (!approveStartDate) {
      setApproveFormError("Start date is required.");
      return;
    }
    const parsedFees = Number(approveFees.replace(/,/g, ""));
    if (!Number.isInteger(parsedFees) || parsedFees <= 0) {
      setApproveFormError("Fees must be a valid positive whole number.");
      return;
    }

    const target = confirmApproveTarget;
    setBusyId(target.id);
    setApproveFormError(null);
    setError(null);
    setStatusMessage(null);
    try {
      await approvePendingUser(target.id, {
        name: trimmedName,
        start_date: approveStartDate,
        course: approveCourse,
        shift: approveShift,
        fees: parsedFees,
      });
      setUsers((prev) => prev.filter((u) => u.id !== target.id));
      await refreshStudents();
      setConfirmApproveTarget(null);
      setStatusMessage(
        `${trimmedName} (ID: ${target.student_code || target.id}) approved for ${approveCourse} (${approveShift} Shift, Rs. ${parsedFees.toLocaleString()})! Approval email sent to ${target.email}.`,
      );
    } catch (err) {
      setApproveFormError(err instanceof Error ? err.message : "Failed to approve student.");
    } finally {
      setBusyId(null);
    }
  }

  async function handleConfirmDelete() {
    if (!confirmTarget || busyId !== null) return;
    const target = confirmTarget;
    setBusyId(target.id);
    setError(null);
    setStatusMessage(null);
    try {
      await deletePendingUser(target.id);
      setUsers((prev) => prev.filter((u) => u.id !== target.id));
      setConfirmTarget(null);
      setStatusMessage(
        `${target.name} (ID: ${target.student_code || target.id}) has been permanently deleted from the database.`,
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to delete user.");
    } finally {
      setBusyId(null);
    }
  }

  return (
    <div className="space-y-6">
      <section className="rounded-3xl border border-[#c41e2e]/15 bg-[#f5f6f8] p-6 shadow-[0_8px_30px_rgba(15,23,42,0.04)] sm:p-7">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-rose-50 px-3 py-1 text-xs font-bold uppercase tracking-wider text-[#c41e2e]">
              <ShieldCheck className="h-4 w-4" />
              Student Verification Queue
            </span>
            <h1 className="mt-2 font-serif text-2xl font-bold tracking-tight text-slate-900 sm:text-[28px]">
              Pending Student Approvals ({users.length})
            </h1>
            <p className="mt-1 text-[15px] text-slate-500">
              Review ID-verified students. Click Confirm to set course, start date, and fees before
              approving, or Delete to permanently remove the account.
            </p>
          </div>

          <button
            type="button"
            onClick={() => void loadPending()}
            disabled={loading}
            className="inline-flex items-center gap-2 rounded-full border border-slate-300 bg-white px-4 py-2 text-[13px] font-semibold text-slate-700 transition-colors hover:bg-slate-50 disabled:opacity-60"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} />
            Refresh
          </button>
        </div>
      </section>

      {statusMessage && (
        <div
          role="status"
          className="flex items-center gap-2 rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-medium text-emerald-900"
        >
          <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
          {statusMessage}
        </div>
      )}

      {error && (
        <div
          role="alert"
          className="flex items-center gap-2 rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-medium text-rose-800"
        >
          <AlertTriangle className="h-4 w-4 shrink-0 text-rose-600" />
          {error}
        </div>
      )}

      <section className="overflow-hidden rounded-3xl border border-slate-200/80 bg-[#f5f6f8] shadow-xs">
        {loading ? (
          <div className="p-10 text-center text-sm font-medium text-slate-500">
            Loading pending student accounts...
          </div>
        ) : users.length === 0 ? (
          <div className="p-10 text-center">
            <UserCheck className="mx-auto h-9 w-9 text-emerald-600" />
            <p className="mt-3 text-base font-semibold text-slate-900">
              No students waiting for approval
            </p>
            <p className="mt-1 text-sm text-slate-500">
              Verified sign-ups will appear here before they can log in.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-[15px]">
              <thead className="border-b-2 border-[#c41e2e]/35 bg-slate-100/80 text-[13px] font-extrabold uppercase tracking-wider text-slate-700">
                <tr>
                  <th className="px-6 py-4">Name</th>
                  <th className="px-6 py-4">ID</th>
                  <th className="px-6 py-4">Email</th>
                  <th className="px-6 py-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200/70">
                {users.map((u) => {
                  const isBusy = busyId === u.id;
                  return (
                    <tr key={u.id} className="bg-white/70 transition-colors hover:bg-white">
                      <td className="px-6 py-4 text-[15px] font-semibold text-slate-900">{u.name}</td>
                      <td className="px-6 py-4">
                        <span className="inline-flex items-center rounded-lg bg-rose-50 px-2.5 py-1 font-mono text-[13px] font-bold text-[#991623]">
                          #{u.student_code}
                        </span>
                      </td>
                      <td className="px-6 py-4 text-[14.5px] text-slate-600">{u.email}</td>
                      <td className="px-6 py-4">
                        <div className="flex items-center justify-end gap-2">
                          <button
                            type="button"
                            disabled={busyId !== null}
                            onClick={() => openConfirmModal(u)}
                            className="inline-flex items-center gap-1.5 rounded-full bg-emerald-600 px-4 py-1.5 text-[13px] font-semibold text-white transition-colors hover:bg-emerald-700 disabled:opacity-50"
                          >
                            <UserCheck className="h-4 w-4" />
                            {isBusy ? "Working..." : "Confirm"}
                          </button>
                          <button
                            type="button"
                            disabled={busyId !== null}
                            onClick={() => setConfirmTarget(u)}
                            className="inline-flex items-center gap-1.5 rounded-full border border-rose-200 bg-rose-50 px-4 py-1.5 text-[13px] font-semibold text-[#c41e2e] transition-colors hover:bg-rose-100 disabled:opacity-50"
                          >
                            <Trash2 className="h-4 w-4" />
                            Delete
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {confirmApproveTarget &&
        createPortal(
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Confirm and approve student enrollment"
            onClick={() => {
              if (busyId === null) setConfirmApproveTarget(null);
            }}
            className="fixed inset-0 z-[100] flex items-center justify-center overflow-y-auto bg-slate-900/50 p-4 backdrop-blur-md"
          >
          <div
            onClick={(e) => e.stopPropagation()}
            className="my-auto max-h-[calc(100vh-2rem)] w-full max-w-md overflow-y-auto rounded-3xl border border-[#c41e2e]/20 bg-white p-5 shadow-2xl sm:p-6"
          >
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <span className="flex h-9 w-9 items-center justify-center rounded-full bg-emerald-50 text-emerald-600">
                  <UserCheck className="h-4 w-4" />
                </span>
                <div>
                  <h2 className="font-serif text-lg font-bold text-slate-900">
                    Confirm Student Enrollment
                  </h2>
                  <p className="text-xs text-slate-500">
                    ID: <span className="font-mono font-bold">#{confirmApproveTarget.student_code}</span>
                  </p>
                </div>
              </div>
              <button
                type="button"
                disabled={busyId !== null}
                onClick={() => setConfirmApproveTarget(null)}
                aria-label="Close confirmation modal"
                className="flex h-8 w-8 items-center justify-center rounded-full border border-slate-200 text-slate-500 hover:bg-slate-100"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleConfirmApprove} className="mt-4 space-y-3.5">
              {approveFormError && (
                <p
                  role="alert"
                  className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-semibold text-rose-800"
                >
                  {approveFormError}
                </p>
              )}

              <div>
                <label className="block text-xs font-semibold text-slate-700">
                  Student Name
                </label>
                <input
                  type="text"
                  required
                  value={approveName}
                  onChange={(e) => {
                    setApproveFormError(null);
                    setApproveName(e.target.value);
                  }}
                  placeholder="Enter full name"
                  className="mt-1.5 w-full rounded-xl border border-slate-300 bg-slate-50/70 px-3.5 py-2.5 text-sm text-slate-900 focus:border-[#c41e2e] focus:bg-white focus:outline-none"
                />
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-semibold text-slate-700">
                    Start Date
                  </label>
                  <input
                    type="date"
                    required
                    value={approveStartDate}
                    onChange={(e) => {
                      setApproveFormError(null);
                      setApproveStartDate(e.target.value);
                    }}
                    className="mt-1.5 w-full rounded-xl border border-slate-300 bg-slate-50/70 px-3.5 py-2.5 text-sm text-slate-900 focus:border-[#c41e2e] focus:bg-white focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700">
                    Course
                  </label>
                  <select
                    value={approveCourse}
                    onChange={(e) => {
                      setApproveFormError(null);
                      setApproveCourse(e.target.value as ApprovePendingPayload["course"]);
                    }}
                    className="mt-1.5 w-full rounded-xl border border-slate-300 bg-slate-50/70 px-3.5 py-2.5 text-sm text-slate-900 focus:border-[#c41e2e] focus:bg-white focus:outline-none"
                  >
                    {COURSE_OPTIONS.map((course) => (
                      <option key={course} value={course}>
                        {course}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700">
                  Shift
                </label>
                <div className="mt-1.5 grid grid-cols-2 gap-2.5">
                  {(["Morning", "Evening"] as const).map((shiftOption) => {
                    const selected = approveShift === shiftOption;
                    return (
                      <button
                        key={shiftOption}
                        type="button"
                        aria-pressed={selected}
                        onClick={() => {
                          setApproveFormError(null);
                          setApproveShift(shiftOption);
                        }}
                        className={`flex items-center justify-center gap-2 rounded-xl border px-3.5 py-2.5 text-sm font-semibold transition-all ${
                          selected
                            ? "border-[#c41e2e] bg-rose-50 text-[#c41e2e] ring-2 ring-[#c41e2e]/15"
                            : "border-slate-300 bg-slate-50/70 text-slate-700 hover:border-slate-400 hover:bg-white"
                        }`}
                      >
                        <span
                          className={`h-2.5 w-2.5 rounded-full ${
                            selected ? "bg-[#c41e2e]" : "bg-slate-300"
                          }`}
                        />
                        {shiftOption}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700">
                  Fees (PKR)
                </label>
                <input
                  type="text"
                  inputMode="numeric"
                  required
                  value={approveFees}
                  onChange={(e) => {
                    setApproveFormError(null);
                    const digits = e.target.value.replace(/\D/g, "");
                    setApproveFees(digits ? Number(digits).toLocaleString("en-US") : "");
                  }}
                  placeholder="e.g., 60,000"
                  className="mt-1.5 w-full rounded-xl border border-slate-300 bg-slate-50/70 px-3.5 py-2.5 text-sm font-semibold tabular-nums text-slate-900 focus:border-[#c41e2e] focus:bg-white focus:outline-none"
                />
              </div>

              <div className="flex items-center justify-end gap-3 pt-2">
                <button
                  type="button"
                  disabled={busyId !== null}
                  onClick={() => setConfirmApproveTarget(null)}
                  className="rounded-full border border-slate-300 px-5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={busyId !== null}
                  className="rounded-full bg-emerald-600 px-6 py-2 text-xs font-bold text-white hover:bg-emerald-700 disabled:opacity-50"
                >
                  {busyId === confirmApproveTarget.id ? "Approving..." : "Approve"}
                </button>
              </div>
            </form>
          </div>
        </div>,
          document.body,
        )}

      {confirmTarget &&
        createPortal(
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Confirm permanent user deletion"
            onClick={() => {
              if (busyId === null) setConfirmTarget(null);
            }}
            className="fixed inset-0 z-[100] flex items-center justify-center overflow-y-auto bg-slate-900/50 p-4 backdrop-blur-md"
          >
          <div className="w-full max-w-md rounded-3xl border border-rose-200 bg-white p-6 shadow-2xl">
            <div className="flex items-center gap-3 text-[#c41e2e]">
              <div className="flex h-10 w-10 items-center justify-center rounded-full bg-rose-50">
                <AlertTriangle className="h-5 w-5" />
              </div>
              <h2 className="font-serif text-lg font-bold text-slate-900">
                Confirm Permanent Deletion
              </h2>
            </div>
            <p className="mt-3 text-sm leading-relaxed text-slate-600">
              Are you sure you want to permanently delete{" "}
              <span className="font-semibold text-slate-900">{confirmTarget.name}</span> (ID:{" "}
              <span className="font-mono font-semibold text-slate-900">
                {confirmTarget.student_code || confirmTarget.id}
              </span>
              )? This will permanently remove the user and all associated records from the database.
            </p>
            <div className="mt-6 flex items-center justify-end gap-3">
              <button
                type="button"
                disabled={busyId !== null}
                onClick={() => setConfirmTarget(null)}
                className="rounded-full border border-slate-300 px-5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
              >
                Cancel
              </button>
              <CooldownButton
                type="button"
                disabled={busyId !== null}
                onClick={() => void handleConfirmDelete()}
                className="rounded-full bg-[#c41e2e] px-5 py-2 text-xs font-bold text-white hover:bg-[#991623] disabled:opacity-50"
              >
                {busyId === confirmTarget.id ? "Deleting..." : "OK"}
              </CooldownButton>
            </div>
          </div>
        </div>,
          document.body,
        )}
    </div>
  );
}
