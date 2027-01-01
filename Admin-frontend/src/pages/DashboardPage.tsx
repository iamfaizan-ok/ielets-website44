import { memo, useEffect, useMemo, useState, type ComponentType } from "react";
import { Link } from "react-router-dom";
import {
  ArrowUpRight,
  CalendarCheck,
  CheckCircle2,
  UserCheck,
  Users,
  Wallet,
  XCircle,
} from "lucide-react";
import { useAdmin } from "../context/AdminContext";

export function DashboardPage() {
  const { students, shiftFilter, setShiftFilter } = useAdmin();

  const {
    totalStudents,
    todayPresent,
    todayAbsent,
    feeCollected,
    expectedFee,
  } = useMemo(() => {
    let present = 0;
    let collected = 0;
    let expected = 0;
    for (const s of students) {
      if (s.attendance[3]) present += 1;
      collected += s.paidAmount;
      expected += s.standardFee;
    }
    return {
      totalStudents: students.length,
      todayPresent: present,
      todayAbsent: students.length - present,
      feeCollected: collected,
      expectedFee: expected,
    };
  }, [students]);

  return (
    <div className="space-y-3">
      {/* Clean Open Header (No Box, Tight Vertical Spacing) */}
      <section className="flex flex-wrap items-start justify-between gap-2.5 border-b border-slate-300/60 pb-2.5">
        <div>
          <h1 className="font-serif text-2xl font-bold tracking-tight text-slate-900 sm:text-[28px]">
            Welcome back, Administrator
          </h1>
          <p className="mt-1 text-sm text-slate-500 sm:text-base">
            Monitor student enrollments, daily attendance, and fee collections in one place.
          </p>
        </div>

        <div className="flex flex-col items-end gap-2">
          <Link
            to="/verification"
            className="inline-flex items-center gap-2 rounded-full bg-[#c41e2e] px-5 py-2 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-[#991623]"
          >
            <UserCheck className="h-4 w-4" />
            Student Verification
          </Link>

          <div className="flex items-center gap-1.5">
            {(["Morning", "Evening"] as const).map((shift) => {
              const active = shiftFilter === shift;
              return (
                <button
                  key={shift}
                  type="button"
                  aria-pressed={active}
                  onClick={() => setShiftFilter(active ? "All" : shift)}
                  className={`rounded-full border px-3.5 py-1 text-xs font-semibold transition-all ${
                    active
                      ? "border-[#c41e2e] bg-rose-50 text-[#c41e2e] shadow-xs"
                      : "border-slate-300/80 bg-white text-slate-600 hover:border-[#c41e2e]/40 hover:text-[#c41e2e]"
                  }`}
                >
                  {shift}
                </button>
              );
            })}
          </div>
        </div>
      </section>

      {/* 4 Animated Digital Circular Gauges (no boxes) */}
      <section className="grid grid-cols-2 gap-2.5 sm:gap-3 py-0.5 lg:grid-cols-4 justify-items-center">
        <DigitalCircularStat
          label="Total Students"
          meta="Active enrolled"
          target={totalStudents}
          max={Math.max(totalStudents, 20)}
          color="#c41e2e"
          trackColor="rgba(196, 30, 46, 0.12)"
          icon={Users}
        />
        <DigitalCircularStat
          label="Today Present"
          meta="Latest session"
          target={todayPresent}
          max={Math.max(totalStudents, 1)}
          color="#10b981"
          trackColor="rgba(16, 185, 129, 0.14)"
          icon={CheckCircle2}
        />
        <DigitalCircularStat
          label="Today Absent"
          meta="Needs follow-up"
          target={todayAbsent}
          max={Math.max(totalStudents, 1)}
          color="#f59e0b"
          trackColor="rgba(245, 158, 11, 0.15)"
          icon={XCircle}
        />
        <DigitalCircularStat
          label="Fee Collected"
          meta="Tuition revenue"
          target={feeCollected}
          max={Math.max(expectedFee, 1)}
          prefix="Rs. "
          color="#c41e2e"
          trackColor="rgba(196, 30, 46, 0.12)"
          icon={Wallet}
        />
      </section>

      {/* 3 Quick Workspace Cards */}
      <section className="grid gap-2.5 sm:gap-3 md:grid-cols-3">
        {[
          {
            to: "/students",
            title: "All Student Report",
            desc: "Manage student directory, courses, admissions, and quick profiles.",
            badge: `${totalStudents} Students`,
            icon: Users,
          },
          {
            to: "/attendance",
            title: "Attendance Matrix",
            desc: "Interactive 4-day classroom attendance tracking and lock controls.",
            badge: "4-Day View",
            icon: CalendarCheck,
          },
          {
            to: "/finance",
            title: "Finance Report",
            desc: "Track collected fees, pending balances, and student receipts.",
            badge: `Rs. ${feeCollected.toLocaleString()}`,
            icon: Wallet,
          },
        ].map((card) => {
          const Icon = card.icon;
          return (
            <Link
              key={card.to}
              to={card.to}
              className="group flex flex-col justify-between rounded-3xl border border-[#c41e2e]/15 bg-[#f5f6f8] p-3 sm:p-4 shadow-[0_4px_20px_rgba(15,23,42,0.03)] transition-all hover:-translate-y-0.5 hover:border-[#c41e2e]/35 hover:shadow-md"
            >
              <div>
                <div className="flex items-center justify-between">
                  <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-rose-50 text-[#c41e2e]">
                    <Icon className="h-5 w-5" />
                  </span>
                  <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-semibold text-slate-600">
                    {card.badge}
                  </span>
                </div>
                <h2 className="mt-3 font-serif text-xl font-bold text-slate-900 group-hover:text-[#c41e2e]">
                  {card.title}
                </h2>
                <p className="mt-1 text-sm leading-relaxed text-slate-500">
                  {card.desc}
                </p>
              </div>
              <div className="mt-3 flex items-center justify-between border-t border-slate-100 pt-2.5 text-sm font-bold text-[#c41e2e]">
                <span>Open workspace</span>
                <ArrowUpRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
              </div>
            </Link>
          );
        })}
      </section>
    </div>
  );
}

const DigitalCircularStat = memo(function DigitalCircularStat({
  label,
  meta,
  target,
  max,
  prefix = "",
  color,
  trackColor,
  icon: Icon,
}: {
  label: string;
  meta: string;
  target: number;
  max: number;
  prefix?: string;
  color: string;
  trackColor: string;
  icon: ComponentType<{ className?: string }>;
}) {
  const [displayValue, setDisplayValue] = useState(0);
  const [progress, setProgress] = useState(0);

  useEffect(() => {
    let frameId = 0;
    const duration = 1100;
    const start = performance.now();
    const targetPct = Math.min(1, Math.max(0, target / max));

    function tick(now: number) {
      const elapsed = now - start;
      const t = Math.min(1, elapsed / duration);
      const eased = 1 - Math.pow(1 - t, 3);
      setDisplayValue(Math.round(target * eased));
      setProgress(targetPct * eased);
      if (t < 1) {
        frameId = requestAnimationFrame(tick);
      }
    }

    frameId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frameId);
  }, [target, max]);

  const size = 148;
  const stroke = 9;
  const radius = (size - stroke) / 2;
  const circumference = 2 * Math.PI * radius;
  const dashOffset = circumference * (1 - progress);

  return (
    <div className="flex flex-col items-center text-center">
      <div className="relative flex items-center justify-center">
        <svg width={size} height={size} className="-rotate-90">
          <circle
            cx={size / 2}
            cy={size / 2}
            r={radius}
            fill="#ffffff"
            stroke={trackColor}
            strokeWidth={stroke}
          />
          <circle
            cx={size / 2}
            cy={size / 2}
            r={radius}
            fill="none"
            stroke={color}
            strokeWidth={stroke}
            strokeLinecap="round"
            strokeDasharray={circumference}
            strokeDashoffset={dashOffset}
          />
        </svg>

        <div className="absolute inset-0 flex flex-col items-center justify-center px-3">
          <span
            className="mb-1 flex h-7 w-7 items-center justify-center rounded-full"
            style={{ backgroundColor: trackColor, color }}
          >
            <Icon className="h-3.5 w-3.5" />
          </span>
          <span className="font-serif text-xl font-bold tabular-nums tracking-tight text-slate-900">
            {prefix}
            {displayValue.toLocaleString()}
          </span>
        </div>
      </div>

      <p className="mt-2.5 text-[13px] font-bold uppercase tracking-wider text-slate-700">
        {label}
      </p>
      <p className="text-xs text-slate-500">{meta}</p>
    </div>
  );
});
