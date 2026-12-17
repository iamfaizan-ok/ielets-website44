"use client";

import { useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { ArrowRight, ChevronDown, GraduationCap } from "lucide-react";
import { useAuth } from "@/context/AuthContext";

function IeltsDashboardIllustration() {
  return (
    <div className="relative mx-auto w-full max-w-lg overflow-hidden">
      <Image
        src="/dashboard-ielts-hero-v2.jpg"
        alt="Students preparing for IELTS with books and laptop"
        width={980}
        height={576}
        priority
        className="h-auto w-full select-none mix-blend-multiply brightness-[1.04] contrast-[1.06]"
      />
    </div>
  );
}

export function DashboardHero() {
  const { user } = useAuth();
  const [academicOpen, setAcademicOpen] = useState(false);
  const displayName = user?.first_name || user?.username || "Learner";

  return (
    <section className="site-container pt-6 pb-6 sm:px-6 lg:px-10 xl:px-12 sm:pt-8 sm:pb-8">
      <div className="grid items-center gap-8 lg:grid-cols-12">
        <div className="lg:col-span-6 min-w-0">
          <span className="inline-block rounded-full bg-forest/10 px-3.5 py-1 text-xs font-semibold uppercase tracking-[0.14em] text-forest">
            Student Dashboard · Target Band {user?.target_band ?? "7.5"}
          </span>

          <h1 className="mt-4 font-serif text-2xl font-semibold leading-[1.15] tracking-tight text-ink sm:text-3xl lg:text-[2.1rem] sm:whitespace-nowrap">
            Welcome back, {displayName}!
          </h1>

          <p className="mt-4 max-w-lg text-base leading-relaxed text-muted sm:text-lg">
            Your personalized IELTS workspace is synced with PostgreSQL. Pick
            any skill below and keep building steady momentum toward your target
            band score.
          </p>

          <div className="mt-7 w-full max-w-md space-y-3">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-[1.35fr_1fr]">
              <Link
                href="#modules"
                className="inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-full border border-forest/35 bg-surface px-5 py-3 text-sm font-semibold text-forest shadow-2xs transition-colors hover:border-forest hover:bg-forest/5"
              >
                Start your Daily Practice
                <ArrowRight className="h-4 w-4 shrink-0" />
              </Link>
              <Link
                href="#history-analytics"
                className="inline-flex items-center justify-center whitespace-nowrap rounded-full border border-forest/35 bg-surface px-5 py-3 text-sm font-semibold text-forest shadow-2xs transition-colors hover:border-forest hover:bg-forest/5"
              >
                My Progress
              </Link>
            </div>

            <div
              className="w-full"
              onMouseEnter={() => setAcademicOpen(true)}
              onMouseLeave={() => setAcademicOpen(false)}
            >
              <button
                type="button"
                onClick={() => setAcademicOpen((prev) => !prev)}
                aria-expanded={academicOpen}
                className="inline-flex w-full items-center justify-center gap-2 rounded-full bg-forest px-6 py-3 text-sm font-semibold text-white shadow-xs transition-colors hover:bg-forest-dark"
              >
                <GraduationCap className="h-4 w-4 shrink-0" />
                Student Academic
                <ChevronDown
                  className={`h-4 w-4 shrink-0 transition-transform ${
                    academicOpen ? "rotate-180" : ""
                  }`}
                />
              </button>

              {academicOpen && (
                <div className="mt-2.5 space-y-1.5 rounded-2xl border border-border bg-surface p-2 shadow-md">
                  {[
                    { label: "Student Mocktest-progress", href: "/student-academic?tab=mock-test" },
                    { label: "Student Finance", href: "/student-academic?tab=finance" },
                    { label: "Student Attendance", href: "/student-academic?tab=attendance" },
                  ].map((item) => (
                    <Link
                      key={item.label}
                      href={item.href}
                      onClick={() => setAcademicOpen(false)}
                      className="group flex items-center justify-between gap-2 rounded-xl border border-border/70 bg-cream/60 px-4 py-2.5 text-xs font-semibold text-ink transition-colors hover:border-forest/40 hover:bg-surface hover:text-forest"
                    >
                      <span className="inline-flex items-center gap-2">
                        <span className="h-1.5 w-1.5 rounded-full bg-forest/70 group-hover:bg-forest" />
                        {item.label}
                      </span>
                      <ArrowRight className="h-3.5 w-3.5 shrink-0 text-muted transition-transform group-hover:translate-x-0.5 group-hover:text-forest" />
                    </Link>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>

        <div className="lg:col-span-6">
          <IeltsDashboardIllustration />
        </div>
      </div>
    </section>
  );
}
