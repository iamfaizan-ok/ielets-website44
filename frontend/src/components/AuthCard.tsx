"use client";

import { useCallback, useEffect, useState, type FormEvent, type ReactNode } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft, ArrowRight, CheckCircle2, Eye, EyeOff, FileText, Info, X } from "lucide-react";
import { consumeReturnUrl, useAuth } from "@/context/AuthContext";
import { ApiError } from "@/lib/apiClient";
import { AdmissionFormModal, type CompletedAdmissionPayload } from "./AdmissionFormModal";
import { BrandLogo } from "./Navbar";
import { CooldownButton } from "./CooldownButton";
import { OtpModal } from "./OtpModal";

export type AuthMode = "login" | "signup" | "forgot-password";
type CardView = "login" | "signup" | "reset-request" | "reset-verify" | "reset-confirm";

interface AuthCardProps {
  mode: AuthMode;
  isModal?: boolean;
  onClose?: () => void;
}

const INPUT_CLASS =
  "mt-1.5 w-full rounded-xl border border-border bg-cream/60 px-3.5 py-2.5 text-sm text-ink placeholder:text-muted/70 focus:border-forest focus:bg-surface focus:outline-none";

function maskEmail(email: string): string {
  const [local, domain] = email.split("@");
  if (!local || !domain) return email;
  const visible = local.slice(0, Math.min(3, local.length));
  return `${visible}***@${domain}`;
}

function initialViewForMode(mode: AuthMode): CardView {
  return mode === "forgot-password" ? "reset-request" : mode;
}

export function AuthCard({ mode, isModal = false, onClose }: AuthCardProps) {
  const [activeView, setActiveView] = useState<CardView>(() => initialViewForMode(mode));
  const [swapDirection, setSwapDirection] = useState<"forward" | "backward">("forward");
  const isSignup = activeView === "signup";
  const isResetFlow =
    activeView === "reset-request" || activeView === "reset-verify" || activeView === "reset-confirm";
  const router = useRouter();
  const { user, loading, login, register, resendOtp, requestPasswordReset, confirmPasswordReset } =
    useAuth();
  const homeHref = user ? "/dashboard" : "/";

  const [loginId, setLoginId] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [resetStudentId, setResetStudentId] = useState("");
  const [resetCode, setResetCode] = useState("");
  const [resetCooldown, setResetCooldown] = useState(0);
  const [resetMessage, setResetMessage] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [otpEmail, setOtpEmail] = useState<string | null>(null);
  const [verifiedToast, setVerifiedToast] = useState<string | null>(null);
  const [admissionOpen, setAdmissionOpen] = useState(false);
  const [admissionRecord, setAdmissionRecord] = useState<CompletedAdmissionPayload | null>(null);

  const resetAllFields = useCallback((clearToast = true) => {
    setLoginId("");
    setEmail("");
    setPassword("");
    setConfirmPassword("");
    setResetStudentId("");
    setResetCode("");
    setResetCooldown(0);
    setResetMessage("");
    setShowPassword(false);
    setShowConfirm(false);
    setError("");
    setSubmitting(false);
    setAdmissionOpen(false);
    setAdmissionRecord(null);
    if (clearToast) {
      setVerifiedToast(null);
    }
  }, []);

  useEffect(() => {
    if (!loading && user) {
      onClose?.();
      router.replace("/dashboard");
    }
  }, [loading, user, onClose, router]);

  useEffect(() => {
    if (!error) return;
    const timer = window.setTimeout(() => setError(""), 4500);
    return () => window.clearTimeout(timer);
  }, [error]);

  useEffect(() => {
    if (!resetMessage) return;
    const timer = window.setTimeout(() => setResetMessage(""), 4500);
    return () => window.clearTimeout(timer);
  }, [resetMessage]);

  useEffect(() => {
    if (!verifiedToast) return;
    const timer = window.setTimeout(() => setVerifiedToast(null), 4500);
    return () => window.clearTimeout(timer);
  }, [verifiedToast]);

  useEffect(() => {
    if (resetCooldown <= 0) return;
    const timer = window.setInterval(() => {
      setResetCooldown((prev) => (prev > 0 ? prev - 1 : 0));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [resetCooldown]);

  function swapToView(
    nextView: CardView,
    direction: "forward" | "backward" = "forward",
    options?: { preserveToast?: boolean; preserveEmail?: boolean }
  ) {
    const savedEmail = options?.preserveEmail ? email : "";
    resetAllFields(!options?.preserveToast);
    if (savedEmail) {
      setEmail(savedEmail);
    }
    setSwapDirection(direction);
    setActiveView(nextView);
  }

  function switchMode(nextMode: "login" | "signup", preserveToast = false) {
    const direction = nextMode === "signup" ? "forward" : "backward";
    swapToView(nextMode, direction, { preserveToast });
  }

  function handleClose() {
    resetAllFields(true);
    onClose?.();
  }

  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (submitting) return;
    setError("");
    setVerifiedToast(null);

    const isAdmissionReady = Boolean(
      admissionRecord &&
        admissionRecord.admission_token &&
        admissionRecord.email === email.trim().toLowerCase()
    );

    if (isSignup) {
      if (!email.trim() || !email.includes("@")) {
        setError("Please enter a valid email address.");
        return;
      }
      if (!isAdmissionReady || !admissionRecord) {
        setError("Please complete the Admission Form with the same email before signing up.");
        return;
      }
      if (password.length < 8) {
        setError("Password must be at least 8 characters.");
        return;
      }
      if (password !== confirmPassword) {
        setError("Passwords do not match.");
        return;
      }
    } else {
      const cleanedId = loginId.trim();
      if (!/^\d{4}$/.test(cleanedId)) {
        setError("Please enter your 4-digit ID (e.g., 4829).");
        return;
      }
      if (password.length < 8) {
        setError("Password must be at least 8 characters.");
        return;
      }
    }

    setSubmitting(true);
    try {
      if (isSignup && admissionRecord) {
        const res = await register({
          email: email.trim().toLowerCase(),
          password,
          confirmPassword,
          admissionToken: admissionRecord.admission_token,
        });
        setPassword("");
        setConfirmPassword("");
        setOtpEmail(res.email);
        return;
      }

      await login(loginId.trim(), password);
      resetAllFields(true);
      onClose?.();
      router.replace(consumeReturnUrl() || "/dashboard");
    } catch (err) {
      if (err instanceof ApiError && err.status === 403 && err.message.includes("verify")) {
        const targetEmail = (err as ApiError & { email?: string }).email || email.trim().toLowerCase();
        if (targetEmail) {
          try {
            await resendOtp(targetEmail);
          } catch {
            // Cooldown may still be active; modal still lets user enter existing code
          }
          setOtpEmail(targetEmail);
        } else {
          setError(err.message);
        }
      } else {
        setError(err instanceof Error ? err.message : "Authentication failed.");
      }
    } finally {
      setSubmitting(false);
    }
  }

  async function handleResetRequest(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (submitting) return;
    setError("");
    setResetMessage("");
    const cleanedEmail = email.trim().toLowerCase();
    if (!cleanedEmail || !cleanedEmail.includes("@")) {
      setError("Please enter a valid email address.");
      return;
    }
    setSubmitting(true);
    try {
      await requestPasswordReset(cleanedEmail);
      setEmail(cleanedEmail);
      setResetStudentId("");
      setResetCode("");
      setPassword("");
      setConfirmPassword("");
      setShowPassword(false);
      setShowConfirm(false);
      setResetCooldown(60);
      setSwapDirection("forward");
      setActiveView("reset-verify");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not send reset code.");
    } finally {
      setSubmitting(false);
    }
  }

  async function handleResendResetCode() {
    if (resetCooldown > 0 || submitting || !email) return;
    setError("");
    setResetMessage("");
    setSubmitting(true);
    try {
      await requestPasswordReset(email);
      setResetCooldown(60);
      setResetMessage("A new 4-digit verification code has been sent.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not resend reset code.");
    } finally {
      setSubmitting(false);
    }
  }

  function handleResetVerifyStep(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (submitting) return;
    setError("");
    setResetMessage("");
    if (!/^\d{4}$/.test(resetCode.trim())) {
      setError("Please enter the 4-digit verification code.");
      return;
    }
    setResetStudentId("");
    setPassword("");
    setConfirmPassword("");
    setShowPassword(false);
    setShowConfirm(false);
    setSwapDirection("forward");
    setActiveView("reset-confirm");
  }

  async function handleResetConfirm(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (submitting) return;
    setError("");
    setResetMessage("");

    const cleanedId = resetStudentId.trim();
    if (!/^\d{4}$/.test(cleanedId)) {
      setError("Please enter your 4-Digit ID.");
      return;
    }
    if (!/^\d{4}$/.test(resetCode.trim())) {
      setError("Please enter the 4-digit reset code sent to your email.");
      return;
    }
    if (password.length < 8) {
      setError("New password must be at least 8 characters.");
      return;
    }
    if (password !== confirmPassword) {
      setError("Passwords do not match.");
      return;
    }

    setSubmitting(true);
    try {
      await confirmPasswordReset({
        email: email.trim().toLowerCase(),
        studentCode: cleanedId,
        otp: resetCode.trim(),
        password,
        confirmPassword,
      });
      swapToView("login", "backward");
      setVerifiedToast("Password updated! Please log in with your 4-digit ID and new password.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not reset password.");
    } finally {
      setSubmitting(false);
    }
  }

  const swapAnimClass =
    swapDirection === "forward" ? "animate-auth-swap-forward" : "animate-auth-swap-backward";

  const headingTitle =
    activeView === "signup"
      ? "Create your free account"
      : activeView === "reset-request"
        ? "Reset your password"
        : activeView === "reset-verify"
          ? "Verify your email"
          : activeView === "reset-confirm"
            ? "Set new password"
            : "Welcome back";

  const headingSubtitle =
    activeView === "signup"
      ? "Start practicing IELTS with daily 15-minute goals."
      : activeView === "reset-request"
        ? "Enter your registered email address to receive a 4-digit verification code."
        : activeView === "reset-verify"
          ? `Enter the 4-digit code sent to ${maskEmail(email)}.`
          : activeView === "reset-confirm"
            ? "Enter your 4-Digit ID and choose a new password."
            : "Log in with your 4-digit ID and password.";

  const cardContent = (
    <div
      className={`relative w-full max-w-md overflow-hidden rounded-3xl border border-border bg-surface p-7 sm:p-9 ${
        isModal
          ? "max-h-[92vh] overflow-y-auto shadow-[0_24px_70px_rgba(15,23,42,0.22)] transition-all duration-200"
          : "shadow-sm"
      }`}
    >
      {isModal ? (
        <button
          type="button"
          onClick={handleClose}
          aria-label="Close authentication modal"
          className="absolute right-5 top-5 flex h-9 w-9 items-center justify-center rounded-full border border-border text-muted transition-colors hover:bg-cream-dark hover:text-ink"
        >
          <X className="h-4 w-4" />
        </button>
      ) : (
        <Link
          href={homeHref}
          aria-label="Cancel and return home"
          className="absolute right-5 top-5 flex h-9 w-9 items-center justify-center rounded-full border border-border text-muted transition-colors hover:bg-cream-dark hover:text-ink"
        >
          <X className="h-4 w-4" />
        </Link>
      )}

      <BrandLogo href={homeHref} />

      {!isResetFlow && (
        <div className="mt-5 inline-flex rounded-full border border-border bg-cream/70 p-1">
          <button
            type="button"
            onClick={() => switchMode("login")}
            className={`rounded-full px-4 py-1.5 text-xs font-semibold transition-all ${
              !isSignup ? "bg-forest text-white shadow-xs" : "text-muted hover:text-ink"
            }`}
          >
            Log in
          </button>
          <button
            type="button"
            onClick={() => switchMode("signup")}
            className={`rounded-full px-4 py-1.5 text-xs font-semibold transition-all ${
              isSignup ? "bg-forest text-white shadow-xs" : "text-muted hover:text-ink"
            }`}
          >
            Sign up
          </button>
        </div>
      )}

      <div key={activeView} className={swapAnimClass}>
        <h1 className="mt-4 font-serif text-2xl font-semibold tracking-tight text-ink sm:text-3xl">
          {headingTitle}
        </h1>
        <p className="mt-1.5 text-sm text-muted">{headingSubtitle}</p>

        {resetMessage && (
          <p className="mt-4 rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-xs font-medium text-emerald-900">
            {resetMessage}
          </p>
        )}

        {error && (
          <p
            role="alert"
            className="mt-4 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-medium text-rose-800"
          >
            {error}
          </p>
        )}

        {verifiedToast && activeView === "login" && (
          <div
            role="status"
            className="mt-4 flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-xs font-semibold text-emerald-900"
          >
            <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-700" />
            {verifiedToast}
          </div>
        )}

        {activeView === "reset-request" ? (
          <form
            key="reset-request-form"
            onSubmit={handleResetRequest}
            autoComplete="off"
            className="mt-5 space-y-4"
            noValidate
          >
            <div className="flex items-start gap-2.5 rounded-xl border border-amber/30 bg-amber/10 px-3.5 py-3 text-xs leading-relaxed text-ink">
              <Info className="mt-0.5 h-4 w-4 shrink-0 text-amber" />
              <p>
                <span className="font-bold">Important:</span> Please enter the exact email address
                you used when creating your account. If you no longer have access to your
                registered email, please contact the Prime IELTS College Admin office for
                assistance.
              </p>
            </div>

            <div>
              <label htmlFor="reset-email" className="block text-xs font-semibold text-ink">
                Email
              </label>
              <input
                id="reset-email"
                name="reset_email"
                type="email"
                autoComplete="off"
                required
                value={email}
                onChange={(e) => {
                  setResetMessage("");
                  setError("");
                  setEmail(e.target.value);
                }}
                placeholder="you@example.com"
                className={INPUT_CLASS}
              />
            </div>

            <CooldownButton
              type="submit"
              disabled={submitting}
              className="inline-flex w-full items-center justify-center gap-2 rounded-full bg-amber px-6 py-3 text-sm font-bold text-white hover:bg-amber-hover disabled:opacity-60"
            >
              {submitting ? "Sending..." : "Send reset code"}
              <ArrowRight className="h-4 w-4" />
            </CooldownButton>
          </form>
        ) : activeView === "reset-verify" ? (
          <form
            key="reset-verify-form"
            onSubmit={handleResetVerifyStep}
            autoComplete="off"
            className="mt-5 space-y-4"
            noValidate
          >
            <div>
              <label htmlFor="reset-otp" className="block text-xs font-semibold text-ink">
                4-Digit Verification Code
              </label>
              <input
                id="reset-otp"
                name="reset_otp_code"
                type="text"
                inputMode="numeric"
                maxLength={4}
                autoComplete="one-time-code"
                readOnly
                onFocus={(e) => e.currentTarget.removeAttribute("readOnly")}
                required
                value={resetCode}
                onChange={(e) => {
                  setResetMessage("");
                  setError("");
                  setResetCode(e.target.value.replace(/\D/g, "").slice(0, 4));
                }}
                placeholder="••••"
                className={`${INPUT_CLASS} text-center font-mono text-2xl font-bold tracking-[0.5em]`}
              />
            </div>

            <CooldownButton
              type="submit"
              disabled={submitting || resetCode.trim().length !== 4}
              className="inline-flex w-full items-center justify-center gap-2 rounded-full bg-amber px-6 py-3 text-sm font-bold text-white hover:bg-amber-hover disabled:opacity-60"
            >
              Verify Code
              <ArrowRight className="h-4 w-4" />
            </CooldownButton>

            <div className="flex items-center justify-between text-xs text-muted">
              <button
                type="button"
                disabled={resetCooldown > 0 || submitting}
                onClick={() => void handleResendResetCode()}
                className="font-semibold text-forest hover:text-amber disabled:opacity-50"
              >
                {resetCooldown > 0 ? `Resend code in ${resetCooldown}s` : "Resend code"}
              </button>
              <button
                type="button"
                onClick={() => swapToView("reset-request", "backward")}
                className="font-semibold text-muted hover:text-ink"
              >
                ← Change email
              </button>
            </div>
          </form>
        ) : activeView === "reset-confirm" ? (
          <form
            key="reset-confirm-form"
            onSubmit={handleResetConfirm}
            autoComplete="off"
            className="mt-5 space-y-4"
            noValidate
          >
            <div>
              <label htmlFor="reset-student-id" className="block text-xs font-semibold text-ink">
                Enter your 4-Digit ID
              </label>
              <input
                id="reset-student-id"
                name="reset_student_id"
                type="text"
                inputMode="numeric"
                maxLength={4}
                autoComplete="off"
                readOnly
                onFocus={(e) => e.currentTarget.removeAttribute("readOnly")}
                required
                value={resetStudentId}
                onChange={(e) => {
                  setResetMessage("");
                  setError("");
                  setResetStudentId(e.target.value.replace(/\D/g, "").slice(0, 4));
                }}
                placeholder="Enter your 4-digit ID"
                className={`${INPUT_CLASS} font-mono tracking-widest`}
              />
            </div>

            <div>
              <label htmlFor="new-pw" className="block text-xs font-semibold text-ink">
                New Password
              </label>
              <div className="relative">
                <input
                  id="new-pw"
                  name="reset_new_password"
                  type={showPassword ? "text" : "password"}
                  autoComplete="new-password"
                  readOnly
                  onFocus={(e) => e.currentTarget.removeAttribute("readOnly")}
                  required
                  value={password}
                  onChange={(e) => {
                    setResetMessage("");
                    setError("");
                    setPassword(e.target.value);
                  }}
                  placeholder="Minimum 8 characters"
                  className={`${INPUT_CLASS} pr-10`}
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-label={showPassword ? "Hide password" : "Show password"}
                  className="absolute right-3 top-1/2 -translate-y-1/2 mt-0.5 text-muted hover:text-ink"
                >
                  {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
            </div>

            <div>
              <label htmlFor="confirm-pw" className="block text-xs font-semibold text-ink">
                Confirm New Password
              </label>
              <div className="relative">
                <input
                  id="confirm-pw"
                  name="reset_confirm_password"
                  type={showConfirm ? "text" : "password"}
                  autoComplete="new-password"
                  readOnly
                  onFocus={(e) => e.currentTarget.removeAttribute("readOnly")}
                  required
                  value={confirmPassword}
                  onChange={(e) => {
                    setResetMessage("");
                    setError("");
                    setConfirmPassword(e.target.value);
                  }}
                  placeholder="Re-enter password"
                  className={`${INPUT_CLASS} pr-10`}
                />
                <button
                  type="button"
                  onClick={() => setShowConfirm((prev) => !prev)}
                  aria-label={showConfirm ? "Hide confirm password" : "Show confirm password"}
                  className="absolute right-3 top-1/2 -translate-y-1/2 mt-0.5 text-muted hover:text-ink"
                >
                  {showConfirm ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
            </div>

            <CooldownButton
              type="submit"
              disabled={submitting}
              className="inline-flex w-full items-center justify-center gap-2 rounded-full bg-amber px-6 py-3 text-sm font-bold text-white hover:bg-amber-hover disabled:opacity-60"
            >
              {submitting ? "Updating..." : "Update password"}
              <ArrowRight className="h-4 w-4" />
            </CooldownButton>
          </form>
        ) : (
          <form
            key={isSignup ? "signup-form" : "login-form"}
            onSubmit={handleSubmit}
            autoComplete="off"
            className="mt-5 space-y-4"
            noValidate
          >
        {isSignup ? (
          <div>
            <label htmlFor="signup-email" className="block text-xs font-semibold text-ink">
              Email
            </label>
            <input
              id="signup-email"
              name="signup_email"
              type="email"
              autoComplete="email"
              placeholder="you@example.com"
              value={email}
              onChange={(e) => {
                setError("");
                setVerifiedToast(null);
                setEmail(e.target.value);
              }}
              className={INPUT_CLASS}
              required
            />
          </div>
        ) : (
          <div>
            <label htmlFor="login-student-id" className="block text-xs font-semibold text-ink">
              Enter your 4-Digit ID
            </label>
            <input
              id="login-student-id"
              name="login_student_id"
              type="text"
              inputMode="numeric"
              maxLength={4}
              autoComplete="off"
              readOnly
              onFocus={(e) => e.currentTarget.removeAttribute("readOnly")}
              placeholder="Enter your 4-digit ID"
              value={loginId}
              onChange={(e) => {
                setError("");
                setVerifiedToast(null);
                setLoginId(e.target.value.replace(/\D/g, "").slice(0, 4));
              }}
              className={`${INPUT_CLASS} font-mono tracking-widest`}
              required
            />
          </div>
        )}

        <div>
          <div className="flex items-center justify-between">
            <label
              htmlFor={isSignup ? "signup-password" : "login-password"}
              className="block text-xs font-semibold text-ink"
            >
              {isSignup ? "Create Password" : "Password"}
            </label>
            {!isSignup && (
              <button
                type="button"
                onClick={() => swapToView("reset-request", "forward")}
                className="text-xs font-semibold text-forest hover:text-amber transition-colors"
              >
                Forgot password?
              </button>
            )}
          </div>
          <div className="relative">
            <input
              id={isSignup ? "signup-password" : "login-password"}
              name={isSignup ? "signup_password" : "login_password"}
              type={showPassword ? "text" : "password"}
              autoComplete="new-password"
              readOnly
              onFocus={(e) => e.currentTarget.removeAttribute("readOnly")}
              placeholder="Minimum 8 characters"
              value={password}
              onChange={(e) => {
                setError("");
                setVerifiedToast(null);
                setPassword(e.target.value);
              }}
              className={`${INPUT_CLASS} pr-10`}
              required
            />
            <button
              type="button"
              onClick={() => setShowPassword((prev) => !prev)}
              aria-label={showPassword ? "Hide password" : "Show password"}
              className="absolute right-3 top-1/2 -translate-y-1/2 mt-0.5 text-muted hover:text-ink"
            >
              {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
            </button>
          </div>
        </div>

        {isSignup && (
          <div>
            <label htmlFor="signup-confirm-password" className="block text-xs font-semibold text-ink">
              Confirm Password
            </label>
            <div className="relative">
              <input
                id="signup-confirm-password"
                name="signup_confirm_password"
                type={showConfirm ? "text" : "password"}
                autoComplete="new-password"
                readOnly
                onFocus={(e) => e.currentTarget.removeAttribute("readOnly")}
                placeholder="Re-enter your password"
                value={confirmPassword}
                onChange={(e) => {
                  setError("");
                  setVerifiedToast(null);
                  setConfirmPassword(e.target.value);
                }}
                className={`${INPUT_CLASS} pr-10`}
                required
              />
              <button
                type="button"
                onClick={() => setShowConfirm((prev) => !prev)}
                aria-label={showConfirm ? "Hide confirm password" : "Show confirm password"}
                className="absolute right-3 top-1/2 -translate-y-1/2 mt-0.5 text-muted hover:text-ink"
              >
                {showConfirm ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>
          </div>
        )}

        {isSignup && (
          <div className="space-y-2 pt-1">
            <button
              type="button"
              onClick={() => setAdmissionOpen(true)}
              className="inline-flex w-full items-center justify-center gap-2 rounded-full border border-forest/40 bg-cream px-5 py-2.5 text-sm font-bold text-forest transition-colors hover:bg-forest/10"
            >
              <FileText className="h-4 w-4" />
              {admissionRecord && admissionRecord.email === email.trim().toLowerCase()
                ? "Edit Admission Form"
                : "Admission Form"}
            </button>
            <p
              className={`text-center text-xs font-semibold ${
                admissionRecord && admissionRecord.email === email.trim().toLowerCase()
                  ? "text-emerald-700"
                  : "text-amber-800"
              }`}
            >
              {admissionRecord && admissionRecord.email === email.trim().toLowerCase()
                ? "Admission Form Completed ✓"
                : "Admission Form required before Sign Up"}
            </p>
          </div>
        )}

        <CooldownButton
          type="submit"
          disabled={
            submitting ||
            (isSignup &&
              (!admissionRecord || admissionRecord.email !== email.trim().toLowerCase()))
          }
          className="mt-2 inline-flex w-full items-center justify-center gap-2 rounded-full bg-forest px-6 py-3 text-sm font-bold text-white shadow-xs transition-colors hover:bg-forest-dark disabled:opacity-60"
        >
          {submitting ? "Please wait..." : isSignup ? "Sign Up" : "Log in"}
          <ArrowRight className="h-4 w-4" />
        </CooldownButton>
      </form>
        )}

        <AdmissionFormModal
          open={admissionOpen}
          initialEmail={email.trim().toLowerCase()}
          onClose={() => setAdmissionOpen(false)}
          onCompleted={(rec) => {
            setAdmissionRecord(rec);
            setEmail(rec.email);
            setAdmissionOpen(false);
            setError("");
          }}
        />

        {isResetFlow ? (
          <button
            type="button"
            onClick={() => swapToView("login", "backward")}
            className="mt-6 inline-flex items-center gap-1.5 text-xs font-semibold text-forest hover:text-amber transition-colors"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Back to Login
          </button>
        ) : (
          <p className="mt-6 text-center text-xs text-muted">
            {isSignup ? "Already have an account?" : "New to PRIME IELTS COLLEGE?"}{" "}
            <button
              type="button"
              onClick={() => switchMode(isSignup ? "login" : "signup")}
              className="font-semibold text-forest hover:text-amber transition-colors"
            >
              {isSignup ? "Log in" : "Sign up"}
            </button>
          </p>
        )}
      </div>
    </div>
  );

  return (
    <>
      {isModal ? (
        cardContent
      ) : (
        <main className="min-h-screen bg-cream px-4 py-10 flex items-center justify-center">
          {cardContent}
        </main>
      )}

      {otpEmail && (
        <OtpModal
          email={otpEmail}
          onClose={() => setOtpEmail(null)}
          onSuccess={(result) => {
            const targetEmail = result?.email || otpEmail;
            const accountId = result?.studentCode;
            setOtpEmail(null);
            switchMode("login", true);
            setVerifiedToast(
              accountId
                ? `Email verified! Your Permanent 4-Digit Account ID (${accountId}) has been sent to ${targetEmail}.`
                : `Email verified! Your Permanent 4-Digit Account ID has been sent to ${targetEmail}.`
            );
          }}
        />
      )}
    </>
  );
}

export function AuthRouteShell({
  mode,
  children,
}: {
  mode: AuthMode;
  children: ReactNode;
}) {
  const router = useRouter();
  const [closing, setClosing] = useState(false);

  const closeToHome = useCallback(() => {
    setClosing(true);
    window.setTimeout(() => {
      router.replace("/");
    }, 170);
  }, [router]);

  useEffect(() => {
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") closeToHome();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [closeToHome]);

  return (
    <div className="relative min-h-screen">
      <div aria-hidden="true" className="pointer-events-none select-none">
        {children}
      </div>
      <div
        role="dialog"
        aria-modal="true"
        aria-label={
          mode === "signup"
            ? "Sign up"
            : mode === "forgot-password"
              ? "Reset password"
              : "Log in"
        }
        onClick={closeToHome}
        className={`fixed inset-0 z-50 flex items-center justify-center bg-slate-950/35 p-4 backdrop-blur-md transition-opacity duration-200 ${
          closing ? "opacity-0" : "opacity-100"
        }`}
      >
        <div
          onClick={(e) => e.stopPropagation()}
          className={`${closing ? "animate-auth-modal-exit" : "animate-auth-modal-enter"} w-full max-w-md`}
        >
          <AuthCard key={`route-${mode}`} mode={mode} isModal onClose={closeToHome} />
        </div>
      </div>
    </div>
  );
}

export function AuthModalHost() {
  const { authModal, closeAuthModal } = useAuth();
  const [closing, setClosing] = useState(false);

  const handleAnimatedClose = useCallback(() => {
    setClosing(true);
    window.setTimeout(() => {
      setClosing(false);
      closeAuthModal();
    }, 170);
  }, [closeAuthModal]);

  useEffect(() => {
    if (!authModal) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") handleAnimatedClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [authModal, handleAnimatedClose]);

  if (!authModal) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={
        authModal === "signup"
          ? "Sign up"
          : authModal === "forgot-password"
            ? "Reset password"
            : "Log in"
      }
      onClick={handleAnimatedClose}
      className={`fixed inset-0 z-50 flex items-center justify-center bg-slate-950/35 p-4 backdrop-blur-md transition-opacity duration-200 ${
        closing ? "opacity-0" : "opacity-100"
      }`}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className={`${closing ? "animate-auth-modal-exit" : "animate-auth-modal-enter"} w-full max-w-md`}
      >
        <AuthCard key={`modal-${authModal}`} mode={authModal} isModal onClose={handleAnimatedClose} />
      </div>
    </div>
  );
}
