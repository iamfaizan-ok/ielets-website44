import { useEffect, useState, type FormEvent } from "react";
import { Lock, ShieldCheck, User } from "lucide-react";
import { CooldownButton } from "./CooldownButton";
import { useAdmin } from "../context/AdminContext";
import { SafeImage } from "./SafeImage";

export function AdminLoginPage() {
  const { login } = useAdmin();
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    // Prefetch dashboard shell & main page chunks while user enters credentials
    void import("./AdminLayout");
    void import("../pages/DashboardPage");
  }, []);

  useEffect(() => {
    if (!error) return;
    const timer = window.setTimeout(() => setError(null), 5000);
    return () => window.clearTimeout(timer);
  }, [error]);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (submitting) return;
    const trimmedUser = username.trim();
    if (!trimmedUser || !password) {
      setError("Please enter both admin username/email and password.");
      return;
    }
    setSubmitting(true);
    setError(null);
    try {
      await login(trimmedUser, password);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Invalid admin credentials.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-[#eaecef] px-4 py-10">
      <div className="w-full max-w-md overflow-hidden rounded-3xl border border-[#c41e2e]/20 bg-[#f5f6f8] shadow-[0_18px_50px_rgba(15,23,42,0.08)]">
        <div className="bg-gradient-to-r from-[#991623] via-[#7f121d] to-[#5c0b14] px-6 py-6 text-white">
          <div className="flex items-center gap-3.5">
            <div className="flex h-13 w-13 shrink-0 items-center justify-center rounded-2xl bg-white p-1 shadow-sm">
              <SafeImage
                src="/images/logo.png"
                alt="Prime IELTS College"
                width={52}
                height={52}
                fetchPriority="high"
                className="h-full w-full object-contain"
              />
            </div>
            <div>
              <p className="font-serif text-lg font-bold tracking-tight">
                Prime IELTS College
              </p>
              <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-rose-200">
                Admin Management Portal
              </p>
            </div>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4 p-6 sm:p-7">
          <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[#991623]">
            <ShieldCheck className="h-4 w-4" />
            Authorized Staff Sign In
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-semibold text-slate-700">
              Admin Username or Email
            </label>
            <div className="relative">
              <User className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                autoComplete="username"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                placeholder="admin@primeielts.com"
                className="w-full rounded-xl border border-slate-300/80 bg-[#eaecef]/70 py-2.5 pl-10 pr-3.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-[#c41e2e] focus:bg-white focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-semibold text-slate-700">
              Password
            </label>
            <div className="relative">
              <Lock className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                type="password"
                autoComplete="current-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                className="w-full rounded-xl border border-slate-300/80 bg-[#eaecef]/70 py-2.5 pl-10 pr-3.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-[#c41e2e] focus:bg-white focus:outline-none"
              />
            </div>
          </div>

          {error && (
            <div
              role="alert"
              className="rounded-xl border border-[#c41e2e]/30 bg-rose-50 px-3.5 py-2.5 text-xs font-semibold text-[#991623]"
            >
              {error}
            </div>
          )}

          <CooldownButton
            type="submit"
            disabled={submitting}
            className="w-full rounded-full bg-[#c41e2e] px-5 py-2.5 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-[#991623] disabled:opacity-60"
          >
            {submitting ? "Signing in..." : "Sign In to Admin Portal"}
          </CooldownButton>
        </form>
      </div>
    </div>
  );
}
