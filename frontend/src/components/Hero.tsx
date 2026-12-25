"use client";

import Link from "next/link";
import { ArrowRight, Award, BookOpen, Clock } from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import { HERO_FEATURES } from "@/data/landing";

const FEATURE_ICONS = [Award, BookOpen, Clock];

function HeroIllustration() {
  return (
    <div className="relative mx-auto w-full max-w-md">
      <svg
        viewBox="0 0 420 340"
        fill="none"
        className="w-full h-auto"
        aria-label="Student practicing IELTS at a study desk"
      >
        {/* Warm arch backdrop */}
        <path
          d="M70 300V165C70 87.68 132.68 25 210 25C287.32 25 350 87.68 350 165V300H70Z"
          fill="#F9ECEE"
        />
        <circle cx="318" cy="78" r="24" fill="#C41E2E" fillOpacity="0.14" />

        {/* Potted plant */}
        <path d="M84 260H116L111 298H89L84 260Z" fill="#0E2B5C" />
        <path
          d="M100 260C100 240 84 226 76 222C86 220 98 228 100 242C102 225 114 214 126 214C118 225 108 242 100 260Z"
          fill="#C41E2E"
        />

        {/* Student */}
        <circle cx="215" cy="112" r="26" fill="#F3B892" />
        <path
          d="M190 108C190 92 202 82 216 82C232 82 242 93 241 110C234 102 223 99 212 100C202 101 194 104 190 108Z"
          fill="#0F172A"
        />
        <path
          d="M168 232C168 176 188 150 215 150C242 150 262 176 262 232H168Z"
          fill="#C41E2E"
        />

        {/* Desk */}
        <rect x="64" y="232" width="292" height="14" rx="7" fill="#991623" />
        <rect x="92" y="246" width="12" height="54" rx="4" fill="#7A111B" />
        <rect x="316" y="246" width="12" height="54" rx="4" fill="#7A111B" />

        {/* Laptop */}
        <path d="M168 232L180 176H252L242 232H168Z" fill="#FFFFFF" stroke="#C41E2E" strokeWidth="3" />
        <rect x="155" y="226" width="96" height="6" rx="3" fill="#0F172A" />
        <circle cx="210" cy="204" r="6" fill="#0E2B5C" />

        {/* Books stack */}
        <rect x="272" y="218" width="54" height="14" rx="3" fill="#C41E2E" />
        <rect x="278" y="206" width="44" height="12" rx="3" fill="#0E2B5C" />
      </svg>
    </div>
  );
}

export function Hero() {
  const { user, openAuthModal } = useAuth();

  function scrollToModules() {
    document
      .getElementById("modules")
      ?.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  return (
    <section className="mx-auto w-full max-w-7xl px-4 py-12 sm:px-6 lg:px-8 lg:py-16">
      <div className="grid items-center gap-8 lg:grid-cols-12">
        <div className="lg:col-span-6 min-w-0">
          <p className="inline-flex items-center gap-2 rounded-full bg-crimson/10 px-4 py-1.5 text-xs font-semibold uppercase tracking-[0.14em] text-crimson sm:text-[13px]">
            Online IELTS Preparation
          </p>
          <h1 className="mt-3.5 font-serif text-4xl font-semibold leading-[1.08] tracking-tight text-ink sm:text-5xl lg:text-[56px]">
            Big ambitions.
            <br />
            Better English.
          </h1>
          <p className="mt-4 max-w-xl text-base leading-relaxed text-muted sm:text-lg">
            Meet PRIME IELTS COLLEGE. Your structured space to train English
            skills, build daily study habits, and move from prep to perfect.
          </p>

          <div className="mt-6 flex flex-wrap items-center gap-3">
            {user ? (
              <>
                <button
                  type="button"
                  onClick={scrollToModules}
                  className="inline-flex h-12 items-center justify-center gap-2 rounded-full border border-forest/80 bg-forest/90 px-6 text-[15px] font-semibold text-white shadow-xs transition-colors hover:bg-forest sm:h-[50px] sm:px-7 sm:text-base"
                >
                  Start Daily Practice
                  <ArrowRight className="h-[18px] w-[18px] sm:h-5 sm:w-5" />
                </button>
                <Link
                  href="/performance"
                  className="inline-flex h-12 items-center justify-center rounded-full border border-border bg-surface px-6 text-[15px] font-semibold text-ink transition-colors hover:border-forest/40 hover:bg-cream-dark sm:h-[50px] sm:px-7 sm:text-base"
                >
                  My Progress
                </Link>
              </>
            ) : (
              <>
                <button
                  type="button"
                  onClick={() => openAuthModal("signup")}
                  className="inline-flex h-12 items-center justify-center gap-2 rounded-full border border-forest/80 bg-forest/90 px-6 text-[15px] font-semibold text-white shadow-xs transition-colors hover:bg-forest sm:h-[50px] sm:px-7 sm:text-base"
                >
                  Free Login
                  <ArrowRight className="h-[18px] w-[18px] sm:h-5 sm:w-5" />
                </button>
                <Link
                  href="#modules"
                  className="inline-flex h-12 items-center justify-center rounded-full border border-border bg-surface px-6 text-[15px] font-semibold text-ink transition-colors hover:border-forest/40 hover:bg-cream-dark sm:h-[50px] sm:px-7 sm:text-base"
                >
                  Explore our modules
                </Link>
              </>
            )}
          </div>

          <div className="mt-6 inline-flex items-center gap-3 rounded-full border border-ink bg-surface px-4 py-2">
            <div className="flex -space-x-2">
              <span className="flex h-7 w-7 items-center justify-center rounded-full bg-forest/10 text-xs font-bold text-forest ring-2 ring-surface sm:h-8 sm:w-8">
                AR
              </span>
              <span className="flex h-7 w-7 items-center justify-center rounded-full bg-amber-100 text-xs font-bold text-amber-800 ring-2 ring-surface sm:h-8 sm:w-8">
                DK
              </span>
              <span className="flex h-7 w-7 items-center justify-center rounded-full bg-sky-100 text-xs font-bold text-sky-800 ring-2 ring-surface sm:h-8 sm:w-8">
                SM
              </span>
            </div>
            <span className="text-sm font-medium text-muted sm:text-[15px]">
              Join <strong className="text-ink">45k+ students</strong> on their
              IELTS journey
            </span>
          </div>
        </div>

        <div className="lg:col-span-6">
          <HeroIllustration />
        </div>
      </div>

      {/* 3-column value proposition strip */}
      <div className="mt-8 grid gap-4 border-t border-border pt-6 sm:grid-cols-3 sm:gap-6">
        {HERO_FEATURES.map((feat, idx) => {
          const Icon = FEATURE_ICONS[idx];
          return (
            <div key={feat.title} className="flex items-start gap-3.5">
              <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-border bg-surface text-forest sm:h-12 sm:w-12">
                <Icon className="h-5 w-5 sm:h-6 sm:w-6" />
              </div>
              <div>
                <h2 className="text-base font-semibold text-ink sm:text-[17px]">{feat.title}</h2>
                <p className="mt-0.5 text-sm text-muted sm:text-[15px]">{feat.description}</p>
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}
