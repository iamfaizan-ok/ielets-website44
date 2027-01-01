"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowRight, BookOpen, Headphones, Lock, Mic, PenLine } from "lucide-react";
import { saveReturnUrl, useAuth } from "@/context/AuthContext";
import { SKILL_MODULES } from "@/data/landing";

const MODULE_ICONS: Record<string, typeof Headphones> = {
  listening: Headphones,
  reading: BookOpen,
  writing: PenLine,
  speaking: Mic,
};

const MODULE_CTA_CLASS =
  "mt-3 inline-flex w-fit items-center gap-1.5 rounded-full border border-forest-dark bg-surface px-4 py-2 text-sm font-bold text-forest-dark transition-colors hover:bg-forest/5";

export function ModulesSection() {
  const { user } = useAuth();
  const router = useRouter();

  function handleLockedClick(target: string) {
    const dest = target.startsWith("/") ? target : "/dashboard";
    saveReturnUrl(dest);
    router.push(`/signup?next=${encodeURIComponent(dest)}`);
  }

  return (
    <section id="modules" className="site-container py-4 md:py-5">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <h2 className="font-serif text-3xl font-semibold tracking-tight text-ink sm:text-4xl">
            Every skill. A stronger you.
          </h2>
          <p className="mt-2 text-sm text-muted sm:text-base">
            Choose a skill and start practicing with guided, interactive
            exercises.
          </p>
        </div>
        <Link
          href="#practice"
          className="inline-flex items-center gap-1.5 text-sm font-semibold text-forest hover:text-amber transition-colors"
        >
          Explore all modules
          <ArrowRight className="h-4 w-4" />
        </Link>
      </div>

      <div className="mt-3 grid gap-2.5 sm:gap-3 lg:gap-3.5 sm:grid-cols-2 lg:grid-cols-4">
        {SKILL_MODULES.map((mod) => {
          const Icon = MODULE_ICONS[mod.id] ?? BookOpen;
          return (
            <article
              key={mod.id}
              className="group flex flex-col justify-between rounded-2xl border border-border bg-surface p-3.5 sm:p-4 transition-all hover:-translate-y-0.5 hover:border-forest hover:shadow-sm"
            >
              <div>
                <div
                  className={`inline-flex h-9 w-9 items-center justify-center rounded-xl ${mod.badgeBg} ${mod.badgeText}`}
                >
                  <Icon className="h-4.5 w-4.5" />
                </div>
                <h3 className="mt-2.5 font-serif text-lg font-semibold text-ink sm:text-xl">
                  {mod.title}
                </h3>
                <p className="mt-1 text-sm leading-relaxed text-muted">
                  {mod.description}
                </p>
              </div>

              {user ? (
                <Link href={mod.href} className={MODULE_CTA_CLASS}>
                  Start practicing
                  <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />
                </Link>
              ) : (
                <button
                  type="button"
                  onClick={() => handleLockedClick(mod.href)}
                  className={MODULE_CTA_CLASS}
                >
                  <Lock className="h-3.5 w-3.5 text-forest-dark" />
                  Start practicing
                  <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />
                </button>
              )}
            </article>
          );
        })}
      </div>
    </section>
  );
}
