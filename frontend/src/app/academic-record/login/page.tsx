"use client";

import { useEffect, useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft, Eye, EyeOff, Lock, ShieldCheck } from "lucide-react";
import { BrandLogo } from "@/components/Navbar";
import { useAuth } from "@/context/AuthContext";
import { ApiError } from "@/lib/apiClient";

export default function AcademicRecordLoginPage() {
  const router = useRouter();
  const { user, loading: authLoading, academicScopeOnly, loginAcademicRecord } = useAuth();
  const [identifier, setIdentifier] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!authLoading && user && academicScopeOnly) {
      router.replace("/academic-record");
    }
  }, [authLoading, user, academicScopeOnly, router]);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError("");
    if (!identifier.trim() || !password) {
      setError("Please enter your email or 4-digit roll ID and password.");
      return;
    }
    setSubmitting(true);
    try {
      await loginAcademicRecord(identifier.trim(), password);
      router.replace("/academic-record");
    } catch (err) {
      setError(
        err instanceof ApiError
          ? err.message
          : "Unable to sign in. Please check your credentials."
      );
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="min-h-screen flex flex-col bg-cream text-ink">
      <header className="border-b border-border bg-surface">
        <div className="site-container flex h-14 items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <BrandLogo href="/" />
          </div>
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 rounded-full border border-border bg-cream px-3.5 py-1.5 text-xs font-semibold text-ink hover:border-forest/40"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Back to Home
          </Link>
        </div>
      </header>

      <main className="flex-1 flex items-center justify-center px-4 py-8">
        <div className="w-full max-w-md rounded-3xl border border-border bg-surface p-5 sm:p-6 shadow-sm">
          <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-forest">
            <ShieldCheck className="h-4 w-4" />
            Student Academic Record Login
          </div>
          <h1 className="mt-1.5 font-serif text-2xl font-bold text-ink">
            Check your academic record
          </h1>
          <p className="mt-1 text-xs leading-relaxed text-muted">
            Sign in with your registered email or 4-digit Roll ID and password to
            view your attendance, fee ledger, and mock-test progress.
          </p>

          {error && (
            <div
              role="alert"
              className="mt-3 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-semibold text-rose-800"
            >
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="mt-4 space-y-3.5">
            <div>
              <label className="block text-xs font-semibold text-ink">
                Email or 4-Digit Roll ID
              </label>
              <input
                type="text"
                required
                autoComplete="username"
                value={identifier}
                onChange={(e) => setIdentifier(e.target.value)}
                placeholder="student@gmail.com or 1234"
                className="mt-1 w-full rounded-xl border border-border bg-cream/60 px-3.5 py-2.5 text-sm text-ink placeholder:text-muted/70 focus:border-forest focus:bg-surface focus:outline-none"
              />
            </div>

            <div>
              <div className="flex items-center justify-between">
                <label className="block text-xs font-semibold text-ink">
                  Password
                </label>
                <Link
                  href="/forgot-password"
                  className="text-[11px] font-semibold text-forest hover:underline"
                >
                  Forgot password?
                </Link>
              </div>
              <div className="relative mt-1">
                <input
                  type={showPassword ? "text" : "password"}
                  required
                  autoComplete="current-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Enter your password"
                  className="w-full rounded-xl border border-border bg-cream/60 py-2.5 pl-3.5 pr-10 text-sm text-ink placeholder:text-muted/70 focus:border-forest focus:bg-surface focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-label={showPassword ? "Hide password" : "Show password"}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-muted hover:text-ink"
                >
                  {showPassword ? (
                    <EyeOff className="h-4 w-4" />
                  ) : (
                    <Eye className="h-4 w-4" />
                  )}
                </button>
              </div>
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="flex w-full items-center justify-center gap-2 rounded-full bg-forest px-5 py-2.5 text-sm font-bold text-white shadow-xs transition-colors hover:bg-forest-dark disabled:opacity-60"
            >
              <Lock className="h-4 w-4" />
              {submitting ? "Signing in..." : "View Academic Record"}
            </button>
          </form>

          <p className="mt-4 border-t border-border pt-3 text-center text-[11px] text-muted">
            Read-only portal for enrolled students. Need IELTS practice tests? Use{" "}
            <Link href="/login" className="font-semibold text-forest hover:underline">
              Free Login
            </Link>
            .
          </p>
        </div>
      </main>
    </div>
  );
}
