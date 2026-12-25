import { GraduationCap } from "lucide-react";

export function AlumniPage() {
  return (
    <div className="space-y-5">
      <div>
        <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
          DASHBOARD <span className="mx-1">/</span>{" "}
          <span className="text-[#c41e2e]">STUDENT ALUMNI</span>
        </p>
        <h1 className="mt-1 font-serif text-2xl font-bold tracking-tight text-slate-900">
          Student Alumni
        </h1>
      </div>

      <div className="flex flex-col items-center justify-center rounded-3xl border border-slate-200/80 bg-white/80 px-6 py-16 text-center">
        <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-rose-50 text-[#c41e2e]">
          <GraduationCap className="h-6 w-6" />
        </span>
        <h2 className="mt-4 font-serif text-lg font-bold text-slate-900">
          Student Alumni Directory
        </h2>
        <p className="mt-1 max-w-md text-sm text-slate-500">
          Graduated and completed student alumni records will appear here.
        </p>
      </div>
    </div>
  );
}
