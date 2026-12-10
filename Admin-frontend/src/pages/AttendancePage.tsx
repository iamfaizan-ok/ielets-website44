import { useState, type FormEvent } from "react";
import { Link } from "react-router-dom";
import { Check, Clock, ExternalLink, Lock, Search, X } from "lucide-react";
import { useAdmin } from "../context/AdminContext";
import { ATTENDANCE_DAYS } from "../data/adminData";

export function AttendancePage() {
  const { students, toggleAttendance } = useAdmin();
  const [searchInput, setSearchInput] = useState("");
  const [appliedQuery, setAppliedQuery] = useState("");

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
          <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
            DASHBOARD <span className="mx-1">/</span>{" "}
            <span className="text-[#c41e2e]">ATTENDANCE</span>
          </p>
          <h1 className="mt-1 font-serif text-2xl font-bold tracking-tight text-slate-900">
            Attendance Matrix
          </h1>
          <p className="mt-0.5 text-sm text-slate-500">
            Daily classroom presence across the rolling 4-day window
          </p>
        </div>

        <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-300 bg-amber-50 px-4 py-1.5 text-xs font-semibold text-amber-800">
          <Clock className="h-3.5 w-3.5" />
          Closed (8:00 AM - 11:59 PM)
        </span>
      </div>

      <div className="overflow-hidden rounded-3xl border border-[#c41e2e]/15 bg-[#f5f6f8] shadow-[0_4px_20px_rgba(15,23,42,0.03)]">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 p-4 sm:px-6">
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
                className="w-full rounded-full border border-slate-300/70 bg-[#eaecef]/80 py-2 pl-10 pr-4 text-sm text-slate-800 placeholder:text-slate-400 focus:border-[#c41e2e] focus:bg-[#f5f6f8] focus:outline-none"
              />
            </div>
            <button
              type="submit"
              className="rounded-full bg-[#c41e2e] px-5 py-2 text-sm font-semibold text-white transition-colors hover:bg-[#991623]"
            >
              Search
            </button>
          </form>

          <div className="flex items-center gap-4 text-xs font-semibold text-slate-600">
            <span className="inline-flex items-center gap-1.5">
              <span className="flex h-5 w-5 items-center justify-center rounded-full bg-emerald-100 text-emerald-600">
                <Check className="h-3 w-3" />
              </span>
              Present
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="flex h-5 w-5 items-center justify-center rounded-full bg-rose-100 text-rose-500">
                <X className="h-3 w-3" />
              </span>
              Absent
            </span>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b border-slate-200/80 bg-[#eceef2]">
                <th className="px-6 py-4 text-[11px] font-bold uppercase tracking-wider text-slate-500">
                  STUDENT
                </th>
                {ATTENDANCE_DAYS.map((d) => (
                  <th key={d.date} className="px-4 py-3 text-center">
                    <p className="text-xs font-bold uppercase text-slate-800">
                      {d.day}
                    </p>
                    <p className="mt-0.5 text-[11px] font-medium text-slate-400">
                      {d.date}
                    </p>
                    <span
                      className={`mt-1.5 inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[10px] font-bold ${
                        d.badge === "CLOSED"
                          ? "bg-amber-100 text-amber-800"
                          : "bg-slate-100 text-slate-500"
                      }`}
                    >
                      <Lock className="h-2.5 w-2.5" />
                      {d.badge}
                    </span>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filtered.map((student) => {
                const initials = student.name
                  .split(/\s+/)
                  .map((p) => p[0])
                  .join("")
                  .slice(0, 2)
                  .toUpperCase();
                return (
                  <tr key={student.id} className="hover:bg-rose-50/25">
                    <td className="px-6 py-3.5">
                      <div className="flex items-center gap-3">
                        <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-rose-50 text-[11px] font-bold text-[#c41e2e]">
                          {initials}
                        </span>
                        <div>
                          <Link
                            to="/students"
                            className="inline-flex items-center gap-1 font-semibold text-slate-900 hover:text-[#c41e2e]"
                          >
                            {student.name}
                            <ExternalLink className="h-3 w-3 text-slate-400" />
                          </Link>
                          <p className="text-[11px] font-medium text-slate-400">
                            ID: {student.studentId}
                          </p>
                        </div>
                      </div>
                    </td>
                    {ATTENDANCE_DAYS.map((day, idx) => {
                      const isPresent = student.attendance[idx];
                      return (
                        <td key={day.date} className="px-4 py-3.5 text-center">
                          <button
                            type="button"
                            disabled={day.locked}
                            onClick={() => toggleAttendance(student.id, idx)}
                            title={
                              day.locked
                                ? `${day.day} is locked`
                                : "Click to toggle Present / Absent"
                            }
                            className={`inline-flex h-8 w-8 items-center justify-center rounded-full border transition-all ${
                              isPresent
                                ? "border-emerald-200 bg-emerald-50 text-emerald-600"
                                : "border-rose-200 bg-rose-50 text-rose-500"
                            } ${day.locked ? "cursor-default" : "cursor-pointer hover:scale-105"}`}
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
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
