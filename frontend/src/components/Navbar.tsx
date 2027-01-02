"use client";

import { useState, useRef, useEffect } from "react";
import { SafeImage } from "./SafeImage";
import { TopUtilityBar } from "./TopUtilityBar";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  ArrowRight,
  BookOpen,
  ChevronDown,
  ClipboardCheck,
  Clock,
  GraduationCap,
  Headphones,
  LogOut,
  Menu,
  Mic,
  Pause,
  PenLine,
  Play,
  RotateCcw,
  User,
  X,
} from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import { MORE_LINKS, NAV_LINKS, PRACTICE_ITEMS } from "@/data/landing";

const PRACTICE_ICONS: Record<string, typeof BookOpen> = {
  reading: BookOpen,
  listening: Headphones,
  writing: PenLine,
  speaking: Mic,
  "full-test": ClipboardCheck,
};

const NAV_BTN_CLASS =
  "inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded-full px-2 py-1.5 text-[14px] lg:text-[14.5px] font-bold leading-none text-ink transition-colors hover:text-forest";

const NAV_ACTIVE_CLASS = "nav-active-pill";

export function BrandLogo({
  light = false,
  size = "default",
  href = "/",
}: {
  light?: boolean;
  size?: "default" | "lg";
  href?: string;
}) {
  const isLg = size === "lg";
  return (
    <Link href={href} className="inline-flex min-w-0 items-center gap-2.5 group shrink-0 max-w-full">
      <SafeImage
        src="/images/logo.png"
        alt="PRIME IELTS COLLEGE shield emblem"
        width={isLg ? 68 : 56}
        height={isLg ? 68 : 56}
        priority
        className={`${
          isLg ? "h-16 w-16" : "h-12 w-12 lg:h-14 lg:w-14"
        } shrink-0 rounded-xl object-contain transition-transform group-hover:scale-[1.03] ${
          light ? "bg-white p-0.5" : ""
        }`}
      />
      <span className="flex min-w-0 flex-col leading-none">
        <span
          className={`font-serif truncate ${
            isLg ? "text-xl sm:text-2xl" : "text-[18px] lg:text-[21px]"
          } font-extrabold tracking-tight leading-tight ${light ? "text-white" : "text-ink"}`}
        >
          PRIME IELTS COLLEGE
        </span>
        <span
          className={`mt-0.5 truncate ${
            isLg ? "text-[11px]" : "text-[10.5px] sm:text-[11px]"
          } font-bold uppercase tracking-widest ${
            light ? "text-slate-300" : "text-crimson"
          }`}
        >
          FROM PREP TO PERFECT
        </span>
      </span>
    </Link>
  );
}

const WRITING_EXAM_SECONDS = 60 * 60;

export function Navbar() {
  const pathname = usePathname();
  const router = useRouter();
  const { user, logout, openAuthModal } = useAuth();
  const isDashboard = pathname?.startsWith("/dashboard");
  const isTestTaking = Boolean(
    pathname?.startsWith("/practice/writing/") ||
      pathname?.startsWith("/practice/reading/") ||
      pathname?.startsWith("/reading/")
  );
  const showExamTimer = isTestTaking;
  const [open, setOpen] = useState(false);
  const [academicOpen, setAcademicOpen] = useState(false);
  const [secondsLeft, setSecondsLeft] = useState(WRITING_EXAM_SECONDS);
  const [timerRunning, setTimerRunning] = useState(isTestTaking);

  useEffect(() => {
    if (!showExamTimer || !timerRunning) return;
    const id = setInterval(() => {
      setSecondsLeft((prev) => (prev > 0 ? prev - 1 : 0));
    }, 1000);
    return () => clearInterval(id);
  }, [showExamTimer, timerRunning]);

  const timerMins = String(Math.floor(secondsLeft / 60)).padStart(2, "0");
  const timerSecs = String(secondsLeft % 60).padStart(2, "0");

  async function handleLogout() {
    await logout();
    setOpen(false);
    router.replace("/");
  }
  const [practiceOpen, setPracticeOpen] = useState(false);
  const [moreOpen, setMoreOpen] = useState(false);
  const [accountOpen, setAccountOpen] = useState(false);
  const [activeNav, setActiveNav] = useState<{ path: string; label: string } | null>(null);
  const [mobilePracticeOpen, setMobilePracticeOpen] = useState(false);
  const [mobileMoreOpen, setMobileMoreOpen] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);
  const moreRef = useRef<HTMLDivElement>(null);
  const accountRef = useRef<HTMLDivElement>(null);
  const mobileMenuRef = useRef<HTMLDivElement>(null);
  const mobileToggleRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    function handlePopState() {
      setActiveNav(null);
      setPracticeOpen(false);
      setMoreOpen(false);
      setAccountOpen(false);
    }
    window.addEventListener("popstate", handlePopState);
    return () => window.removeEventListener("popstate", handlePopState);
  }, []);

  const isPracticeActive =
    practiceOpen ||
    Boolean(
      pathname?.startsWith("/practice") ||
        pathname?.startsWith("/reading") ||
        pathname?.startsWith("/writing")
    );

  useEffect(() => {
    function handleClickOutside(e: MouseEvent) {
      const target = e.target as Node;
      if (dropdownRef.current && !dropdownRef.current.contains(target)) {
        setPracticeOpen(false);
      }
      if (moreRef.current && !moreRef.current.contains(target)) {
        setMoreOpen(false);
      }
      if (accountRef.current && !accountRef.current.contains(target)) {
        setAccountOpen(false);
      }
    }
    function handleKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") {
        setPracticeOpen(false);
        setMoreOpen(false);
        setAccountOpen(false);
        setOpen(false);
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, []);

  useEffect(() => {
    if (!open) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    function handleOutsideTouch(e: PointerEvent) {
      const target = e.target as Node;
      if (
        mobileMenuRef.current?.contains(target) ||
        mobileToggleRef.current?.contains(target)
      ) {
        return;
      }
      setOpen(false);
    }

    document.addEventListener("pointerdown", handleOutsideTouch, true);
    return () => {
      document.body.style.overflow = prevOverflow;
      document.removeEventListener("pointerdown", handleOutsideTouch, true);
    };
  }, [open]);

  const accountName =
    [user?.first_name, user?.last_name].filter(Boolean).join(" ") ||
    user?.username ||
    "Student";
  const accountInitials = accountName
    .split(/\s+/)
    .map((p) => p[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();
  const startedDate = user?.date_joined
    ? new Date(user.date_joined).toLocaleDateString("en-US", {
        month: "short",
        day: "numeric",
        year: "numeric",
      })
    : "Active member";

  return (
    <header className="sticky top-0 z-40 overflow-x-clip bg-surface/95 backdrop-blur-sm border-b border-border/80">
      <TopUtilityBar />
      <div className="mx-auto flex h-[68px] w-full max-w-[1440px] items-center justify-between gap-4 px-4 sm:px-6 lg:h-[74px] lg:px-8">
        <BrandLogo href={user ? "/dashboard" : "/"} />

        <nav className="hidden shrink-0 items-center gap-3.5 xl:flex 2xl:gap-5">
          <div
            ref={dropdownRef}
            className="relative"
            onMouseEnter={() => setPracticeOpen(true)}
            onMouseLeave={() => setPracticeOpen(false)}
          >
            <button
              type="button"
              onClick={() => setPracticeOpen((prev) => !prev)}
              aria-expanded={practiceOpen}
              className={`${NAV_BTN_CLASS} ${isPracticeActive ? NAV_ACTIVE_CLASS : ""}`}
            >
              Practice
              <ChevronDown
                className={`h-4 w-4 transition-transform ${
                  practiceOpen ? "rotate-180" : ""
                }`}
              />
            </button>

            {practiceOpen && (
              <div className="absolute left-0 top-full pt-2.5">
                <div className="w-56 rounded-xl border border-border bg-surface p-1.5 shadow-md">
                  {PRACTICE_ITEMS.map((sub) => {
                    const Icon = PRACTICE_ICONS[sub.id] ?? BookOpen;
                    return (
                      <Link
                        key={sub.label}
                        href={sub.href}
                        onClick={() => setPracticeOpen(false)}
                        className="flex items-center gap-2.5 rounded-lg px-2.5 py-2 text-sm font-semibold text-ink transition-colors hover:bg-cream hover:text-forest"
                      >
                        <span
                          className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-lg ${sub.badgeBg} ${sub.badgeText}`}
                        >
                          <Icon className="h-3.5 w-3.5" />
                        </span>
                        {sub.label}
                      </Link>
                    );
                  })}
                </div>
              </div>
            )}
          </div>

          {NAV_LINKS.map((item) => {
            const isProgressItem = item.label === "My Progress";
            const href = user && isProgressItem ? "/performance" : item.href;
            const isActive =
              (isProgressItem && pathname?.startsWith("/performance")) ||
              (activeNav?.path === (pathname ?? "/") &&
                activeNav.label === item.label);
            return (
              <Link
                key={item.label}
                href={href}
                onClick={() =>
                  setActiveNav({ path: pathname ?? "/", label: item.label })
                }
                className={`${NAV_BTN_CLASS} ${isActive ? NAV_ACTIVE_CLASS : ""}`}
              >
                {item.label}
              </Link>
            );
          })}

          <div
            ref={moreRef}
            className="relative"
            onMouseEnter={() => setMoreOpen(true)}
            onMouseLeave={() => setMoreOpen(false)}
            onFocus={() => setMoreOpen(true)}
            onBlur={(e) => {
              if (!moreRef.current?.contains(e.relatedTarget as Node | null)) {
                setMoreOpen(false);
              }
            }}
          >
            <button
              type="button"
              onClick={() => setMoreOpen((prev) => !prev)}
              aria-expanded={moreOpen}
              className={`${NAV_BTN_CLASS} ${moreOpen ? NAV_ACTIVE_CLASS : ""}`}
            >
              More
              <ChevronDown
                className={`h-4 w-4 transition-transform ${
                  moreOpen ? "rotate-180" : ""
                }`}
              />
            </button>

            {moreOpen && (
              <div className="absolute right-0 top-full pt-2">
                <div className="w-44 rounded-xl border border-border bg-surface p-1.5 shadow-md">
                  {MORE_LINKS.map((sub) => (
                    <Link
                      key={sub.label}
                      href={sub.href}
                      onClick={() => {
                        setActiveNav({ path: pathname ?? "/", label: sub.label });
                        setMoreOpen(false);
                      }}
                      className="flex items-center rounded-lg px-3 py-2 text-sm font-semibold text-ink transition-colors hover:bg-cream hover:text-forest"
                    >
                      {sub.label}
                    </Link>
                  ))}
                </div>
              </div>
            )}
          </div>
        </nav>

        <div className="hidden shrink-0 items-center gap-2 xl:flex">
          {isDashboard || user ? (
            <div ref={accountRef} className="relative">
              <button
                type="button"
                onClick={() => setAccountOpen((prev) => !prev)}
                aria-expanded={accountOpen}
                aria-label="Open account menu"
                className="inline-flex items-center gap-2 rounded-full border border-border bg-surface p-1 pr-2.5 text-sm font-semibold text-ink transition-colors hover:border-forest/40 hover:bg-cream-dark"
              >
                <span className="flex h-8 w-8 items-center justify-center rounded-full bg-forest text-xs font-bold text-white">
                  {accountInitials || <User className="h-4 w-4" />}
                </span>
                <ChevronDown
                  className={`h-3.5 w-3.5 text-muted transition-transform ${
                    accountOpen ? "rotate-180" : ""
                  }`}
                />
              </button>

              {accountOpen && (
                <div className="absolute right-0 top-full mt-2 w-64 rounded-2xl border border-border bg-surface p-4 shadow-lg">
                  <div className="flex items-center gap-3 border-b border-border pb-3">
                    <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-forest text-xs font-bold text-white">
                      {accountInitials || <User className="h-4 w-4" />}
                    </span>
                    <div className="min-w-0">
                      <p className="truncate text-sm font-bold text-ink">
                        {accountName}
                      </p>
                      {user?.student_code && (
                        <p className="mt-1 inline-flex items-center gap-1.5 rounded-lg border border-forest/20 bg-cream-dark px-2.5 py-1 text-xs font-semibold text-ink">
                          <span className="font-medium text-muted">Your ID:</span>
                          <span className="font-mono text-sm font-extrabold tracking-wider text-forest">
                            #{user.student_code}
                          </span>
                        </p>
                      )}
                    </div>
                  </div>

                  <div className="mt-3 space-y-1.5 text-xs">
                    <div className="flex items-center justify-between text-muted">
                      <span>Started</span>
                      <span className="font-semibold text-ink">
                        {startedDate}
                      </span>
                    </div>
                    {user && (
                      <div className="flex items-center justify-between text-muted">
                        <span>AI Credits</span>
                        <span className="font-semibold text-forest">
                          {user.plan_tier === "PRO"
                            ? "PRO Unlimited"
                            : `${user.ai_credits} remaining`}
                        </span>
                      </div>
                    )}
                  </div>

                  <div
                    className="mt-3"
                    onMouseEnter={() => setAcademicOpen(true)}
                    onMouseLeave={() => setAcademicOpen(false)}
                  >
                    <button
                      type="button"
                      onClick={() => setAcademicOpen((prev) => !prev)}
                      aria-expanded={academicOpen}
                      className="inline-flex w-full items-center justify-between rounded-xl border border-border bg-cream/70 px-3.5 py-2 text-xs font-semibold text-ink transition-colors hover:border-forest/40 hover:bg-cream-dark"
                    >
                      <span className="inline-flex items-center gap-2">
                        <GraduationCap className="h-4 w-4 text-forest" />
                        Student Academic
                      </span>
                      <ChevronDown
                        className={`h-3.5 w-3.5 text-muted transition-transform ${
                          academicOpen ? "rotate-180" : ""
                        }`}
                      />
                    </button>

                    {academicOpen && (
                      <div className="mt-1.5 space-y-1 rounded-xl border border-border bg-cream/60 p-1.5">
                        {[
                          { label: "Student Mocktest-progress", href: "/student-academic?tab=mock-test" },
                          { label: "Student Finance", href: "/student-academic?tab=finance" },
                          { label: "Student Attendance", href: "/student-academic?tab=attendance" },
                        ].map((item) => (
                          <Link
                            key={item.label}
                            href={item.href}
                            onClick={() => {
                              setAcademicOpen(false);
                              setAccountOpen(false);
                            }}
                            className="group flex items-center justify-between gap-2 rounded-lg px-3 py-2 text-xs font-medium text-ink transition-colors hover:bg-surface hover:text-forest"
                          >
                            <span className="inline-flex items-center gap-2">
                              <span className="h-1.5 w-1.5 rounded-full bg-forest/70 group-hover:bg-forest" />
                              {item.label}
                            </span>
                            <ArrowRight className="h-3.5 w-3.5 text-muted transition-transform group-hover:translate-x-0.5 group-hover:text-forest" />
                          </Link>
                        ))}
                      </div>
                    )}
                  </div>

                  <button
                    type="button"
                    onClick={() => {
                      setAccountOpen(false);
                      handleLogout();
                    }}
                    className="mt-2.5 inline-flex w-full items-center justify-center gap-2 rounded-xl border border-border bg-cream px-4 py-2 text-sm font-semibold text-ink transition-colors hover:border-forest/40 hover:bg-forest/10 hover:text-forest-dark"
                  >
                    <LogOut className="h-4 w-4" />
                    Log out
                  </button>
                </div>
              )}
            </div>
          ) : (
            <button
              type="button"
              onClick={() => openAuthModal("login")}
              className="inline-flex h-10 shrink-0 items-center justify-center whitespace-nowrap rounded-full border border-crimson/25 bg-surface px-5 text-[14px] font-bold leading-none text-ink shadow-2xs transition-colors hover:border-crimson/50 hover:bg-cream-dark"
            >
              Login Free
            </button>
          )}
        </div>

        <button
          ref={mobileToggleRef}
          type="button"
          onClick={() => setOpen((prev) => !prev)}
          aria-expanded={open}
          aria-label="Toggle navigation menu"
          className="inline-flex shrink-0 items-center justify-center rounded-lg p-2 text-ink hover:bg-cream-dark xl:hidden"
        >
          {open ? (
            <X className="h-[22px] w-[22px]" />
          ) : (
            <Menu className="h-[22px] w-[22px]" />
          )}
        </button>
      </div>

      {showExamTimer && (
        <div className="border-t border-border/60 bg-cream/55">
          <div className="mx-auto flex w-full max-w-[1760px] items-center justify-end px-4 py-1 sm:px-6 lg:px-8">
            <div className="inline-flex items-center gap-1.5 rounded-full border border-border bg-surface px-2.5 py-1 shadow-2xs">
              <Clock className="h-3.5 w-3.5 text-forest shrink-0" />
              <span className="font-serif text-xs font-bold tabular-nums text-ink">
                {timerMins}:{timerSecs}
              </span>
              <span className="h-3.5 w-px bg-border" />
              <button
                type="button"
                onClick={() => setTimerRunning((prev) => !prev)}
                aria-label={timerRunning ? "Pause timer" : "Resume timer"}
                title={timerRunning ? "Pause" : "Continue"}
                className="flex h-6 w-6 items-center justify-center rounded-full bg-amber text-white transition-colors hover:bg-amber-hover"
              >
                {timerRunning ? (
                  <Pause className="h-3 w-3" />
                ) : (
                  <Play className="h-3 w-3 fill-white" />
                )}
              </button>
              <button
                type="button"
                onClick={() => {
                  setTimerRunning(false);
                  setSecondsLeft(WRITING_EXAM_SECONDS);
                }}
                aria-label="Reset exam timer"
                title="Reset"
                className="flex h-6 w-6 items-center justify-center rounded-full bg-forest text-white transition-colors hover:bg-forest-dark"
              >
                <RotateCcw className="h-3 w-3" />
              </button>
            </div>
          </div>
        </div>
      )}

      {open && (
        <>
          <div
            aria-hidden="true"
            onPointerDown={() => setOpen(false)}
            onClick={() => setOpen(false)}
            className="fixed inset-0 z-40 bg-ink/25 backdrop-blur-[1px] xl:hidden"
          />
          <div
            ref={mobileMenuRef}
            role="dialog"
            aria-modal="true"
            aria-label="Mobile navigation"
            onClick={(e) => e.stopPropagation()}
            className="fixed right-4 top-[72px] z-50 max-h-[calc(100dvh-5.5rem)] w-72 max-w-[calc(100vw-2rem)] overflow-y-auto rounded-2xl border border-border bg-surface p-2.5 shadow-xl xl:hidden"
          >
            <nav className="flex flex-col gap-0.5">
              <button
                type="button"
                aria-expanded={mobilePracticeOpen}
                onClick={() => setMobilePracticeOpen((prev) => !prev)}
                className="flex min-h-[40px] items-center justify-between rounded-xl px-3 py-2 text-[14.5px] font-bold text-ink transition-colors hover:bg-cream"
              >
                Practice
                <ChevronDown
                  className={`h-4 w-4 transition-transform ${
                    mobilePracticeOpen ? "rotate-180" : ""
                  }`}
                />
              </button>
              {mobilePracticeOpen && (
                <div className="ml-2.5 flex flex-col gap-0.5 border-l-2 border-border pl-2.5 pb-1.5">
                  {PRACTICE_ITEMS.map((sub) => {
                    const Icon = PRACTICE_ICONS[sub.id] ?? BookOpen;
                    return (
                      <Link
                        key={sub.label}
                        href={sub.href}
                        onClick={() => {
                          setMobilePracticeOpen(false);
                          setOpen(false);
                        }}
                        className="flex min-h-[36px] items-center gap-2 rounded-lg px-2 py-1 text-sm font-semibold text-muted transition-colors hover:bg-cream hover:text-ink"
                      >
                        <span
                          className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-md ${sub.badgeBg} ${sub.badgeText}`}
                        >
                          <Icon className="h-3.5 w-3.5" />
                        </span>
                        {sub.label}
                      </Link>
                    );
                  })}
                </div>
              )}

              {NAV_LINKS.map((item) => {
                const href =
                  user && item.label === "My Progress" ? "/performance" : item.href;
                return (
                  <Link
                    key={item.label}
                    href={href}
                    onClick={() => setOpen(false)}
                    className="flex min-h-[40px] items-center rounded-xl px-3 py-2 text-[14.5px] font-bold text-ink transition-colors hover:bg-cream"
                  >
                    {item.label}
                  </Link>
                );
              })}

              <button
                type="button"
                aria-expanded={mobileMoreOpen}
                onClick={() => setMobileMoreOpen((prev) => !prev)}
                className="flex min-h-[40px] items-center justify-between rounded-xl px-3 py-2 text-[14.5px] font-bold text-ink transition-colors hover:bg-cream"
              >
                More
                <ChevronDown
                  className={`h-4 w-4 transition-transform ${
                    mobileMoreOpen ? "rotate-180" : ""
                  }`}
                />
              </button>
              {mobileMoreOpen && (
                <div className="ml-2.5 flex flex-col gap-0.5 border-l-2 border-border pl-2.5 pb-1.5">
                  {MORE_LINKS.map((sub) => (
                    <Link
                      key={sub.label}
                      href={sub.href}
                      onClick={() => {
                        setMobileMoreOpen(false);
                        setOpen(false);
                      }}
                      className="flex min-h-[36px] items-center rounded-lg px-2 py-1 text-sm font-semibold text-muted transition-colors hover:bg-cream hover:text-ink"
                    >
                      {sub.label}
                    </Link>
                  ))}
                </div>
              )}

              <div className="mt-1.5 flex flex-col gap-2 border-t border-border pt-2.5">
                {showExamTimer ? (
                  <div className="inline-flex items-center justify-between gap-2 rounded-full border border-border bg-surface px-3 py-1.5">
                    <span className="inline-flex items-center gap-1.5 font-serif text-xs font-bold tabular-nums text-ink">
                      <Clock className="h-3.5 w-3.5 text-forest" />
                      {timerMins}:{timerSecs}
                    </span>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => setTimerRunning((prev) => !prev)}
                        aria-label={timerRunning ? "Pause timer" : "Resume timer"}
                        title={timerRunning ? "Pause" : "Continue"}
                        className="flex h-6 w-6 items-center justify-center rounded-full bg-amber text-white"
                      >
                        {timerRunning ? (
                          <Pause className="h-3 w-3" />
                        ) : (
                          <Play className="h-3 w-3 fill-white" />
                        )}
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setTimerRunning(false);
                          setSecondsLeft(WRITING_EXAM_SECONDS);
                        }}
                        aria-label="Reset exam timer"
                        title="Reset"
                        className="flex h-6 w-6 items-center justify-center rounded-full bg-forest text-white transition-colors hover:bg-forest-dark"
                      >
                        <RotateCcw className="h-3 w-3" />
                      </button>
                    </div>
                  </div>
                ) : isDashboard || user ? (
                  <button
                    type="button"
                    onClick={handleLogout}
                    className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-full border border-border bg-surface px-5 py-2.5 text-[15px] font-bold text-ink transition-colors hover:border-rose-300 hover:bg-rose-50 hover:text-rose-700"
                  >
                    <LogOut className="h-4 w-4" />
                    Log out
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => {
                      setOpen(false);
                      openAuthModal("login");
                    }}
                    className="inline-flex min-h-[44px] items-center justify-center rounded-full border border-border bg-surface px-5 py-2.5 text-[15px] font-bold text-ink transition-colors hover:bg-cream-dark"
                  >
                    Login Free
                  </button>
                )}
              </div>
            </nav>
          </div>
        </>
      )}
    </header>
  );
}
