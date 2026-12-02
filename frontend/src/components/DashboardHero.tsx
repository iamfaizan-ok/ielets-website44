"use client";

import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { useAuth } from "@/context/AuthContext";

function IeltsDashboardIllustration() {
  return (
    <div className="relative mx-auto w-full max-w-md">
      <svg
        viewBox="0 0 440 340"
        fill="none"
        className="w-full h-auto"
        aria-label="IELTS study workspace illustration"
      >
        <path
          d="M60 306V165C60 84.92 124.92 20 205 20H235C315.08 20 380 84.92 380 165V306H60Z"
          fill="#F9ECEE"
        />
        <circle cx="332" cy="76" r="26" fill="#C41E2E" fillOpacity="0.14" />
        <circle cx="102" cy="96" r="16" fill="#0E2B5C" fillOpacity="0.08" />
        <rect
          x="96"
          y="78"
          width="248"
          height="176"
          rx="20"
          fill="#FFFFFF"
          stroke="#E2E8F0"
          strokeWidth="2"
        />
        <rect x="120" y="102" width="84" height="10" rx="5" fill="#C41E2E" />
        <rect x="120" y="120" width="136" height="8" rx="4" fill="#E2E8F0" />
        <rect x="274" y="98" width="48" height="36" rx="10" fill="#C41E2E" />
        <text
          x="298"
          y="114"
          textAnchor="middle"
          fill="#FEE2E2"
          fontSize="8"
          fontWeight="600"
          fontFamily="sans-serif"
        >
          BAND
        </text>
        <text
          x="298"
          y="128"
          textAnchor="middle"
          fill="#FFFFFF"
          fontSize="13"
          fontWeight="700"
          fontFamily="sans-serif"
        >
          8.0
        </text>
        <rect x="120" y="152" width="202" height="10" rx="5" fill="#F5F7FA" />
        <rect x="120" y="152" width="150" height="10" rx="5" fill="#C41E2E" />
        <rect x="120" y="174" width="202" height="10" rx="5" fill="#F5F7FA" />
        <rect x="120" y="174" width="132" height="10" rx="5" fill="#0E2B5C" />
        <rect x="120" y="196" width="202" height="10" rx="5" fill="#F5F7FA" />
        <rect x="120" y="196" width="118" height="10" rx="5" fill="#64748B" />
        <rect x="120" y="218" width="202" height="10" rx="5" fill="#F5F7FA" />
        <rect x="120" y="218" width="164" height="10" rx="5" fill="#C41E2E" />
        <rect x="64" y="268" width="312" height="14" rx="7" fill="#991623" />
        <rect x="108" y="254" width="66" height="14" rx="3" fill="#C41E2E" />
        <rect x="116" y="242" width="52" height="12" rx="3" fill="#0E2B5C" />
      </svg>
    </div>
  );
}

export function DashboardHero() {
  const { user } = useAuth();
  const displayName = user?.first_name || user?.username || "Learner";

  return (
    <section className="mx-auto max-w-6xl px-4 pt-6 pb-6 sm:px-6 sm:pt-8 sm:pb-8">
      <div className="grid items-center gap-8 lg:grid-cols-12">
        <div className="lg:col-span-6 min-w-0">
          <span className="inline-block rounded-full bg-forest/10 px-3.5 py-1 text-xs font-semibold uppercase tracking-[0.14em] text-forest">
            Student Dashboard · Target Band {user?.target_band ?? "7.5"}
          </span>

          <h1 className="mt-4 font-serif text-4xl font-semibold leading-[1.12] tracking-tight text-ink sm:text-5xl">
            Welcome back, {displayName}!
          </h1>

          <p className="mt-4 max-w-lg text-base leading-relaxed text-muted sm:text-lg">
            Your personalized IELTS workspace is synced with PostgreSQL. Pick
            any skill below and keep building steady momentum toward your target
            band score.
          </p>

          <div className="mt-7 flex flex-wrap items-center gap-3.5">
            <Link
              href="#modules"
              className="inline-flex items-center gap-2 rounded-full border border-ink bg-forest-dark px-6 py-3 text-sm font-bold text-white shadow-xs transition-colors hover:bg-forest"
            >
              Start your Daily Practice
              <ArrowRight className="h-4 w-4" />
            </Link>
            <Link
              href="#history-analytics"
              className="inline-flex items-center rounded-full border border-ink bg-surface px-6 py-3 text-sm font-semibold text-ink transition-colors hover:bg-cream-dark"
            >
              My Progress
            </Link>
          </div>
        </div>

        <div className="lg:col-span-6">
          <IeltsDashboardIllustration />
        </div>
      </div>
    </section>
  );
}
