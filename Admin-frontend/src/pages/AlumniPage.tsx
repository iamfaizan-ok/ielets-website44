import { useCallback, useEffect, useRef, useState } from "react";
import {
  Calendar,
  ChevronDown,
  Download,
  FileSpreadsheet,
  FileText,
  GraduationCap,
  Search,
  Users,
  X,
} from "lucide-react";
import {
  downloadAlumniExport,
  fetchAlumniReport,
  type AlumniReportResponse,
} from "../api/adminApi";
import { CooldownButton } from "../components/CooldownButton";
import { StudentStatusModal } from "../components/StudentStatusModal";
import type { AdminStudent } from "../data/adminData";

export function AlumniPage() {
  const [report, setReport] = useState<AlumniReportResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [yearFilter, setYearFilter] = useState<number | "">("");
  const [selectedMonths, setSelectedMonths] = useState<number[]>([]);
  const [courseFilter, setCourseFilter] = useState("All");
  const [search, setSearch] = useState("");

  const [statusStudent, setStatusStudent] = useState<AdminStudent | null>(null);
  const [exporting, setExporting] = useState<"csv" | "xlsx" | "pdf" | null>(null);
  const [datePickerOpen, setDatePickerOpen] = useState(false);
  const datePickerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!datePickerOpen) return;
    function onDocClick(e: MouseEvent) {
      if (datePickerRef.current && !datePickerRef.current.contains(e.target as Node)) {
        setDatePickerOpen(false);
      }
    }
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") setDatePickerOpen(false);
    }
    document.addEventListener("mousedown", onDocClick);
    window.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDocClick);
      window.removeEventListener("keydown", onKey);
    };
  }, [datePickerOpen]);

  const loadAlumni = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await fetchAlumniReport({
        year: yearFilter,
        months: selectedMonths,
        course: courseFilter,
        date_basis: "graduated_at",
        search,
      });
      setReport(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load alumni report.");
    } finally {
      setLoading(false);
    }
  }, [yearFilter, selectedMonths, courseFilter, search]);

  useEffect(() => {
    void loadAlumni();
  }, [loadAlumni]);

  async function handleExport(fmt: "csv" | "xlsx" | "pdf") {
    if (exporting) return;
    setExporting(fmt);
    setError(null);
    try {
      await downloadAlumniExport(fmt, {
        year: yearFilter,
        months: selectedMonths,
        course: courseFilter,
        date_basis: "graduated_at",
        search,
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Export failed.");
    } finally {
      setExporting(null);
    }
  }

  function toggleMonth(monthNum: number) {
    setSelectedMonths((prev) =>
      prev.includes(monthNum)
        ? prev.filter((m) => m !== monthNum)
        : [...prev, monthNum].sort((a, b) => a - b),
    );
  }

  const alumni = report?.alumni ?? [];
  const monthNames = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  const monthsSummary =
    selectedMonths.length === 0
      ? ""
      : selectedMonths.length <= 2
        ? selectedMonths.map((m) => monthNames[m - 1]).join(", ")
        : `${selectedMonths.length} Months`;
  const dateBadgeLabel =
    monthsSummary && yearFilter
      ? `${monthsSummary} · ${yearFilter}`
      : monthsSummary
        ? monthsSummary
        : yearFilter
          ? String(yearFilter)
          : "All Months";

  return (
    <div className="space-y-3.5">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-slate-300/60 pb-4">
        <div>
          <p className="text-xs font-bold uppercase tracking-wider text-slate-400">
            DASHBOARD <span className="mx-1">/</span>{" "}
            <span className="text-[#c41e2e]">STUDENT ALUMNI</span>
          </p>
          <h1 className="mt-1 font-serif text-2xl font-bold tracking-tight text-slate-900 sm:text-[28px]">
            Student Alumni &amp; Pass-Out Reports
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <CooldownButton
            type="button"
            onClick={() => void handleExport("xlsx")}
            disabled={exporting !== null}
            className="inline-flex h-10 items-center gap-2 whitespace-nowrap rounded-full border border-emerald-200 bg-emerald-50 px-4 text-sm font-semibold text-emerald-800 transition-colors hover:bg-emerald-100 disabled:opacity-60"
          >
            <FileSpreadsheet className="h-4 w-4 shrink-0" />
            {exporting === "xlsx" ? "Exporting..." : "Export Excel"}
          </CooldownButton>
          <button
            type="button"
            onClick={() => void handleExport("csv")}
            disabled={exporting !== null}
            className="inline-flex h-10 items-center gap-2 whitespace-nowrap rounded-full border border-slate-300/80 bg-white px-4 text-sm font-semibold text-slate-700 transition-colors hover:bg-slate-50 disabled:opacity-60"
          >
            <Download className="h-4 w-4 shrink-0" />
            {exporting === "csv" ? "Exporting..." : "CSV"}
          </button>
          <CooldownButton
            type="button"
            onClick={() => void handleExport("pdf")}
            disabled={exporting !== null}
            className="inline-flex h-10 items-center gap-2 whitespace-nowrap rounded-full bg-[#c41e2e] px-4 text-sm font-semibold text-white shadow-xs transition-colors hover:bg-[#991623] disabled:opacity-60"
          >
            <FileText className="h-4 w-4 shrink-0" />
            {exporting === "pdf" ? "Exporting..." : "Export PDF"}
          </CooldownButton>
        </div>
      </div>

      {error && (
        <div className="rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-semibold text-rose-800">
          {error}
        </div>
      )}

      {/* KPI Cards */}
      <div className="grid gap-4 sm:grid-cols-3">
        <div className="rounded-2xl border border-slate-200/80 bg-white/90 p-5">
          <div className="flex items-center justify-between text-[13px] font-bold uppercase tracking-wider text-slate-500">
            <span>Total Alumni</span>
            <GraduationCap className="h-4 w-4 text-[#c41e2e]" />
          </div>
          <p className="mt-2 font-serif text-3xl font-bold text-slate-900">
            {report?.kpis.total_alumni ?? 0}
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200/80 bg-white/90 p-5">
          <div className="flex items-center justify-between text-[13px] font-bold uppercase tracking-wider text-slate-500">
            <span>Selected ({dateBadgeLabel})</span>
            <Calendar className="h-4 w-4 text-[#c41e2e]" />
          </div>
          <p className="mt-2 font-serif text-3xl font-bold text-slate-900">
            {alumni.length}
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200/80 bg-white/90 p-5">
          <div className="flex items-center justify-between text-[13px] font-bold uppercase tracking-wider text-slate-500">
            <span>Filtered Matches</span>
            <Users className="h-4 w-4 text-[#c41e2e]" />
          </div>
          <p className="mt-2 font-serif text-3xl font-bold text-slate-900">
            0
          </p>
        </div>
      </div>

      {/* Filters */}
      <div className="flex flex-wrap items-center gap-3 border-b border-slate-300/60 pb-4">
        <div className="relative w-full max-w-xs">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search name, archived ID, email..."
            className="h-10 w-full rounded-full border border-slate-300/70 bg-white pl-10 pr-4 text-sm text-slate-800 placeholder:text-slate-400 focus:border-[#c41e2e] focus:outline-none"
          />
        </div>

        {/* Compact Calendar Icon Month-Year Picker */}
        <div className="relative" ref={datePickerRef}>
          <button
            type="button"
            onClick={() => setDatePickerOpen((prev) => !prev)}
            aria-expanded={datePickerOpen}
            className={`inline-flex h-10 items-center gap-2 whitespace-nowrap rounded-full border px-4 text-sm font-semibold transition-colors ${
              yearFilter || selectedMonths.length > 0
                ? "border-[#b91c1c]/40 bg-rose-50 text-[#b91c1c]"
                : "border-slate-300/70 bg-white text-slate-700 hover:bg-slate-50"
            }`}
          >
            <Calendar className="h-4 w-4 shrink-0 text-[#b91c1c]" />
            <span>{dateBadgeLabel}</span>
            <ChevronDown
              className={`h-4 w-4 shrink-0 transition-transform duration-150 ${
                datePickerOpen ? "rotate-180" : ""
              }`}
            />
          </button>

          {datePickerOpen && (
            <div className="animate-admin-page-swap absolute left-0 z-30 mt-2 w-72 rounded-2xl border border-slate-200 bg-white p-4 shadow-xl">
              <div className="flex items-center justify-between border-b border-slate-100 pb-2.5">
                <span className="text-xs font-bold uppercase tracking-wider text-slate-500">
                  Filter by Month &amp; Year
                </span>
                {(yearFilter || selectedMonths.length > 0) && (
                  <button
                    type="button"
                    onClick={() => {
                      setYearFilter("");
                      setSelectedMonths([]);
                    }}
                    className="inline-flex items-center gap-1 text-[11px] font-bold text-[#b91c1c] hover:underline"
                  >
                    <X className="h-3 w-3" />
                    Reset
                  </button>
                )}
              </div>

              <div className="mt-3">
                <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                  Year
                </p>
                <div className="mt-1.5 flex flex-wrap gap-1.5">
                  <button
                    type="button"
                    onClick={() => setYearFilter("")}
                    className={`rounded-full px-3 py-1 text-xs font-semibold transition-colors ${
                      yearFilter === ""
                        ? "bg-[#b91c1c] text-white"
                        : "bg-slate-100 text-slate-700 hover:bg-rose-50 hover:text-[#b91c1c]"
                    }`}
                  >
                    All
                  </button>
                  {(report?.available_years ?? []).map((y) => (
                    <button
                      key={y}
                      type="button"
                      onClick={() => setYearFilter(y)}
                      className={`rounded-full px-3 py-1 text-xs font-semibold transition-colors ${
                        yearFilter === y
                          ? "bg-[#b91c1c] text-white"
                          : "bg-slate-100 text-slate-700 hover:bg-rose-50 hover:text-[#b91c1c]"
                      }`}
                    >
                      {y}
                    </button>
                  ))}
                </div>
              </div>

              <div className="mt-3.5">
                <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                  Month (Multi-Select)
                </p>
                <div className="mt-1.5 grid grid-cols-4 gap-1.5">
                  <button
                    type="button"
                    onClick={() => setSelectedMonths([])}
                    className={`col-span-4 rounded-xl py-1.5 text-xs font-semibold transition-colors ${
                      selectedMonths.length === 0
                        ? "bg-[#b91c1c] text-white"
                        : "bg-slate-100 text-slate-700 hover:bg-rose-50 hover:text-[#b91c1c]"
                    }`}
                  >
                    All Months
                  </button>
                  {monthNames.map((label, idx) => {
                    const mNum = idx + 1;
                    const active = selectedMonths.includes(mNum);
                    return (
                      <button
                        key={label}
                        type="button"
                        onClick={() => toggleMonth(mNum)}
                        aria-pressed={active}
                        className={`rounded-xl py-1.5 text-xs font-semibold transition-colors ${
                          active
                            ? "bg-[#b91c1c] text-white"
                            : "bg-slate-100 text-slate-700 hover:bg-rose-50 hover:text-[#b91c1c]"
                        }`}
                      >
                        {label}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          )}
        </div>

        <select
          value={courseFilter}
          onChange={(e) => setCourseFilter(e.target.value)}
          className="h-10 rounded-full border border-slate-300/70 bg-white px-4 text-sm font-semibold text-slate-700 focus:border-[#c41e2e] focus:outline-none"
        >
          <option value="All">All Courses</option>
          {(report?.available_courses ?? []).map((c) => (
            <option key={c} value={c}>
              {c}
            </option>
          ))}
        </select>
      </div>

      {/* Alumni Table */}
      <div className="overflow-x-auto">
        <table className="w-full min-w-[640px] text-left text-sm">
          <thead>
            <tr className="border-b-2 border-[#c41e2e]/35 bg-slate-50/70 text-[13px] font-extrabold uppercase tracking-wider text-slate-700">
              <th className="px-4 py-3">Student</th>
              <th className="px-4 py-3">Archived ID</th>
              <th className="px-4 py-3">Enrolled</th>
              <th className="px-4 py-3">Graduated</th>
              <th className="px-4 py-3">Stu-score</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-200/70">
            {loading ? (
              <tr>
                <td colSpan={5} className="px-4 py-10 text-center text-sm text-slate-500">
                  Loading alumni directory...
                </td>
              </tr>
            ) : alumni.length === 0 ? (
              <tr>
                <td colSpan={5} className="px-4 py-10 text-center text-sm text-slate-500">
                  No alumni records found for the selected filters.
                </td>
              </tr>
            ) : (
              alumni.map((student) => (
                <tr key={student.id} className="hover:bg-white/60">
                  <td className="px-4 py-3">
                    <p className="text-[15px] font-semibold text-slate-900">{student.name}</p>
                    <div className="mt-0.5 flex flex-wrap items-center gap-1.5">
                      <p className="text-[13px] font-medium text-[#c41e2e]">{student.course}</p>
                      {student.shift && (
                        <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-semibold text-slate-600">
                          {student.shift}
                        </span>
                      )}
                    </div>
                  </td>
                  <td className="px-4 py-3">
                    <span className="inline-block rounded-full border border-slate-300/70 bg-white px-3 py-1 font-mono text-[13px] font-semibold text-slate-700">
                      #{student.studentId || "—"}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-sm text-slate-600">
                    {student.enrolledAt || student.startDate || "—"}
                  </td>
                  <td className="px-4 py-3 text-sm font-semibold text-slate-800">
                    {student.graduatedAt || "—"}
                  </td>
                  <td className="px-4 py-3">
                    <span className="inline-flex items-center rounded-full border border-rose-200/80 bg-rose-50 px-3 py-1 font-mono text-[13px] font-bold text-[#991623]">
                      {student.graduationNotes || "—"}
                    </span>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {statusStudent && (
        <StudentStatusModal
          student={statusStudent}
          onClose={() => setStatusStudent(null)}
        />
      )}
    </div>
  );
}
