import { useState } from "react";
import {
  FileText,
  GraduationCap,
  Pencil,
  Plus,
  Search,
} from "lucide-react";
import { passOutStudent } from "../api/adminApi";
import { AddStudentModal } from "../components/AddStudentModal";
import { CooldownButton } from "../components/CooldownButton";
import { StudentStatusModal } from "../components/StudentStatusModal";
import { useAdmin } from "../context/AdminContext";
import type { AdminStudent } from "../data/adminData";

const COURSES = [
  "All",
  "IELTS",
  "PTE",
  "Duolingo",
  "Spoken English",
];

function normalizeCourseGroup(course: string): string {
  const c = course.trim().toLowerCase();
  if (c.startsWith("ielts")) return "IELTS";
  if (c.startsWith("pte")) return "PTE";
  if (c.includes("duolingo")) return "Duolingo";
  if (c.includes("spoken") || c.includes("english spoken")) return "Spoken English";
  return course.trim();
}

export function StudentsPage() {
  const { students, addStudent, updateStudent, refreshStudents } = useAdmin();
  const [search, setSearch] = useState("");
  const [courseFilter, setCourseFilter] = useState("All");
  const [addOpen, setAddOpen] = useState(false);
  const [editing, setEditing] = useState<AdminStudent | null>(null);
  const [statusStudent, setStatusStudent] = useState<AdminStudent | null>(null);
  const [passOutTarget, setPassOutTarget] = useState<AdminStudent | null>(null);
  const [graduatedAtInput, setGraduatedAtInput] = useState(() =>
    new Date().toISOString().slice(0, 10),
  );
  const [graduationNotesInput, setGraduationNotesInput] = useState("");
  const [passOutError, setPassOutError] = useState<string | null>(null);
  const [passingOut, setPassingOut] = useState(false);

  function openPassOutModal(student: AdminStudent) {
    setPassOutTarget(student);
    setGraduatedAtInput(new Date().toISOString().slice(0, 10));
    setGraduationNotesInput("");
    setPassOutError(null);
  }

  async function confirmPassOutStudent() {
    if (!passOutTarget || passingOut) return;
    setPassingOut(true);
    setPassOutError(null);
    try {
      await passOutStudent(passOutTarget.id, {
        graduated_at: graduatedAtInput || undefined,
        notes: graduationNotesInput.trim() || undefined,
      });
      setPassOutTarget(null);
      await refreshStudents();
    } catch (err) {
      setPassOutError(
        err instanceof Error ? err.message : "Failed to move student to alumni.",
      );
    } finally {
      setPassingOut(false);
    }
  }

  const query = search.trim().toLowerCase();
  const filtered = students.filter((s) => {
    const matchesQuery =
      !query ||
      s.name.toLowerCase().includes(query) ||
      s.studentId.toLowerCase().includes(query);
    const matchesCourse =
      courseFilter === "All" || normalizeCourseGroup(s.course) === courseFilter;
    return matchesQuery && matchesCourse;
  });

  return (
    <div className="space-y-3.5">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs font-bold uppercase tracking-wider text-slate-400">
            DASHBOARD <span className="mx-1">/</span>{" "}
            <span className="text-[#c41e2e]">ALL STUDENTS</span>
          </p>
          <h1 className="mt-1 font-serif text-2xl font-bold tracking-tight text-slate-900 sm:text-[28px]">
            Student Directory
          </h1>
        </div>

        <button
          type="button"
          onClick={() => setAddOpen(true)}
          className="inline-flex h-10 items-center gap-2 whitespace-nowrap rounded-full bg-[#c41e2e] px-4 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-[#991623]"
        >
          <Plus className="h-4 w-4 shrink-0" />
          Add New Student
        </button>
      </div>

      <div className="space-y-4">
        {/* Search & Filter Chips */}
        <div className="space-y-3 border-b border-slate-300/60 pb-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="relative w-full max-w-xs">
              <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search by Name or ID..."
                className="h-10 w-full rounded-full border border-slate-300/70 bg-white/80 pl-10 pr-4 text-sm text-slate-800 placeholder:text-slate-400 focus:border-[#c41e2e] focus:bg-white focus:outline-none"
              />
            </div>
            <p className="text-sm text-slate-500">
              Showing{" "}
              <span className="font-bold text-slate-900">{filtered.length}</span>{" "}
              registered students
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            {COURSES.map((course) => (
              <button
                key={course}
                type="button"
                onClick={() => setCourseFilter(course)}
                className={`rounded-full px-3.5 py-1.5 text-[13px] font-semibold transition-colors ${
                  courseFilter === course
                    ? "bg-[#c41e2e] text-white"
                    : "bg-white/70 text-slate-600 hover:bg-rose-50 hover:text-[#c41e2e]"
                }`}
              >
                {course}
              </button>
            ))}
          </div>
        </div>

        {/* Table */}
        <div className="overflow-x-auto">
          <table className="w-full text-left text-[15px]">
            <thead>
              <tr className="border-b-2 border-[#c41e2e]/35 bg-[#eceef2] text-[13px] font-extrabold uppercase tracking-wider text-slate-700">
                <th className="px-5 py-3.5">STUDENT</th>
                <th className="px-5 py-3.5">STUDENT ID</th>
                <th className="px-5 py-3.5">STUDENT STATUS</th>
                <th className="px-5 py-3.5 text-right">ACTIONS</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filtered.map((student) => {
                return (
                  <tr key={student.id} className="hover:bg-rose-50/25">
                    <td className="px-5 py-3.5">
                      <div>
                        <p className="text-[15px] font-semibold text-slate-900">
                          {student.name}
                        </p>
                        <div className="mt-1 flex flex-wrap items-center gap-1.5">
                          <span className="inline-block rounded-full bg-rose-50 px-2.5 py-0.5 text-xs font-semibold text-[#c41e2e]">
                            {student.course}
                          </span>
                          {student.shift && (
                            <span className="inline-block rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-semibold text-slate-600">
                              {student.shift}
                            </span>
                          )}
                        </div>
                      </div>
                    </td>
                    <td className="px-5 py-3.5">
                      <span className="inline-block rounded-full border border-slate-300/70 bg-[#eaecef] px-3 py-1 text-[13px] font-semibold text-slate-700">
                        #{student.studentId}
                      </span>
                    </td>
                    <td className="px-5 py-3.5">
                      <button
                        type="button"
                        onClick={() => setStatusStudent(student)}
                        aria-label={`View report for ${student.name}`}
                        title="View student report (Performance, Attendance & Finance)"
                        className="rounded-full p-2 text-slate-600 transition-colors hover:bg-rose-50 hover:text-[#c41e2e]"
                      >
                        <FileText className="h-4 w-4" />
                      </button>
                    </td>
                    <td className="px-5 py-3.5 text-right">
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => setEditing(student)}
                          aria-label={`Edit ${student.name}`}
                          title="Edit student profile"
                          className="rounded-full p-2 text-slate-600 transition-colors hover:bg-rose-50 hover:text-[#c41e2e]"
                        >
                          <Pencil className="h-4 w-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => openPassOutModal(student)}
                          aria-label={`Move ${student.name} to Alumni`}
                          title="Move to Alumni / Pass Out"
                          className="rounded-full p-2 text-[#c41e2e] transition-colors hover:bg-rose-50"
                        >
                          <GraduationCap className="h-4 w-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {addOpen && (
        <AddStudentModal
          onClose={() => setAddOpen(false)}
          onSave={addStudent}
        />
      )}

      {editing && (
        <AddStudentModal
          initial={{
            name: editing.name,
            studentId: editing.studentId,
            course: editing.course,
            shift: editing.shift,
          }}
          onClose={() => setEditing(null)}
          onSave={(payload) => updateStudent(editing.id, payload)}
        />
      )}

      {statusStudent && (
        <StudentStatusModal
          student={statusStudent}
          onClose={() => setStatusStudent(null)}
        />
      )}

      {passOutTarget && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="pass-out-student-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 p-4 backdrop-blur-xs"
        >
          <div className="animate-admin-page-swap w-full max-w-md rounded-3xl border border-slate-200 bg-white p-6 shadow-2xl">
            <div className="flex items-center gap-3">
              <span className="flex h-10 w-10 items-center justify-center rounded-2xl bg-rose-50 text-[#c41e2e]">
                <GraduationCap className="h-5 w-5" />
              </span>
              <div>
                <h2
                  id="pass-out-student-title"
                  className="font-serif text-lg font-bold text-slate-900"
                >
                  Move to Alumni / Pass Out
                </h2>
                <p className="text-xs text-slate-500">
                  {passOutTarget.name} (#{passOutTarget.studentId})
                </p>
              </div>
            </div>

            <p className="mt-3 text-xs leading-relaxed text-slate-600">
              This archives the student to <strong>Student Alumni</strong>, revokes active login sessions, and releases their 4-digit ID for new students.
            </p>

            <div className="mt-4 space-y-3">
              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-slate-500">
                  Graduation Date
                </label>
                <input
                  type="date"
                  value={graduatedAtInput}
                  onChange={(e) => setGraduatedAtInput(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm text-slate-900 focus:border-[#c41e2e] focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-slate-500">
                  Student Score / Band
                </label>
                <input
                  type="text"
                  value={graduationNotesInput}
                  onChange={(e) => setGraduationNotesInput(e.target.value)}
                  maxLength={500}
                  placeholder="e.g., 7.5"
                  className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-[#c41e2e] focus:outline-none"
                />
              </div>
            </div>

            {passOutError && (
              <div className="mt-3 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-medium text-rose-800">
                {passOutError}
              </div>
            )}

            <div className="mt-5 flex items-center justify-end gap-2.5">
              <button
                type="button"
                onClick={() => setPassOutTarget(null)}
                disabled={passingOut}
                className="rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-50 disabled:opacity-50"
              >
                Cancel
              </button>
              <CooldownButton
                type="button"
                onClick={() => void confirmPassOutStudent()}
                disabled={passingOut}
                className="rounded-xl bg-[#c41e2e] px-5 py-2 text-xs font-bold text-white shadow-xs transition-colors hover:bg-[#991623] disabled:cursor-not-allowed disabled:opacity-60"
              >
                {passingOut ? "Moving..." : "Confirm Pass Out"}
              </CooldownButton>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
