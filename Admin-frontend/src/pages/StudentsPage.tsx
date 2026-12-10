import { useState } from "react";
import { Link } from "react-router-dom";
import {
  Activity,
  Calendar,
  Pencil,
  Plus,
  Search,
  Trash2,
  Wallet,
} from "lucide-react";
import { AddStudentModal } from "../components/AddStudentModal";
import { useAdmin } from "../context/AdminContext";
import type { AdminStudent } from "../data/adminData";

const COURSES = [
  "All",
  "IELTS Academic",
  "IELTS General",
  "Spoken English & Fluency",
  "PTE Academic",
];

export function StudentsPage() {
  const { students, addStudent, updateStudent, deleteStudent } = useAdmin();
  const [search, setSearch] = useState("");
  const [courseFilter, setCourseFilter] = useState("All");
  const [addOpen, setAddOpen] = useState(false);
  const [editing, setEditing] = useState<AdminStudent | null>(null);

  const query = search.trim().toLowerCase();
  const filtered = students.filter((s) => {
    const matchesQuery =
      !query ||
      s.name.toLowerCase().includes(query) ||
      s.studentId.toLowerCase().includes(query);
    const matchesCourse = courseFilter === "All" || s.course === courseFilter;
    return matchesQuery && matchesCourse;
  });

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
            DASHBOARD <span className="mx-1">/</span>{" "}
            <span className="text-[#c41e2e]">ALL STUDENTS</span>
          </p>
          <h1 className="mt-1 font-serif text-2xl font-bold tracking-tight text-slate-900">
            Student Directory
          </h1>
        </div>

        <button
          type="button"
          onClick={() => setAddOpen(true)}
          className="inline-flex items-center gap-1.5 rounded-full bg-[#c41e2e] px-5 py-2.5 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-[#991623]"
        >
          <Plus className="h-4 w-4" />
          Add New Student
        </button>
      </div>

      <div className="overflow-hidden rounded-3xl border border-[#c41e2e]/15 bg-[#f5f6f8] shadow-[0_4px_20px_rgba(15,23,42,0.03)]">
        {/* Search & Filter Chips */}
        <div className="space-y-3 border-b border-slate-100 p-4 sm:px-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="relative w-full max-w-xs">
              <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search by Name or ID..."
                className="w-full rounded-full border border-slate-300/70 bg-[#eaecef]/80 py-2 pl-10 pr-4 text-sm text-slate-800 placeholder:text-slate-400 focus:border-[#c41e2e] focus:bg-[#f5f6f8] focus:outline-none"
              />
            </div>
            <p className="text-xs text-slate-500">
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
                className={`rounded-full px-3 py-1 text-xs font-semibold transition-colors ${
                  courseFilter === course
                    ? "bg-[#c41e2e] text-white"
                    : "bg-slate-100 text-slate-600 hover:bg-rose-50 hover:text-[#c41e2e]"
                }`}
              >
                {course}
              </button>
            ))}
          </div>
        </div>

        {/* Table */}
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b border-slate-200/80 bg-[#eceef2] text-[11px] font-bold uppercase tracking-wider text-slate-500">
                <th className="px-5 py-3.5">#</th>
                <th className="px-5 py-3.5">STUDENT</th>
                <th className="px-5 py-3.5">STUDENT ID</th>
                <th className="px-5 py-3.5">QUICK LINKS</th>
                <th className="px-5 py-3.5 text-right">ACTIONS</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filtered.map((student, index) => {
                const initials = student.name
                  .split(/\s+/)
                  .map((p) => p[0])
                  .join("")
                  .slice(0, 2)
                  .toUpperCase();
                return (
                  <tr key={student.id} className="hover:bg-rose-50/25">
                    <td className="px-5 py-3.5 text-xs font-medium text-slate-400">
                      {index + 1}
                    </td>
                    <td className="px-5 py-3.5">
                      <div className="flex items-center gap-3">
                        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-rose-50 text-xs font-bold text-[#c41e2e]">
                          {initials}
                        </span>
                        <div>
                          <p className="font-semibold text-slate-900">
                            {student.name}
                          </p>
                          <span className="mt-0.5 inline-block rounded-full bg-rose-50 px-2.5 py-0.5 text-[11px] font-semibold text-[#c41e2e]">
                            {student.course}
                          </span>
                        </div>
                      </div>
                    </td>
                    <td className="px-5 py-3.5">
                      <span className="inline-block rounded-full border border-slate-300/70 bg-[#eaecef] px-3 py-1 text-xs font-semibold text-slate-700">
                        #{student.studentId}
                      </span>
                    </td>
                    <td className="px-5 py-3.5">
                      <div className="flex flex-wrap items-center gap-2">
                        <Link
                          to="/students"
                          className="inline-flex items-center gap-1 rounded-full bg-rose-50 px-3 py-1 text-xs font-semibold text-[#c41e2e] hover:bg-rose-100"
                        >
                          <Activity className="h-3.5 w-3.5" />
                          Tests
                        </Link>
                        <Link
                          to="/attendance"
                          className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-700 hover:bg-emerald-100"
                        >
                          <Calendar className="h-3.5 w-3.5" />
                          Attendance
                        </Link>
                        <Link
                          to="/finance"
                          className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-3 py-1 text-xs font-semibold text-amber-700 hover:bg-amber-100"
                        >
                          <Wallet className="h-3.5 w-3.5" />
                          Finance
                        </Link>
                      </div>
                    </td>
                    <td className="px-5 py-3.5 text-right">
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => setEditing(student)}
                          aria-label={`Edit ${student.name}`}
                          className="rounded-full p-2 text-slate-600 transition-colors hover:bg-rose-50 hover:text-[#c41e2e]"
                        >
                          <Pencil className="h-4 w-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => deleteStudent(student.id)}
                          aria-label={`Delete ${student.name}`}
                          className="rounded-full p-2 text-rose-500 transition-colors hover:bg-rose-50"
                        >
                          <Trash2 className="h-4 w-4" />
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
          }}
          onClose={() => setEditing(null)}
          onSave={(payload) => updateStudent(editing.id, payload)}
        />
      )}
    </div>
  );
}
