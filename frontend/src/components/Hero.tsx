"use client";

import { useState } from "react";
import Link from "next/link";
import { ArrowRight, Award, BookOpen, Clock } from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import { HERO_FEATURES } from "@/data/landing";
import { AcademicRecordLoginModal } from "./AcademicRecordLoginModal";
import { EcosystemMarquee } from "./EcosystemMarquee";
import { HeroOrbitalEmblem } from "./HeroOrbitalEmblem";

const FEATURE_ICONS = [Award, BookOpen, Clock];

export function Hero() {
  const { user, academicScopeOnly, openAuthModal } = useAuth();
  const [academicModalOpen, setAcademicModalOpen] = useState(false);

  function scrollToModules() {
    document
      .getElementById("modules")
      ?.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  return (
    <section className="site-container pt-4 pb-6 sm:pt-5 sm:pb-8">
      <div className="grid items-center gap-5 lg:grid-cols-12 lg:gap-7">
        <div className="lg:col-span-6 min-w-0">
          <p className="inline-flex items-center gap-2 rounded-full bg-crimson/10 px-3.5 py-1 text-[11px] font-semibold uppercase tracking-[0.14em] text-crimson sm:text-xs">
            Online IELTS Preparation
          </p>
          <h1 className="mt-3.5 font-serif text-[32px] font-semibold leading-[1.1] tracking-tight text-ink sm:text-[40px] lg:text-[46px]">
            Big ambitions.
            <br />
            Better English.
          </h1>
          <p className="mt-4 max-w-lg text-[15px] leading-relaxed text-muted sm:text-[16px]">
            Meet PRIME IELTS COLLEGE. Your structured space to train English
            skills, build daily study habits, and move from prep to perfect.
          </p>

          <div className="mt-6 flex flex-row flex-nowrap items-center gap-2 sm:gap-3 w-full max-w-[360px] sm:max-w-none">
            {user ? (
              academicScopeOnly ? (
                <Link
                  href="/academic-record"
                  className="flex-1 sm:flex-none whitespace-nowrap inline-flex items-center justify-center gap-1.5 sm:gap-2 h-10 sm:h-11 px-4 sm:px-6 rounded-full text-xs sm:text-sm font-semibold border border-forest/80 bg-forest/90 text-white shadow-xs transition-colors hover:bg-forest"
                >
                  Academic Record
                  <ArrowRight className="h-4 w-4 shrink-0" />
                </Link>
              ) : (
                <>
                  <button
                    type="button"
                    onClick={scrollToModules}
                    className="flex-1 sm:flex-none whitespace-nowrap inline-flex items-center justify-center gap-1.5 sm:gap-2 h-10 sm:h-11 px-4 sm:px-6 rounded-full text-xs sm:text-sm font-semibold border border-forest/80 bg-forest/90 text-white shadow-xs transition-colors hover:bg-forest"
                  >
                    Start Daily Practice
                    <ArrowRight className="h-4 w-4 shrink-0" />
                  </button>
                  <Link
                    href="/performance"
                    className="flex-1 sm:flex-none whitespace-nowrap inline-flex items-center justify-center h-10 sm:h-11 px-4 sm:px-6 rounded-full text-xs sm:text-sm font-semibold border border-border bg-surface text-ink transition-colors hover:border-forest/40 hover:bg-cream-dark"
                  >
                    My Progress
                  </Link>
                </>
              )
            ) : (
              <>
                <button
                  type="button"
                  onClick={() => openAuthModal("signup")}
                  className="flex-1 sm:flex-none whitespace-nowrap inline-flex items-center justify-center gap-1.5 sm:gap-2 h-10 sm:h-11 px-4 sm:px-6 rounded-full text-xs sm:text-sm font-semibold border border-forest/80 bg-forest/90 text-white shadow-xs transition-colors hover:bg-forest"
                >
                  Free Login
                  <ArrowRight className="h-4 w-4 shrink-0" />
                </button>
                <button
                  type="button"
                  onClick={() => setAcademicModalOpen(true)}
                  className="flex-1 sm:flex-none whitespace-nowrap inline-flex items-center justify-center h-10 sm:h-11 px-4 sm:px-6 rounded-full text-xs sm:text-sm font-semibold border border-border bg-surface text-ink transition-colors hover:border-forest/40 hover:bg-cream-dark"
                >
                  Academic Record
                </button>
              </>
            )}
          </div>

          <div className="mt-6 inline-flex items-center gap-3 rounded-full border border-ink bg-surface px-3.5 py-2">
            <div className="flex -space-x-2">
              <span className="flex h-7 w-7 items-center justify-center rounded-full bg-forest/10 text-[11px] font-bold text-forest ring-2 ring-surface">
                AR
              </span>
              <span className="flex h-7 w-7 items-center justify-center rounded-full bg-amber-100 text-[11px] font-bold text-amber-800 ring-2 ring-surface">
                DK
              </span>
              <span className="flex h-7 w-7 items-center justify-center rounded-full bg-sky-100 text-[11px] font-bold text-sky-800 ring-2 ring-surface">
                SM
              </span>
            </div>
            <span className="text-[13.5px] font-medium text-muted">
              Join <strong className="text-ink">45k+ students</strong> on their
              IELTS journey
            </span>
          </div>
        </div>

        <div className="lg:col-span-6">
          <HeroOrbitalEmblem />
        </div>
      </div>

      <EcosystemMarquee />

      {/* 3-column value proposition strip */}
      <div className="mt-4 grid gap-4 border-t border-border pt-6 sm:grid-cols-3 sm:gap-6">
        {HERO_FEATURES.map((feat, idx) => {
          const Icon = FEATURE_ICONS[idx];
          return (
            <div key={feat.title} className="flex items-start gap-3.5">
              <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-border bg-surface text-forest">
                <Icon className="h-5 w-5" />
              </div>
              <div>
                <h2 className="text-[16px] font-semibold text-ink">{feat.title}</h2>
                <p className="mt-0.5 text-[14px] text-muted">{feat.description}</p>
              </div>
            </div>
          );
        })}
      </div>

      <AcademicRecordLoginModal
        open={academicModalOpen}
        onClose={() => setAcademicModalOpen(false)}
      />
    </section>
  );
}
