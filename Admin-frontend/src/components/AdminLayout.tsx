import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { NavLink, useLocation } from "react-router-dom";
import { useAdmin } from "../context/AdminContext";
import { SafeImage } from "./SafeImage";
import {
  Bell,
  Calendar,
  ChevronDown,
  GraduationCap,
  LayoutGrid,
  LogOut,
  Mail,
  Menu,
  UserCheck,
  Users,
  Wallet,
  X,
} from "lucide-react";

const SIDEBAR_ITEMS = [
  { to: "/", label: "Dashboard", icon: LayoutGrid, end: true },
  { to: "/verification", label: "Student Verification", icon: UserCheck, end: false },
  { to: "/students", label: "All Students", icon: Users, end: false },
  { to: "/attendance", label: "Attendance", icon: Calendar, end: false },
  { to: "/finance", label: "Finance Report", icon: Wallet, end: false },
  { to: "/alumni", label: "Student Alumni", icon: GraduationCap, end: false },
];

export function AdminLayout({ children }: { children: ReactNode }) {
  const { user, logout, apiError, clearApiError } = useAdmin();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [sidebarHovered, setSidebarHovered] = useState(false);
  const [profileMenuOpen, setProfileMenuOpen] = useState(false);
  const isExpanded = mobileOpen || sidebarHovered;
  const { pathname } = useLocation();
  const itemRefs = useRef<(HTMLAnchorElement | null)[]>([]);
  const profileMenuRef = useRef<HTMLDivElement | null>(null);
  const [indicator, setIndicator] = useState<{ top: number; height: number } | null>(null);

  useEffect(() => {
    if (!profileMenuOpen) return;
    function onDocClick(e: MouseEvent) {
      if (profileMenuRef.current && !profileMenuRef.current.contains(e.target as Node)) {
        setProfileMenuOpen(false);
      }
    }
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") setProfileMenuOpen(false);
    }
    document.addEventListener("mousedown", onDocClick);
    window.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDocClick);
      window.removeEventListener("keydown", onKey);
    };
  }, [profileMenuOpen]);

  useEffect(() => {
    if (!mobileOpen) return;
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") setMobileOpen(false);
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [mobileOpen]);

  const activeIndex = SIDEBAR_ITEMS.findIndex(({ to, end }) =>
    end ? pathname === to : pathname.startsWith(to),
  );

  useLayoutEffect(() => {
    const el = activeIndex >= 0 ? itemRefs.current[activeIndex] : null;
    if (el) {
      setIndicator({ top: el.offsetTop, height: el.offsetHeight });
    } else {
      setIndicator(null);
    }
  }, [activeIndex, isExpanded]);

  return (
    <div className="min-h-screen flex bg-[#eaecef] text-slate-900">
      {mobileOpen && (
        <div
          onClick={() => setMobileOpen(false)}
          className="fixed inset-0 z-40 bg-slate-900/40 backdrop-blur-xs lg:hidden"
        />
      )}

      {/* Logo-Matched Rich Crimson Sidebar (Icons-only by default, expands on hover) */}
      <aside
        onMouseEnter={() => setSidebarHovered(true)}
        onMouseLeave={() => setSidebarHovered(false)}
        className={`fixed inset-y-0 left-0 z-50 flex shrink-0 flex-col justify-between overflow-x-hidden overflow-y-hidden bg-gradient-to-b from-[#991623] via-[#7f121d] to-[#5c0b14] text-white transition-all duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] lg:translate-x-0 ${
          mobileOpen ? "w-64 translate-x-0 shadow-2xl" : "-translate-x-full"
        } ${
          sidebarHovered ? "lg:w-64 lg:shadow-2xl" : "lg:w-[84px]"
        }`}
      >
        <div>
          {/* Brand Lockup */}
          <div
            className={`flex h-16 items-center border-b border-white/15 transition-all duration-200 ${
              isExpanded ? "justify-between gap-2.5 px-4" : "justify-center px-2"
            }`}
          >
            <div className={`flex items-center ${isExpanded ? "gap-3" : "justify-center"}`}>
              <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-white p-1 shadow-sm">
                <SafeImage
                  src="/images/logo.png"
                  alt="Prime IELTS College"
                  width={48}
                  height={48}
                  fetchPriority="high"
                  className="h-full w-full object-contain"
                />
              </div>
              <div
                className={`min-w-0 leading-tight whitespace-nowrap transition-all duration-200 ${
                  isExpanded
                    ? "w-auto opacity-100"
                    : "pointer-events-none w-0 overflow-hidden opacity-0"
                }`}
              >
                <p className="font-serif text-[15px] font-bold tracking-tight text-white">
                  Prime IELTS College
                </p>
                <p className="mt-0.5 text-[10px] font-semibold uppercase tracking-[0.14em] text-rose-200">
                  From Prep to Perfect
                </p>
              </div>
            </div>
            {mobileOpen && (
              <button
                type="button"
                aria-label="Close navigation"
                onClick={() => setMobileOpen(false)}
                className="rounded-xl p-1.5 text-white/75 hover:bg-white/10 lg:hidden"
              >
                <X className="h-5 w-5" />
              </button>
            )}
          </div>

          {/* Navigation */}
          <div className="pl-3.5 pt-3.5">
            <p
              className={`h-6 px-3 pb-2 text-[10px] font-bold uppercase tracking-[0.18em] text-rose-200/75 whitespace-nowrap transition-opacity duration-200 ${
                isExpanded ? "opacity-100" : "opacity-0"
              }`}
            >
              Management
            </p>
            <nav className="relative space-y-1.5">
              {indicator && (
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute left-0 right-0 rounded-l-full bg-[#eaecef] transition-all duration-300 ease-[cubic-bezier(0.22,1,0.36,1)]"
                  style={{ top: indicator.top, height: indicator.height }}
                >
                  <span
                    className="pointer-events-none absolute -top-5 right-0 h-5 w-5"
                    style={{
                      background:
                        "radial-gradient(circle at 0 0, transparent 20px, #eaecef 20.5px)",
                    }}
                  />
                  <span
                    className="pointer-events-none absolute -bottom-5 right-0 h-5 w-5"
                    style={{
                      background:
                        "radial-gradient(circle at 0 100%, transparent 20px, #eaecef 20.5px)",
                    }}
                  />
                  {isExpanded && (
                    <svg
                      viewBox="0 0 242 84"
                      preserveAspectRatio="none"
                      className="pointer-events-none absolute -top-5 left-0 z-10 h-[calc(100%+40px)] w-full overflow-visible"
                    >
                      <defs>
                        <linearGradient
                          id="admin-tab-shiner-grad"
                          x1="0%"
                          y1="0%"
                          x2="100%"
                          y2="100%"
                        >
                          <stop offset="0%" stopColor="#c41e2e" />
                          <stop offset="50%" stopColor="#fb7185" />
                          <stop offset="100%" stopColor="#991623" />
                        </linearGradient>
                      </defs>
                      <path
                        d="M 242 0 A 20 20 0 0 1 222 20 L 22 20 A 22 22 0 0 0 22 64 L 222 64 A 20 20 0 0 1 242 84"
                        fill="none"
                        stroke="url(#admin-tab-shiner-grad)"
                        strokeWidth="2"
                        strokeLinecap="round"
                        vectorEffect="non-scaling-stroke"
                        pathLength={100}
                        className="admin-tab-shiner-path"
                      />
                    </svg>
                  )}
                </div>
              )}

              {SIDEBAR_ITEMS.map(({ to, label, icon: Icon, end }, idx) => (
                <NavLink
                  key={to}
                  ref={(el) => {
                    itemRefs.current[idx] = el;
                  }}
                  to={to}
                  end={end}
                  onClick={() => setMobileOpen(false)}
                  title={!isExpanded ? label : undefined}
                  className={({ isActive }) =>
                    `relative z-10 flex items-center py-2.5 text-sm transition-colors duration-200 ${
                      isExpanded ? "gap-3 pl-4 pr-5" : "justify-center px-2 mr-3.5"
                    } ${
                      isActive
                        ? "sidebar-active-tab font-bold text-[#991623]"
                        : "mr-3.5 rounded-2xl font-semibold text-white/85 hover:bg-white/10 hover:text-white"
                    }`
                  }
                >
                  <Icon className="h-5 w-5 shrink-0" />
                  <span
                    className={`whitespace-nowrap transition-all duration-200 ${
                      isExpanded
                        ? "w-auto opacity-100"
                        : "pointer-events-none w-0 overflow-hidden opacity-0"
                    }`}
                  >
                    {label}
                  </span>
                </NavLink>
              ))}
            </nav>

            {/* Mobile-only AD Account / Profile Control below Student Alumni */}
            <div className="mt-4 mr-3.5 border-t border-white/15 pt-3.5 lg:hidden">
              <div className="rounded-2xl border border-white/15 bg-white/10 p-3 text-white">
                <div className="flex items-center gap-2.5">
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-white text-xs font-bold text-[#991623] shadow-xs">
                    AD
                  </span>
                  <div className="min-w-0 flex-1 leading-tight">
                    <p className="truncate text-xs font-bold text-white">
                      {user?.full_name || "Administrator"}
                    </p>
                    <p className="mt-0.5 truncate text-[11px] text-rose-100/85">
                      {user?.email || "Administrator"}
                    </p>
                  </div>
                </div>
                <div className="mt-2.5 flex items-center justify-between gap-2 border-t border-white/15 pt-2.5">
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-500/20 px-2.5 py-0.5 text-[10px] font-semibold text-emerald-100">
                    <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
                    Admin Staff
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      setMobileOpen(false);
                      void logout();
                    }}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-white/15 px-2.5 py-1.5 text-xs font-bold text-white transition-colors hover:bg-white/25"
                  >
                    <LogOut className="h-3.5 w-3.5 shrink-0" />
                    Logout
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Bottom Credit */}
        <div className="p-3">
          <div
            className={`rounded-xl border border-white/15 bg-white/10 text-[11px] leading-snug whitespace-nowrap transition-all duration-200 ${
              isExpanded
                ? "px-3 py-2 opacity-100"
                : "pointer-events-none max-h-0 overflow-hidden border-0 p-0 opacity-0"
            }`}
          >
            <p className="text-rose-100/80">
              Developed by <span className="font-semibold text-white">M. Faizan</span>
            </p>
            <a
              href="mailto:iamf4faizan@gmail.com"
              className="mt-0.5 inline-flex items-center gap-1 text-[10.5px] font-medium text-rose-200/90 hover:text-white hover:underline"
            >
              <Mail className="h-3 w-3 shrink-0" />
              iamf4faizan@gmail.com
            </a>
          </div>
        </div>
      </aside>

      {/* Main Content Shell */}
      <div className="flex min-w-0 flex-1 flex-col lg:pl-[84px]">
        <header className="sticky top-0 z-30 border-b border-slate-300/60 bg-[#f5f6f8]/90 backdrop-blur-md">
          <div className="admin-container flex h-[68px] items-center justify-between gap-2">
            <div className="flex min-w-0 items-center gap-3">
              <div className="flex min-w-0 items-center gap-2.5">
                <span className="h-6 w-1 shrink-0 rounded-full bg-[#c41e2e]" />
                <div className="min-w-0 leading-tight">
                  <p className="truncate font-serif text-base font-bold tracking-tight text-slate-900 sm:text-lg">
                    Prime IELTS College
                  </p>
                  <p className="truncate text-[9.5px] font-bold uppercase tracking-[0.14em] text-[#c41e2e] sm:text-[10px] sm:tracking-[0.16em]">
                    Academic Administration
                  </p>
                </div>
              </div>
            </div>

            <div className="flex shrink-0 items-center gap-2.5">
              <NavLink
                to="/verification"
                aria-label="Student Verification Notifications"
                title="Student Verification"
                className="flex h-10 w-10 items-center justify-center rounded-full border border-slate-300/80 bg-white text-slate-700 transition-colors hover:bg-[#eaecef] hover:text-slate-900"
              >
                <Bell className="h-5 w-5" />
              </NavLink>

              <button
                type="button"
                onClick={() => setMobileOpen(true)}
                aria-label="Open navigation menu"
                aria-expanded={mobileOpen}
                className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-slate-300/80 bg-white text-slate-700 hover:bg-slate-100 lg:hidden"
              >
                <Menu className="h-5 w-5" />
              </button>

              <div className="relative hidden lg:block" ref={profileMenuRef}>
                <button
                  type="button"
                  onClick={() => setProfileMenuOpen((prev) => !prev)}
                  aria-expanded={profileMenuOpen}
                  aria-haspopup="menu"
                  className="flex h-10 items-center gap-2.5 rounded-full border border-slate-300/80 bg-white py-1 pl-1.5 pr-3 shadow-2xs transition-colors hover:bg-[#eaecef]"
                >
                  <span className="flex h-8 w-8 items-center justify-center rounded-full bg-[#c41e2e] text-xs font-bold text-white">
                    AD
                  </span>
                  <div className="hidden text-left leading-tight sm:block">
                    <p className="text-sm font-bold text-slate-900">
                      {user?.full_name || "Administrator"}
                    </p>
                    <p className="flex items-center gap-1 text-xs font-semibold text-emerald-600">
                      <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
                      Active Session
                    </p>
                  </div>
                  <ChevronDown
                    className={`h-4 w-4 text-slate-500 transition-transform duration-200 ${
                      profileMenuOpen ? "rotate-180 text-[#c41e2e]" : ""
                    }`}
                  />
                </button>

              {profileMenuOpen && (
                <div
                  role="menu"
                  className="animate-admin-page-swap absolute right-0 mt-2 w-60 overflow-hidden rounded-2xl border border-slate-200 bg-white p-1.5 shadow-xl"
                >
                  <div className="border-b border-slate-100 px-3 py-2.5">
                    <p className="font-serif text-xs font-bold text-[#991623]">
                      Prime IELTS College
                    </p>
                    <p className="mt-0.5 truncate text-[11px] font-medium text-slate-500">
                      {user?.email || "Administrator"}
                    </p>
                  </div>
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setProfileMenuOpen(false);
                      void logout();
                    }}
                    className="mt-1 flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-left text-xs font-bold text-[#c41e2e] transition-colors hover:bg-rose-50"
                  >
                    <LogOut className="h-3.5 w-3.5 shrink-0" />
                    Logout
                  </button>
                </div>
              )}
            </div>
            </div>
          </div>
        </header>

        <main className="admin-container flex-1 py-3 sm:py-4 overflow-x-clip">
          {apiError && (
            <div
              role="alert"
              className="mb-4 flex items-center justify-between gap-3 rounded-2xl border border-[#c41e2e]/25 bg-rose-50 px-4 py-3 text-xs font-semibold text-[#991623]"
            >
              <span>{apiError}</span>
              <button
                type="button"
                onClick={clearApiError}
                className="rounded-lg px-2 py-1 text-[11px] font-bold hover:bg-rose-100"
              >
                Dismiss
              </button>
            </div>
          )}
          <div key={pathname} className="animate-admin-page-swap">
            {children}
          </div>
        </main>
      </div>
    </div>
  );
}
