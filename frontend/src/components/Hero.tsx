"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowRight, Award, BookOpen, Clock } from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import { HERO_FEATURES } from "@/data/landing";

const FEATURE_ICONS = [Award, BookOpen, Clock];
const HERO_VIDEO_URL =
  (process.env.NEXT_PUBLIC_HERO_VIDEO_URL || "").trim() ||
  "/hero-animation.mp4";
const HERO_POSTER_URL =
  (process.env.NEXT_PUBLIC_HERO_POSTER_URL || "").trim() ||
  "/student-collage-hero.jpg";

function HeroMedia() {
  const [hydrated, setHydrated] = useState(false);
  const [preferStatic, setPreferStatic] = useState(false);

  useEffect(() => {
    setHydrated(true);
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    const nav = navigator as Navigator & { connection?: { saveData?: boolean } };
    const update = () => {
      setPreferStatic(mq.matches || Boolean(nav.connection?.saveData));
    };
    update();
    mq.addEventListener?.("change", update);
    return () => mq.removeEventListener?.("change", update);
  }, []);

  return (
    <div className="relative mx-auto w-full max-w-[280px] sm:max-w-[330px] lg:max-w-[360px] aspect-square overflow-hidden">
      {preferStatic ? (
        <img
          src={HERO_POSTER_URL}
          alt="Prime IELTS College animated study preview"
          className="h-full w-full object-contain mix-blend-multiply"
        />
      ) : (
        <video
          className="h-full w-full object-contain mix-blend-multiply"
          src={HERO_VIDEO_URL}
          poster={HERO_POSTER_URL}
          autoPlay
          loop
          muted
          playsInline
          preload={hydrated ? "auto" : "metadata"}
          aria-label="Prime IELTS College animated showcase"
        />
      )}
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

          <div className="mt-6 flex flex-wrap items-center gap-3">
            {user ? (
              <>
                <button
                  type="button"
                  onClick={scrollToModules}
                  className="inline-flex h-[44px] items-center justify-center gap-2 rounded-full border border-forest/80 bg-forest/90 px-6 text-[15px] font-semibold text-white shadow-xs transition-colors hover:bg-forest"
                >
                  Start Daily Practice
                  <ArrowRight className="h-[18px] w-[18px]" />
                </button>
                <Link
                  href="/performance"
                  className="inline-flex h-[44px] items-center justify-center rounded-full border border-border bg-surface px-6 text-[15px] font-semibold text-ink transition-colors hover:border-forest/40 hover:bg-cream-dark"
                >
                  My Progress
                </Link>
              </>
            ) : (
              <>
                <button
                  type="button"
                  onClick={() => openAuthModal("signup")}
                  className="inline-flex h-[44px] items-center justify-center gap-2 rounded-full border border-forest/80 bg-forest/90 px-6 text-[15px] font-semibold text-white shadow-xs transition-colors hover:bg-forest"
                >
                  Free Login
                  <ArrowRight className="h-[18px] w-[18px]" />
                </button>
                <Link
                  href="#modules"
                  className="inline-flex h-[44px] items-center justify-center rounded-full border border-border bg-surface px-6 text-[15px] font-semibold text-ink transition-colors hover:border-forest/40 hover:bg-cream-dark"
                >
                  Explore our modules
                </Link>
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
          <HeroMedia />
        </div>
      </div>

      {/* 3-column value proposition strip */}
      <div className="mt-8 grid gap-4 border-t border-border pt-6 sm:grid-cols-3 sm:gap-6">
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
    </section>
  );
}
