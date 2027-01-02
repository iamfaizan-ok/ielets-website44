"use client";

import { useEffect, useState, type FormEvent } from "react";
import { createPortal } from "react-dom";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Eye, EyeOff, Lock, ShieldCheck, X } from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import { ApiError } from "@/lib/apiClient";

export function AcademicRecordLoginForm({
  onSuccess,
  showCloseButton = false,
  onClose,
}: {
  onSuccess?: () => void;
  showCloseButton?: boolean;
  onClose?: () => void;
}) {
  const router = useRouter();
  const { loginAcademicRecord } = useAuth();
  const [identifier, setIdentifier] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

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
      onSuccess?.();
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
    <div className="w-full max-w-md rounded-3xl border border-border bg-surface p-5 sm:p-6 shadow-2xl">
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-forest">
          <ShieldCheck className="h-4 w-4" />
          Student Academic Record Login
        </div>
        {showCloseButton && onClose && (
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Academic Record Login"
            className="flex h-8 w-8 items-center justify-center rounded-full border border-border bg-cream text-ink hover:bg-cream-dark"
          >
            <X className="h-4 w-4" />
          </button>
        )}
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
              onClick={onClose}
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
        <Link
          href="/login"
          onClick={onClose}
          className="font-semibold text-forest hover:underline"
        >
          Free Login
        </Link>
        .
      </p>
    </div>
  );
}

export function AcademicRecordLoginModal({
  open,
  onClose,
}: {
  open: boolean;
  onClose: () => void;
}) {
  useEffect(() => {
    if (!open) return;
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") onClose();
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  if (!open || typeof document === "undefined") return null;

  return createPortal(
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Student Academic Record Login"
      onClick={onClose}
      className="fixed inset-0 z-[120] flex items-center justify-center p-4 sm:p-6 bg-black/45 backdrop-blur-md transition-opacity motion-reduce:transition-none"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-md animate-auth-modal-enter motion-reduce:animate-none"
      >
        <AcademicRecordLoginForm
          showCloseButton
          onClose={onClose}
          onSuccess={onClose}
        />
      </div>
    </div>,
    document.body
  );
}
