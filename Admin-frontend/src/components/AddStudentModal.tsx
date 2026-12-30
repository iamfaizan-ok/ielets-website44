import { useState, type FormEvent } from "react";
import { createPortal } from "react-dom";
import { X } from "lucide-react";

function normalizeModalCourse(course?: string): string {
  const c = (course ?? "").trim().toLowerCase();
  if (c.startsWith("pte")) return "PTE";
  if (c.includes("duolingo")) return "Duolingo";
  if (c.includes("spoken")) return "Spoken English";
  return "IELTS";
}

export function AddStudentModal({
  onClose,
  onSave,
  initial,
}: {
  onClose: () => void;
  onSave: (payload: {
    name: string;
    studentId: string;
    course: string;
    shift: "Morning" | "Evening";
  }) => void;
  initial?: {
    name: string;
    studentId: string;
    course: string;
    shift?: "Morning" | "Evening";
  };
}) {
  const [name, setName] = useState(initial?.name ?? "");
  const [studentId, setStudentId] = useState(initial?.studentId ?? "");
  const [course, setCourse] = useState(() => normalizeModalCourse(initial?.course));
  const [shift, setShift] = useState<"Morning" | "Evening">(initial?.shift ?? "Morning");

  function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (!name.trim() || !studentId.trim()) return;
    onSave({ name, studentId, course, shift });
    onClose();
  }

  return createPortal(
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 p-4 backdrop-blur-sm">
      <div className="w-full max-w-md rounded-2xl bg-[#f5f6f8] p-6 shadow-xl">
        <div className="flex items-center justify-between border-b border-slate-200 pb-3">
          <h2 className="text-base font-bold text-slate-900">
            {initial ? "Edit Student" : "Add New Student"}
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mt-4 space-y-4">
          <div>
            <label className="block text-xs font-semibold text-slate-700">
              Student Name
            </label>
            <input
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. Ali Khan"
              className="mt-1 w-full rounded-xl border border-slate-200 px-3.5 py-2 text-sm focus:border-[#c41e2e] focus:outline-none"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700">
              Student ID
            </label>
            <input
              type="text"
              required
              value={studentId}
              onChange={(e) => setStudentId(e.target.value)}
              placeholder="e.g. 1234"
              className="mt-1 w-full rounded-xl border border-slate-200 px-3.5 py-2 text-sm focus:border-[#c41e2e] focus:outline-none"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700">
              Course
            </label>
            <select
              value={course}
              onChange={(e) => setCourse(e.target.value)}
              className="mt-1 w-full rounded-xl border border-slate-200 px-3.5 py-2 text-sm focus:border-[#c41e2e] focus:outline-none"
            >
              <option value="IELTS">IELTS</option>
              <option value="PTE">PTE</option>
              <option value="Duolingo">Duolingo</option>
              <option value="Spoken English">Spoken English</option>
            </select>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700">
              Shift
            </label>
            <div className="mt-1.5 grid grid-cols-2 gap-2.5">
              {(["Morning", "Evening"] as const).map((option) => {
                const selected = shift === option;
                return (
                  <button
                    key={option}
                    type="button"
                    aria-pressed={selected}
                    onClick={() => setShift(option)}
                    className={`flex items-center justify-center gap-2 rounded-xl border px-3.5 py-2 text-xs font-semibold transition-all ${
                      selected
                        ? "border-[#c41e2e] bg-rose-50 text-[#c41e2e] ring-2 ring-[#c41e2e]/15"
                        : "border-slate-200 bg-white text-slate-700 hover:border-slate-300"
                    }`}
                  >
                    <span
                      className={`h-2 w-2 rounded-full ${
                        selected ? "bg-[#c41e2e]" : "bg-slate-300"
                      }`}
                    />
                    {option}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl border border-slate-300/70 px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-[#eaecef]"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="rounded-xl bg-[#c41e2e] px-4 py-2 text-xs font-semibold text-white hover:bg-[#991623]"
            >
              {initial ? "Save Changes" : "Add Student"}
            </button>
          </div>
        </form>
      </div>
    </div>,
    document.body,
  );
}
