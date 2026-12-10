import { useState, type FormEvent } from "react";
import {
  CheckCircle2,
  Eye,
  Plus,
  Search,
  TrendingUp,
  Users,
  Wallet,
  X,
} from "lucide-react";
import { useAdmin } from "../context/AdminContext";
import { STANDARD_FEE, type AdminStudent } from "../data/adminData";

export function FinancePage() {
  const { students, addPayment } = useAdmin();
  const [searchInput, setSearchInput] = useState("");
  const [appliedQuery, setAppliedQuery] = useState("");
  const [statementStudent, setStatementStudent] = useState<AdminStudent | null>(null);
  const [paymentStudent, setPaymentStudent] = useState<AdminStudent | null>(null);
  const [paymentAmount, setPaymentAmount] = useState("15000");

  function handleSearch(e: FormEvent) {
    e.preventDefault();
    setAppliedQuery(searchInput.trim().toLowerCase());
  }

  function handleAddPayment(e: FormEvent) {
    e.preventDefault();
    if (!paymentStudent) return;
    const numeric = Number(paymentAmount);
    if (numeric > 0) {
      addPayment(paymentStudent.id, numeric);
    }
    setPaymentStudent(null);
  }

  const totalExpected = students.reduce((sum, s) => sum + s.standardFee, 0);
  const totalCollected = students.reduce((sum, s) => sum + s.paidAmount, 0);
  const pendingReceivables = Math.max(0, totalExpected - totalCollected);
  const collectionPct =
    totalExpected > 0 ? Math.round((totalCollected / totalExpected) * 100) : 0;

  const filtered = appliedQuery
    ? students.filter(
        (s) =>
          s.name.toLowerCase().includes(appliedQuery) ||
          s.studentId.toLowerCase().includes(appliedQuery),
      )
    : students;

  return (
    <div className="space-y-5">
      <div>
        <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
          DASHBOARD <span className="mx-1">/</span>{" "}
          <span className="text-[#c41e2e]">FINANCE</span>
        </p>
        <h1 className="mt-1 font-serif text-2xl font-bold tracking-tight text-slate-900">
          Finance Report
        </h1>
        <p className="mt-0.5 text-sm text-slate-500">
          Fee collection summary and student payment statements
        </p>
      </div>

      {/* 3 Modern Summary Cards */}
      <div className="grid gap-4 md:grid-cols-3">
        <div className="rounded-3xl border border-[#c41e2e]/15 bg-[#f5f6f8] p-5 shadow-[0_4px_20px_rgba(15,23,42,0.03)]">
          <div className="flex items-center justify-between">
            <p className="text-xs font-semibold text-slate-500">Total Collected</p>
            <span className="flex h-9 w-9 items-center justify-center rounded-2xl bg-emerald-50 text-emerald-600">
              <CheckCircle2 className="h-4 w-4" />
            </span>
          </div>
          <p className="mt-3 font-serif text-2xl font-bold text-slate-900">
            Rs. {totalCollected.toLocaleString()}
          </p>
          <p className="mt-1.5 inline-flex items-center gap-1 text-xs font-semibold text-emerald-600">
            <TrendingUp className="h-3.5 w-3.5" />
            {collectionPct}% of expected tuition collected
          </p>
        </div>

        <div className="rounded-3xl border border-[#c41e2e]/15 bg-[#f5f6f8] p-5 shadow-[0_4px_20px_rgba(15,23,42,0.03)]">
          <div className="flex items-center justify-between">
            <p className="text-xs font-semibold text-slate-500">
              Pending Receivables
            </p>
            <span className="flex h-9 w-9 items-center justify-center rounded-2xl bg-amber-50 text-amber-600">
              <Wallet className="h-4 w-4" />
            </span>
          </div>
          <p className="mt-3 font-serif text-2xl font-bold text-[#c2610c]">
            Rs. {pendingReceivables.toLocaleString()}
          </p>
          <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-slate-100">
            <div
              className="h-full rounded-full bg-[#c41e2e]"
              style={{ width: `${collectionPct}%` }}
            />
          </div>
        </div>

        <div className="rounded-3xl border border-[#c41e2e]/15 bg-[#f5f6f8] p-5 shadow-[0_4px_20px_rgba(15,23,42,0.03)]">
          <div className="flex items-center justify-between">
            <p className="text-xs font-semibold text-slate-500">
              Registered Students
            </p>
            <span className="flex h-9 w-9 items-center justify-center rounded-2xl bg-rose-50 text-[#c41e2e]">
              <Users className="h-4 w-4" />
            </span>
          </div>
          <p className="mt-3 font-serif text-2xl font-bold text-slate-900">
            {students.length}
          </p>
          <p className="mt-1.5 text-xs font-semibold text-[#c41e2e]">
            Standard Fee: Rs. {STANDARD_FEE.toLocaleString()} / student
          </p>
        </div>
      </div>

      {/* Student Fee Management Table */}
      <div className="overflow-hidden rounded-3xl border border-[#c41e2e]/15 bg-[#f5f6f8] shadow-[0_4px_20px_rgba(15,23,42,0.03)]">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 p-4 sm:px-6">
          <div>
            <h2 className="font-serif text-base font-bold text-slate-900">
              Student Fee Management
            </h2>
            <p className="text-xs text-slate-400">
              Individual fee statements and installments
            </p>
          </div>

          <form onSubmit={handleSearch} className="flex w-full max-w-sm items-center gap-2">
            <div className="relative flex-1">
              <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={searchInput}
                onChange={(e) => {
                  setSearchInput(e.target.value);
                  if (!e.target.value.trim()) setAppliedQuery("");
                }}
                placeholder="Search by name or ID..."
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
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b border-slate-200/80 bg-[#eceef2] text-[11px] font-bold uppercase tracking-wider text-slate-500">
                <th className="px-6 py-3.5">#</th>
                <th className="px-6 py-3.5">STUDENT</th>
                <th className="px-6 py-3.5">STUDENT ID</th>
                <th className="px-6 py-3.5">STATUS</th>
                <th className="px-6 py-3.5 text-right">ACTIONS</th>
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
                    <td className="px-6 py-3.5 text-xs font-medium text-slate-400">
                      {index + 1}
                    </td>
                    <td className="px-6 py-3.5">
                      <div className="flex items-center gap-3">
                        <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-rose-50 text-[11px] font-bold text-[#c41e2e]">
                          {initials}
                        </span>
                        <span className="font-semibold text-slate-900">
                          {student.name}
                        </span>
                      </div>
                    </td>
                    <td className="px-6 py-3.5">
                      <span className="inline-block rounded-full border border-slate-300/70 bg-[#eaecef] px-3 py-1 text-xs font-semibold text-slate-700">
                        {student.studentId}
                      </span>
                    </td>
                    <td className="px-6 py-3.5">
                      <span
                        className={`inline-block rounded-full px-3 py-1 text-xs font-bold ${
                          student.feeStatus === "Submitted"
                            ? "bg-emerald-50 text-emerald-700"
                            : "bg-amber-50 text-amber-700"
                        }`}
                      >
                        {student.feeStatus}
                      </span>
                    </td>
                    <td className="px-6 py-3.5 text-right">
                      <div className="inline-flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => setStatementStudent(student)}
                          className="inline-flex items-center gap-1.5 rounded-full bg-rose-50 px-3.5 py-1.5 text-xs font-semibold text-[#c41e2e] transition-colors hover:bg-rose-100"
                        >
                          <Eye className="h-3.5 w-3.5" />
                          Statement
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setPaymentAmount("15000");
                            setPaymentStudent(student);
                          }}
                          className="inline-flex items-center gap-1 rounded-full bg-[#c41e2e] px-3.5 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-[#991623]"
                        >
                          <Plus className="h-3.5 w-3.5" />
                          Add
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

      {/* Statement Modal */}
      {statementStudent && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 p-4 backdrop-blur-xs">
          <div className="w-full max-w-md rounded-3xl border border-slate-300/70 bg-[#f5f6f8] p-6 shadow-xl">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h3 className="font-serif text-base font-bold text-slate-900">
                Fee Statement — {statementStudent.name}
              </h3>
              <button
                type="button"
                onClick={() => setStatementStudent(null)}
                className="rounded-full p-1.5 text-slate-400 hover:bg-slate-100"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="mt-4 space-y-2.5 text-sm">
              <div className="flex justify-between">
                <span className="text-slate-500">Student ID</span>
                <span className="font-semibold">#{statementStudent.studentId}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Standard Fee</span>
                <span className="font-semibold">
                  Rs. {statementStudent.standardFee.toLocaleString()}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Total Paid</span>
                <span className="font-semibold text-emerald-600">
                  Rs. {statementStudent.paidAmount.toLocaleString()}
                </span>
              </div>
              <div className="flex justify-between border-t border-slate-100 pt-2">
                <span className="font-semibold text-slate-700">Remaining Balance</span>
                <span className="font-bold text-[#c41e2e]">
                  Rs.{" "}
                  {Math.max(
                    0,
                    statementStudent.standardFee - statementStudent.paidAmount,
                  ).toLocaleString()}
                </span>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Add Payment Modal */}
      {paymentStudent && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 p-4 backdrop-blur-xs">
          <div className="w-full max-w-sm rounded-3xl border border-slate-300/70 bg-[#f5f6f8] p-6 shadow-xl">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h3 className="font-serif text-base font-bold text-slate-900">
                Record Payment — {paymentStudent.name}
              </h3>
              <button
                type="button"
                onClick={() => setPaymentStudent(null)}
                className="rounded-full p-1.5 text-slate-400 hover:bg-slate-100"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <form onSubmit={handleAddPayment} className="mt-4 space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700">
                  Amount (Rs.)
                </label>
                <input
                  type="number"
                  min={1}
                  required
                  value={paymentAmount}
                  onChange={(e) => setPaymentAmount(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-slate-200 px-3.5 py-2 text-sm focus:border-[#c41e2e] focus:outline-none"
                />
              </div>
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setPaymentStudent(null)}
                  className="rounded-full border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-700"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="rounded-full bg-[#c41e2e] px-5 py-2 text-xs font-semibold text-white hover:bg-[#991623]"
                >
                  Save Payment
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
