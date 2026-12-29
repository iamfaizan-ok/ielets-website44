import { useEffect, useState, type FormEvent } from "react";
import {
  ArrowLeft,
  Check,
  CheckCircle2,
  Clock,
  ExternalLink,
  Lock,
  MessageSquare,
  Plus,
  Search,
  Settings,
  Trash2,
  X,
} from "lucide-react";
import {
  fetchAttendanceSettings,
  saveAttendanceSettings,
  type AttendanceTimeSlot,
} from "../api/adminApi";
import { StudentStatusModal } from "../components/StudentStatusModal";
import { useAdmin } from "../context/AdminContext";
import { ATTENDANCE_DAYS, type AdminStudent } from "../data/adminData";

const MESSAGE_DELAY_OPTIONS = [
  { minutes: 30, label: "After 30 mins" },
  { minutes: 40, label: "After 40 mins" },
  { minutes: 60, label: "After 1 hour" },
] as const;

export function AttendancePage() {
  const { students, toggleAttendance } = useAdmin();
  const [searchInput, setSearchInput] = useState("");
  const [appliedQuery, setAppliedQuery] = useState("");
  const [statusStudent, setStatusStudent] = useState<AdminStudent | null>(null);
  const [attendanceListMode, setAttendanceListMode] = useState<"present" | "absent" | null>(null);
  const [attendanceListDayIdx, setAttendanceListDayIdx] = useState<number>(3);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [openWindows, setOpenWindows] = useState<AttendanceTimeSlot[]>([
    { start: "00:00", end: "23:59" },
  ]);
  const [messageDelay, setMessageDelay] = useState<number>(30);
  const [loadingSettings, setLoadingSettings] = useState(false);
  const [savingSettings, setSavingSettings] = useState(false);
  const [settingsSuccess, setSettingsSuccess] = useState<string | null>(null);
  const [settingsError, setSettingsError] = useState<string | null>(null);
  const [nowTick, setNowTick] = useState(() => new Date());

  useEffect(() => {
    const id = window.setInterval(() => setNowTick(new Date()), 30000);
    return () => window.clearInterval(id);
  }, []);

  useEffect(() => {
    if (!attendanceListMode) return;
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") setAttendanceListMode(null);
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [attendanceListMode]);

  useEffect(() => {
    let active = true;
    if (settingsOpen) setLoadingSettings(true);
    setSettingsError(null);
    fetchAttendanceSettings()
      .then((cfg) => {
        if (!active) return;
        if (cfg.open_windows?.length) setOpenWindows(cfg.open_windows);
        if (cfg.message_delay_minutes) setMessageDelay(cfg.message_delay_minutes);
      })
      .catch((err) => {
        if (active && settingsOpen) {
          setSettingsError(
            err instanceof Error ? err.message : "Failed to load attendance settings.",
          );
        }
      })
      .finally(() => {
        if (active && settingsOpen) setLoadingSettings(false);
      });
    return () => {
      active = false;
    };
  }, [settingsOpen]);

  const nowHhmm = `${String(nowTick.getHours()).padStart(2, "0")}:${String(
    nowTick.getMinutes(),
  ).padStart(2, "0")}`;
  const isOpenNow = openWindows.some(
    (slot) => Boolean(slot.start && slot.end && slot.start <= nowHhmm && nowHhmm <= slot.end),
  );

  useEffect(() => {
    if (!settingsSuccess) return;
    const t = window.setTimeout(() => setSettingsSuccess(null), 4500);
    return () => window.clearTimeout(t);
  }, [settingsSuccess]);

  useEffect(() => {
    if (!settingsError) return;
    const t = window.setTimeout(() => setSettingsError(null), 4500);
    return () => window.clearTimeout(t);
  }, [settingsError]);

  function handleSlotChange(idx: number, field: "start" | "end", value: string) {
    setSettingsError(null);
    setSettingsSuccess(null);
    setOpenWindows((prev) =>
      prev.map((slot, i) => (i === idx ? { ...slot, [field]: value } : slot)),
    );
  }

  function handleAddSlot() {
    if (openWindows.length >= 10) return;
    setSettingsError(null);
    setSettingsSuccess(null);
    setOpenWindows((prev) => [...prev, { start: "14:00", end: "18:00" }]);
  }

  function handleRemoveSlot(idx: number) {
    if (openWindows.length <= 1) return;
    setSettingsError(null);
    setSettingsSuccess(null);
    setOpenWindows((prev) => prev.filter((_, i) => i !== idx));
  }

  async function handleSaveSettings(e: FormEvent) {
    e.preventDefault();
    if (savingSettings) return;
    setSettingsError(null);
    setSettingsSuccess(null);

    for (let i = 0; i < openWindows.length; i += 1) {
      const slot = openWindows[i];
      if (!slot.start || !slot.end || slot.start >= slot.end) {
        setSettingsError(`Time slot #${i + 1}: end time must be after start time.`);
        return;
      }
    }

    setSavingSettings(true);
    try {
      const saved = await saveAttendanceSettings({
        open_windows: openWindows,
        message_delay_minutes: messageDelay,
      });
      setOpenWindows(saved.open_windows);
      setMessageDelay(saved.message_delay_minutes);
      setSettingsSuccess("Attendance & message timing settings saved.");
    } catch (err) {
      setSettingsError(
        err instanceof Error ? err.message : "Failed to save attendance settings.",
      );
    } finally {
      setSavingSettings(false);
    }
  }

  function handleSearch(e: FormEvent) {
    e.preventDefault();
    setAppliedQuery(searchInput.trim().toLowerCase());
  }

  const filtered = appliedQuery
    ? students.filter(
        (s) =>
          s.name.toLowerCase().includes(appliedQuery) ||
          s.studentId.toLowerCase().includes(appliedQuery),
      )
    : students;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs font-bold uppercase tracking-wider text-slate-400">
            DASHBOARD <span className="mx-1">/</span>{" "}
            <span className="text-[#c41e2e]">ATTENDANCE</span>
          </p>
          <h1 className="mt-1 font-serif text-2xl font-bold tracking-tight text-slate-900 sm:text-[28px]">
            Attendance Matrix
          </h1>
          <p className="mt-0.5 text-[15px] text-slate-500">
            Daily classroom presence across the rolling 4-day window
          </p>
        </div>

        <button
          type="button"
          onClick={() => setSettingsOpen((prev) => !prev)}
          aria-expanded={settingsOpen}
          className={`inline-flex items-center gap-1.5 rounded-full border px-4 py-2 text-[13px] font-semibold transition-colors ${
            settingsOpen
              ? "border-[#c41e2e] bg-[#c41e2e] text-white shadow-xs"
              : "border-slate-300/80 bg-[#f5f6f8] text-slate-700 hover:border-[#c41e2e]/40 hover:bg-rose-50 hover:text-[#c41e2e]"
          }`}
        >
          {settingsOpen ? (
            <>
              <ArrowLeft className="h-3.5 w-3.5" />
              Back to Matrix
            </>
          ) : (
            <>
              <Settings className="h-3.5 w-3.5" />
              Settings
            </>
          )}
        </button>
      </div>

      {settingsOpen ? (
        <form
          onSubmit={handleSaveSettings}
          className="space-y-6 rounded-3xl border border-[#c41e2e]/15 bg-[#f5f6f8] p-6 shadow-[0_4px_20px_rgba(15,23,42,0.03)] sm:p-7"
        >
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200/80 pb-4">
            <div>
              <h2 className="font-serif text-xl font-bold text-slate-900">
                Attendance &amp; Message Settings
              </h2>
              <p className="mt-0.5 text-xs text-slate-500">
                Configure attendance open hours and automated absent/notification message timing.
              </p>
            </div>
            <button
              type="submit"
              disabled={savingSettings || loadingSettings}
              className="rounded-full bg-[#c41e2e] px-5 py-2 text-xs font-bold text-white shadow-xs transition-colors hover:bg-[#991623] disabled:opacity-50"
            >
              {savingSettings ? "Saving..." : "Save Settings"}
            </button>
          </div>

          {settingsSuccess && (
            <div
              role="status"
              className="flex items-center gap-2 rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs font-semibold text-emerald-900"
            >
              <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
              {settingsSuccess}
            </div>
          )}

          {settingsError && (
            <div
              role="alert"
              className="rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-semibold text-rose-800"
            >
              {settingsError}
            </div>
          )}

          {loadingSettings ? (
            <div className="py-8 text-center text-sm text-slate-500">
              Loading current settings...
            </div>
          ) : (
            <div className="grid gap-6 lg:grid-cols-2">
              {/* 1. Attendance Time Open */}
              <div className="rounded-2xl border border-slate-200 bg-white p-5">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-rose-50 text-[#c41e2e]">
                      <Clock className="h-4 w-4" />
                    </span>
                    <div>
                      <h3 className="text-sm font-bold text-slate-900">
                        Attendance Time Open
                      </h3>
                      <p className="text-[11px] text-slate-500">
                        Set start and end times for attendance sessions
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={handleAddSlot}
                    disabled={openWindows.length >= 10}
                    aria-label="Add attendance time slot"
                    title="Add more time slot"
                    className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-[#c41e2e]/25 bg-rose-50 text-[#c41e2e] transition-colors hover:bg-[#c41e2e] hover:text-white disabled:opacity-40"
                  >
                    <Plus className="h-4 w-4" />
                  </button>
                </div>

                <div className="mt-4 space-y-3">
                  {openWindows.map((slot, idx) => (
                    <div
                      key={idx}
                      className="flex flex-wrap items-center gap-2.5 rounded-xl border border-slate-200/80 bg-slate-50/70 p-3"
                    >
                      <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                        Slot {idx + 1}
                      </span>
                      <div className="flex flex-1 flex-wrap items-center gap-2">
                        <label className="flex items-center gap-1.5 text-xs font-semibold text-slate-600">
                          From
                          <input
                            type="time"
                            value={slot.start}
                            onChange={(e) => handleSlotChange(idx, "start", e.target.value)}
                            className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-900 focus:border-[#c41e2e] focus:outline-none"
                            required
                          />
                        </label>
                        <label className="flex items-center gap-1.5 text-xs font-semibold text-slate-600">
                          To
                          <input
                            type="time"
                            value={slot.end}
                            onChange={(e) => handleSlotChange(idx, "end", e.target.value)}
                            className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-900 focus:border-[#c41e2e] focus:outline-none"
                            required
                          />
                        </label>
                      </div>
                      {openWindows.length > 1 && (
                        <button
                          type="button"
                          onClick={() => handleRemoveSlot(idx)}
                          aria-label={`Remove slot ${idx + 1}`}
                          className="rounded-full p-1.5 text-rose-500 transition-colors hover:bg-rose-100"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              </div>

              {/* 2. Send Message Time */}
              <div className="rounded-2xl border border-slate-200 bg-white p-5">
                <div className="flex items-center gap-2">
                  <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-blue-50 text-blue-600">
                    <MessageSquare className="h-4 w-4" />
                  </span>
                  <div>
                    <h3 className="text-sm font-bold text-slate-900">
                      Send Message Time
                    </h3>
                    <p className="text-[11px] text-slate-500">
                      Choose when attendance messages should be sent
                    </p>
                  </div>
                </div>

                <div className="mt-4 space-y-2.5">
                  {MESSAGE_DELAY_OPTIONS.map((opt) => {
                    const selected = messageDelay === opt.minutes;
                    return (
                      <button
                        key={opt.minutes}
                        type="button"
                        aria-pressed={selected}
                        onClick={() => {
                          setSettingsError(null);
                          setSettingsSuccess(null);
                          setMessageDelay(opt.minutes);
                        }}
                        className={`flex w-full items-center justify-between rounded-xl border px-4 py-3 text-left text-sm font-semibold transition-all ${
                          selected
                            ? "border-blue-600 bg-blue-600 text-white shadow-sm ring-2 ring-blue-500/25"
                            : "border-slate-200 bg-slate-50/70 text-slate-700 hover:border-blue-300 hover:bg-blue-50/60"
                        }`}
                      >
                        <span>{opt.label}</span>
                        {selected && <Check className="h-4 w-4 text-white" />}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          )}
        </form>
      ) : (
        <div className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-300/60 pb-4">
          <form onSubmit={handleSearch} className="flex w-full max-w-md items-center gap-2">
            <div className="relative flex-1">
              <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={searchInput}
                onChange={(e) => {
                  setSearchInput(e.target.value);
                  if (!e.target.value.trim()) setAppliedQuery("");
                }}
                placeholder="Search by Name or ID..."
                className="h-10 w-full rounded-full border border-slate-300/70 bg-white pl-10 pr-4 text-sm text-slate-800 placeholder:text-slate-400 focus:border-[#c41e2e] focus:outline-none"
              />
            </div>
            <button
              type="submit"
              className="rounded-full bg-[#c41e2e] px-5 py-2 text-sm font-semibold text-white transition-colors hover:bg-[#991623]"
            >
              Search
            </button>
          </form>

          <div className="flex flex-wrap items-center gap-2.5 text-sm font-semibold">
            <button
              type="button"
              onClick={() => {
                setAttendanceListDayIdx(3);
                setAttendanceListMode("present");
              }}
              className="inline-flex cursor-pointer items-center gap-2 rounded-full border border-emerald-200 bg-emerald-50/80 px-3.5 py-1.5 text-emerald-800 transition-colors hover:bg-emerald-100"
            >
              <span className="flex h-5 w-5 items-center justify-center rounded-full bg-emerald-100 text-emerald-600">
                <Check className="h-3.5 w-3.5" />
              </span>
              <span>Present</span>
              <span className="rounded-full bg-white/90 px-2 py-0.5 text-xs font-bold text-emerald-700">
                {filtered.filter((s) => s.attendance[3]).length}
              </span>
            </button>
            <button
              type="button"
              onClick={() => {
                setAttendanceListDayIdx(3);
                setAttendanceListMode("absent");
              }}
              className="inline-flex cursor-pointer items-center gap-2 rounded-full border border-rose-200 bg-rose-50/80 px-3.5 py-1.5 text-[#991623] transition-colors hover:bg-rose-100"
            >
              <span className="flex h-5 w-5 items-center justify-center rounded-full bg-rose-100 text-rose-500">
                <X className="h-3.5 w-3.5" />
              </span>
              <span>Absent</span>
              <span className="rounded-full bg-white/90 px-2 py-0.5 text-xs font-bold text-[#c41e2e]">
                {filtered.filter((s) => !s.attendance[3]).length}
              </span>
            </button>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[540px] text-left text-[15px]">
            <thead>
              <tr className="border-b-2 border-[#c41e2e]/35 bg-[#eceef2]">
                <th className="sticky left-0 z-20 min-w-[155px] border-r border-slate-200/80 bg-[#eceef2] px-4 py-4 text-[13px] font-extrabold uppercase tracking-wider text-slate-700 shadow-[4px_0_12px_-6px_rgba(15,23,42,0.12)]">
                  STUDENT
                </th>
                {[3, 2, 1, 0].map((idx) => {
                  const d = ATTENDANCE_DAYS[idx];
                  const isToday = idx === 3;
                  const badgeLabel = isToday ? (isOpenNow ? "OPEN" : "CLOSED") : d.badge;
                  const badgeClass = isToday
                    ? isOpenNow
                      ? "bg-emerald-100 text-emerald-800"
                      : "bg-amber-100 text-amber-800"
                    : "bg-slate-100 text-slate-500";
                  return (
                    <th key={d.date} className="min-w-[105px] px-4 py-3 text-center">
                      <p className="text-[13px] font-bold uppercase text-slate-800">
                        {d.day}
                      </p>
                      <p className="mt-0.5 text-xs font-medium text-slate-400">
                        {d.date}
                      </p>
                      <span
                        className={`mt-1.5 inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-bold ${badgeClass}`}
                      >
                        {isToday && isOpenNow ? (
                          <Clock className="h-2.5 w-2.5" />
                        ) : (
                          <Lock className="h-2.5 w-2.5" />
                        )}
                        {badgeLabel}
                      </span>
                    </th>
                  );
                })}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200/70">
              {filtered.map((student) => (
                  <tr key={student.id} className="group hover:bg-white/60">
                    <td className="sticky left-0 z-10 min-w-[155px] border-r border-slate-200/80 bg-[#eaecef] px-4 py-3 shadow-[4px_0_12px_-6px_rgba(15,23,42,0.12)] group-hover:bg-[#f2f4f7]">
                      <div>
                        <button
                          type="button"
                          onClick={() => setStatusStudent(student)}
                          title={`View ${student.name}'s full report`}
                          className="inline-flex items-center gap-1.5 text-left text-[15px] font-semibold text-slate-900 hover:text-[#c41e2e]"
                        >
                          {student.name}
                          <ExternalLink className="h-4 w-4 shrink-0 text-slate-400" />
                        </button>
                        <p className="text-[13px] font-medium text-slate-500">
                          ID: {student.studentId}
                        </p>
                      </div>
                    </td>
                    {[3, 2, 1, 0].map((idx) => {
                      const day = ATTENDANCE_DAYS[idx];
                      const isPresent = student.attendance[idx];
                      const isDisabled = day.locked || !isOpenNow;
                      return (
                        <td key={day.date} className="px-4 py-3.5 text-center">
                          <button
                            type="button"
                            disabled={isDisabled}
                            onClick={() => toggleAttendance(student.id, idx)}
                            title={
                              day.locked
                                ? `${day.day} is locked`
                                : !isOpenNow
                                  ? "Attendance is closed outside your configured open time slots"
                                  : "Click to toggle Present / Absent"
                            }
                            className={`inline-flex h-8 w-8 items-center justify-center rounded-full border transition-all ${
                              isPresent
                                ? "border-emerald-200 bg-emerald-50 text-emerald-600"
                                : "border-rose-200 bg-rose-50 text-rose-500"
                            } ${isDisabled ? "cursor-default opacity-75" : "cursor-pointer hover:scale-105"}`}
                          >
                            {isPresent ? (
                              <Check className="h-4 w-4" />
                            ) : (
                              <X className="h-4 w-4" />
                            )}
                          </button>
                        </td>
                      );
                    })}
                  </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
      )}

      {attendanceListMode && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={
            attendanceListMode === "present" ? "Present Students List" : "Absent Students List"
          }
          onClick={() => setAttendanceListMode(null)}
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 p-4 backdrop-blur-xs"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="animate-admin-page-swap flex max-h-[85vh] w-full max-w-2xl flex-col overflow-hidden rounded-3xl border border-[#c41e2e]/20 bg-[#f5f6f8] shadow-2xl"
          >
            {/* Modal Header */}
            <div className="flex items-start justify-between gap-4 border-b border-slate-200/80 bg-white px-6 py-4">
              <div className="flex items-center gap-3">
                <span
                  className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl ${
                    attendanceListMode === "present"
                      ? "bg-emerald-50 text-emerald-600"
                      : "bg-rose-50 text-[#c41e2e]"
                  }`}
                >
                  {attendanceListMode === "present" ? (
                    <Check className="h-5 w-5" />
                  ) : (
                    <X className="h-5 w-5" />
                  )}
                </span>
                <div>
                  <h2 className="font-serif text-xl font-bold text-slate-900">
                    {attendanceListMode === "present" ? "Present Students" : "Absent Students"}
                  </h2>
                  <p className="text-sm text-slate-500">
                    {ATTENDANCE_DAYS[attendanceListDayIdx].day} •{" "}
                    {ATTENDANCE_DAYS[attendanceListDayIdx].date}
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setAttendanceListMode(null)}
                aria-label="Close list"
                className="rounded-full p-2 text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-700"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {/* Day & Status Switcher */}
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200/80 bg-[#eaecef]/60 px-6 py-3">
              <div className="flex flex-wrap items-center gap-1.5">
                {[3, 2, 1, 0].map((idx) => {
                  const d = ATTENDANCE_DAYS[idx];
                  const active = attendanceListDayIdx === idx;
                  return (
                    <button
                      key={d.date}
                      type="button"
                      onClick={() => setAttendanceListDayIdx(idx)}
                      className={`rounded-full px-3 py-1 text-xs font-bold transition-colors ${
                        active
                          ? "bg-[#c41e2e] text-white"
                          : "bg-white text-slate-600 hover:bg-rose-50 hover:text-[#c41e2e]"
                      }`}
                    >
                      {d.day} ({d.date.slice(0, 5)})
                    </button>
                  );
                })}
              </div>

              <div className="flex items-center gap-1.5 rounded-full bg-white p-1 border border-slate-200/80">
                <button
                  type="button"
                  onClick={() => setAttendanceListMode("present")}
                  className={`rounded-full px-3 py-1 text-xs font-bold transition-colors ${
                    attendanceListMode === "present"
                      ? "bg-emerald-600 text-white"
                      : "text-slate-600 hover:text-emerald-700"
                  }`}
                >
                  Present ({students.filter((s) => s.attendance[attendanceListDayIdx]).length})
                </button>
                <button
                  type="button"
                  onClick={() => setAttendanceListMode("absent")}
                  className={`rounded-full px-3 py-1 text-xs font-bold transition-colors ${
                    attendanceListMode === "absent"
                      ? "bg-[#c41e2e] text-white"
                      : "text-slate-600 hover:text-[#c41e2e]"
                  }`}
                >
                  Absent ({students.filter((s) => !s.attendance[attendanceListDayIdx]).length})
                </button>
              </div>
            </div>

            {/* Students List */}
            <div className="flex-1 overflow-y-auto px-6 py-4">
              {(() => {
                const list = students.filter((s) =>
                  attendanceListMode === "present"
                    ? s.attendance[attendanceListDayIdx]
                    : !s.attendance[attendanceListDayIdx],
                );
                if (list.length === 0) {
                  return (
                    <div className="py-10 text-center">
                      <p className="text-base font-semibold text-slate-800">
                        No {attendanceListMode} students on {ATTENDANCE_DAYS[attendanceListDayIdx].day}
                      </p>
                      <p className="mt-1 text-sm text-slate-500">
                        Switch day or toggle between Present and Absent above.
                      </p>
                    </div>
                  );
                }
                return (
                  <div className="divide-y divide-slate-200/70 rounded-2xl border border-slate-200/80 bg-white">
                    {list.map((student) => (
                      <div
                        key={student.id}
                        className="flex flex-wrap items-center justify-between gap-3 px-4 py-3.5 hover:bg-rose-50/25"
                      >
                        <div>
                          <button
                            type="button"
                            onClick={() => {
                              setAttendanceListMode(null);
                              setStatusStudent(student);
                            }}
                            className="inline-flex items-center gap-1.5 text-left text-[15px] font-semibold text-slate-900 hover:text-[#c41e2e]"
                          >
                            {student.name}
                            <ExternalLink className="h-3.5 w-3.5 text-slate-400" />
                          </button>
                          <p className="text-xs font-medium text-slate-500">{student.course}</p>
                        </div>

                        <div className="flex items-center gap-2.5">
                          <span className="rounded-full border border-slate-300/70 bg-[#eaecef] px-3 py-1 font-mono text-xs font-semibold text-slate-700">
                            #{student.studentId}
                          </span>
                          <span
                            className={`inline-flex items-center gap-1 rounded-full px-3 py-1 text-xs font-bold ${
                              attendanceListMode === "present"
                                ? "bg-emerald-50 text-emerald-700"
                                : "bg-rose-50 text-[#c41e2e]"
                            }`}
                          >
                            {attendanceListMode === "present" ? (
                              <>
                                <Check className="h-3.5 w-3.5" />
                                Present
                              </>
                            ) : (
                              <>
                                <X className="h-3.5 w-3.5" />
                                Absent
                              </>
                            )}
                          </span>
                        </div>
                      </div>
                    ))}
                  </div>
                );
              })()}
            </div>
          </div>
        </div>
      )}

      {statusStudent && (
        <StudentStatusModal
          student={statusStudent}
          onClose={() => setStatusStudent(null)}
        />
      )}
    </div>
  );
}
