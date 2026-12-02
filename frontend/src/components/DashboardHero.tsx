"use client";

import Image from "next/image";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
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
        className="h-auto w-full mix-blend-multiply"
      />
    </div>
  );
}

export function DashboardHero() {
  const { user } = useAuth();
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

          <div className="mt-7 flex flex-wrap items-center gap-3.5">
            <Link
              href="#modules"
              className="inline-flex items-center gap-2 rounded-full border border-forest/80 bg-forest/90 px-6 py-3 text-sm font-semibold text-white shadow-xs transition-colors hover:bg-forest"
            >
              Start your Daily Practice
              <ArrowRight className="h-4 w-4" />
            </Link>
            <Link
              href="#history-analytics"
              className="inline-flex items-center rounded-full border border-border bg-surface px-6 py-3 text-sm font-semibold text-ink transition-colors hover:border-forest/40 hover:bg-cream-dark"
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
