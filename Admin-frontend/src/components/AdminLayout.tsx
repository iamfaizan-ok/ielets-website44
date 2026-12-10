import { useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { NavLink, useLocation } from "react-router-dom";
import { useAdmin } from "../context/AdminContext";
import {
  Bell,
  Calendar,
  ChevronDown,
  LayoutGrid,
  LogOut,
  Mail,
  Menu,
  ShieldCheck,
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
];

export function AdminLayout({ children }: { children: ReactNode }) {
  const { user, logout, apiError, clearApiError } = useAdmin();
  const [mobileOpen, setMobileOpen] = useState(false);
  const { pathname } = useLocation();
  const itemRefs = useRef<(HTMLAnchorElement | null)[]>([]);
  const [indicator, setIndicator] = useState<{ top: number; height: number } | null>(null);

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
  }, [activeIndex]);

  return (
    <div className="min-h-screen flex bg-[#eaecef] text-slate-900">
      {mobileOpen && (
        <div
          onClick={() => setMobileOpen(false)}
          className="fixed inset-0 z-40 bg-slate-900/40 backdrop-blur-xs lg:hidden"
        />
      )}

      {/* Logo-Matched Rich Crimson Sidebar */}
      <aside
        className={`fixed inset-y-0 left-0 z-50 flex w-64 shrink-0 flex-col justify-between bg-gradient-to-b from-[#991623] via-[#7f121d] to-[#5c0b14] text-white transition-transform duration-200 lg:static lg:translate-x-0 ${
          mobileOpen ? "translate-x-0" : "-translate-x-full"
        }`}
      >
        <div>
          {/* Brand Lockup */}
          <div className="flex items-center justify-between gap-2.5 border-b border-white/15 px-4 py-4">
            <div className="flex items-center gap-3">
              <div className="flex h-13 w-13 shrink-0 items-center justify-center rounded-2xl bg-white p-1 shadow-sm">
                <img
                  src="/logo.png?v=2"
                  alt="Prime IELTS College"
                  className="h-full w-full object-contain"
                />
              </div>
              <div className="min-w-0 leading-tight">
                <p className="font-serif text-[15px] font-bold tracking-tight text-white">
                  Prime IELTS College
                </p>
                <p className="mt-0.5 text-[10px] font-semibold uppercase tracking-[0.14em] text-rose-200">
                  From Prep to Perfect
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setMobileOpen(false)}
              className="rounded-xl p-1.5 text-white/75 hover:bg-white/10 lg:hidden"
            >
              <X className="h-5 w-5" />
            </button>
          </div>

          {/* Navigation */}
          <div className="pl-3.5 pt-5">
            <p className="px-3 pb-2.5 text-[10px] font-bold uppercase tracking-[0.18em] text-rose-200/75">
              Management
            </p>
            <nav className="relative space-y-2">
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
                  className={({ isActive }) =>
                    `relative z-10 flex items-center gap-3 py-3 pl-4 pr-5 text-sm transition-colors duration-200 ${
                      isActive
                        ? "sidebar-active-tab font-bold text-[#991623]"
                        : "mr-3.5 rounded-2xl font-semibold text-white/85 hover:bg-white/10 hover:text-white"
                    }`
                  }
                >
                  <Icon className="h-4 w-4 shrink-0" />
                  {label}
                </NavLink>
              ))}
            </nav>
          </div>
        </div>

        {/* Bottom Card */}
        <div className="p-3.5 space-y-2.5">
          <div className="rounded-2xl border border-white/15 bg-white/10 p-3.5 text-xs">
            <p className="text-rose-100/85">
              Developed by <span className="font-bold text-white">M. Faizan</span>
            </p>
            <a
              href="mailto:iamf4faizan@gmail.com"
              className="mt-1 inline-flex items-center gap-1.5 font-medium text-rose-200 hover:text-white hover:underline"
            >
              <Mail className="h-3.5 w-3.5 shrink-0" />
              iamf4faizan@gmail.com
            </a>
          </div>
          <button
            type="button"
            onClick={() => {
              void logout();
            }}
            className="flex w-full items-center justify-center gap-2 rounded-2xl border border-white/20 bg-white/10 px-3.5 py-2.5 text-xs font-semibold text-white transition-colors hover:bg-white hover:text-[#991623]"
          >
            <LogOut className="h-4 w-4" />
            Logout
          </button>
        </div>
      </aside>

      {/* Main Content Shell */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex h-16 items-center justify-between border-b border-slate-300/60 bg-[#f5f6f8]/90 px-4 backdrop-blur-md sm:px-7">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              aria-label="Open sidebar"
              className="rounded-xl border border-slate-200 p-2 text-slate-600 hover:bg-slate-100 lg:hidden"
            >
              <Menu className="h-4 w-4" />
            </button>
            <div className="flex items-center gap-2.5">
              <span className="hidden rounded-full bg-rose-50 px-3 py-1 text-[11px] font-bold text-[#c41e2e] ring-1 ring-[#c41e2e]/15 sm:inline-flex items-center gap-1.5">
                <ShieldCheck className="h-3.5 w-3.5" />
                IELTS Management Portal
              </span>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <button
              type="button"
              aria-label="Notifications"
              className="flex h-9 w-9 items-center justify-center rounded-full border border-slate-300/70 bg-[#f5f6f8] text-slate-600 transition-colors hover:bg-[#eaecef] hover:text-slate-900"
            >
              <Bell className="h-4 w-4" />
            </button>
            <div className="flex items-center gap-2.5 rounded-full border border-slate-300/70 bg-[#f5f6f8] py-1 pl-1.5 pr-3 shadow-2xs">
              <span className="flex h-7 w-7 items-center justify-center rounded-full bg-[#c41e2e] text-[11px] font-bold text-white">
                AD
              </span>
              <div className="hidden leading-tight sm:block">
                <p className="text-xs font-bold text-slate-900">
                  {user?.full_name || "Administrator"}
                </p>
                <p className="flex items-center gap-1 text-[10px] font-semibold text-emerald-600">
                  <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
                  Active Session
                </p>
              </div>
              <ChevronDown className="h-3.5 w-3.5 text-slate-400" />
            </div>
          </div>
        </header>

        <main className="mx-auto w-full max-w-7xl flex-1 p-4 sm:p-6 lg:p-8">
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
