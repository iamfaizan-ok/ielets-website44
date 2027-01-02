"use client";

import { useEffect, useState, type FormEvent } from "react";
import { createPortal } from "react-dom";
import {
  CheckCircle2,
  Coffee,
  Globe,
  Mail,
  MapPin,
  Phone,
  Send,
  X,
} from "lucide-react";
import { apiFetch, ApiError } from "@/lib/apiClient";

type ActiveDrawer = "contact" | "connect" | null;

const COLLEGE_PHONE = "+923091072018";
const COLLEGE_EMAIL = "fa4756309@gmail.com";
const COLLEGE_ADDRESS =
  "Main Bazar Kot Shahab Uddin, opposite Gilani Pharmacy, Shahdara Town, Lahore.";
const WHATSAPP_HREF =
  process.env.NEXT_PUBLIC_WHATSAPP_URL || "https://wa.me/923091072018";

export function TopUtilityBar() {
  const [visible, setVisible] = useState(true);
  const [activeDrawer, setActiveDrawer] = useState<ActiveDrawer>(null);

  // Let's Connect form state
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [message, setMessage] = useState("");
  const [website, setWebsite] = useState(""); // honeypot
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState("");
  const [submitSuccess, setSubmitSuccess] = useState("");

  useEffect(() => {
    let ticking = false;
    function updateVisibility() {
      ticking = false;
      const y = window.scrollY;
      setVisible((prev) => {
        if (prev && y > 140) return false;
        if (!prev && y <= 60) return true;
        return prev;
      });
    }
    function onScroll() {
      if (!ticking) {
        ticking = true;
        window.requestAnimationFrame(updateVisibility);
      }
    }
    updateVisibility();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  useEffect(() => {
    if (!activeDrawer) return;
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") setActiveDrawer(null);
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [activeDrawer]);

  function openDrawer(kind: Exclude<ActiveDrawer, null>) {
    setSubmitError("");
    setSubmitSuccess("");
    setActiveDrawer(kind);
  }

  async function handleConnectSubmit(e: FormEvent) {
    e.preventDefault();
    setSubmitError("");
    setSubmitSuccess("");
    if (name.trim().length < 2) {
      setSubmitError("Please enter your full name.");
      return;
    }
    if (!email.trim().includes("@")) {
      setSubmitError("Please enter a valid email address.");
      return;
    }
    if (message.trim().length < 5) {
      setSubmitError("Please write a short message (at least 5 characters).");
      return;
    }

    setSubmitting(true);
    try {
      const res = await apiFetch<{ detail: string }>("/accounts/contact-inquiry/", {
        method: "POST",
        auth: false,
        body: JSON.stringify({
          name: name.trim(),
          email: email.trim(),
          message: message.trim(),
          website,
        }),
      });
      setSubmitSuccess(
        res.detail || "Thank you! Your message has been sent to Prime IELTS College."
      );
      setName("");
      setEmail("");
      setMessage("");
    } catch (err) {
      setSubmitError(
        err instanceof ApiError
          ? err.message
          : "Unable to send your inquiry right now. Please call +923091072018."
      );
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <>
      <div
        className={`border-b border-border/70 bg-ink text-white transition-all duration-300 motion-reduce:transition-none overflow-hidden ${
          visible
            ? "max-h-12 opacity-100"
            : "max-h-0 opacity-0 border-b-0 pointer-events-none"
        }`}
      >
        <div className="mx-auto flex h-9 w-full max-w-[1440px] items-center justify-between gap-2 px-3 text-[11px] sm:px-6 sm:text-xs lg:px-8">
          <div className="flex min-w-0 items-center gap-2 sm:gap-3">
            <span className="hidden xs:inline-flex items-center gap-1 truncate font-medium text-slate-200 sm:inline-flex">
              <Globe className="h-3 w-3 shrink-0 text-rose-300" aria-hidden="true" />
              www.primeIELTS.com
            </span>
            <span className="hidden text-white/30 sm:inline" aria-hidden="true">
              |
            </span>
            <a
              href={`tel:${COLLEGE_PHONE}`}
              className="inline-flex items-center gap-1 truncate font-semibold text-white hover:text-rose-200 transition-colors"
            >
              <Phone className="h-3 w-3 shrink-0 text-rose-300" aria-hidden="true" />
              {COLLEGE_PHONE}
            </a>
          </div>

          <div className="flex shrink-0 items-center gap-2 sm:gap-2.5">
            <button
              type="button"
              onClick={() => openDrawer("contact")}
              className="rounded-full px-2.5 py-0.5 font-semibold text-slate-100 transition-colors hover:bg-white/15 hover:text-white"
            >
              Contact
            </button>
            <button
              type="button"
              onClick={() => openDrawer("connect")}
              className="inline-flex items-center gap-1 rounded-full bg-crimson/90 px-2.5 py-0.5 font-semibold text-white transition-colors hover:bg-crimson"
            >
              <Coffee className="h-3 w-3 shrink-0" aria-hidden="true" />
              <span>Let&apos;s Connect</span>
            </button>
          </div>
        </div>
      </div>

      {activeDrawer &&
        typeof document !== "undefined" &&
        createPortal(
          <div
            role="dialog"
            aria-modal="true"
            aria-label={
              activeDrawer === "contact"
                ? "Prime IELTS College Contact Information"
                : "Let's Connect with Prime IELTS College"
            }
            onClick={() => setActiveDrawer(null)}
            className="fixed inset-0 z-[120] flex justify-end bg-black/40 backdrop-blur-md transition-opacity motion-reduce:transition-none"
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className="relative flex h-full w-full max-w-md flex-col justify-between overflow-y-auto bg-surface p-5 sm:p-6 shadow-2xl border-l border-border animate-auth-modal-enter"
            >
              <div>
                <div className="flex items-start justify-between gap-3 border-b border-border pb-3.5">
                  <div>
                    <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-crimson">
                      {activeDrawer === "contact"
                        ? "Campus & Support"
                        : "Quick Inquiry"}
                    </p>
                    <h2 className="mt-0.5 font-serif text-xl font-bold text-ink">
                      {activeDrawer === "contact"
                        ? "Prime IELTS College"
                        : "Let's Connect"}
                    </h2>
                  </div>
                  <button
                    type="button"
                    onClick={() => setActiveDrawer(null)}
                    aria-label="Close drawer"
                    className="flex h-8 w-8 items-center justify-center rounded-full border border-border bg-cream text-ink hover:bg-cream-dark"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>

                {/* Drawer switcher pills */}
                <div className="mt-3.5 flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => openDrawer("contact")}
                    className={`rounded-full px-3.5 py-1 text-xs font-semibold transition-colors ${
                      activeDrawer === "contact"
                        ? "bg-forest text-white"
                        : "border border-border bg-cream text-ink hover:border-forest/40"
                    }`}
                  >
                    Contact Details
                  </button>
                  <button
                    type="button"
                    onClick={() => openDrawer("connect")}
                    className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1 text-xs font-semibold transition-colors ${
                      activeDrawer === "connect"
                        ? "bg-forest text-white"
                        : "border border-border bg-cream text-ink hover:border-forest/40"
                    }`}
                  >
                    <Coffee className="h-3.5 w-3.5" aria-hidden="true" />
                    Let&apos;s Connect
                  </button>
                </div>

                {activeDrawer === "contact" ? (
                  <div className="mt-5 space-y-3.5 text-sm">
                    <div className="rounded-2xl border border-border bg-cream/50 p-3.5">
                      <p className="text-[11px] font-bold uppercase tracking-wider text-muted">
                        Phone / WhatsApp
                      </p>
                      <a
                        href={`tel:${COLLEGE_PHONE}`}
                        className="mt-1 inline-flex items-center gap-2 font-semibold text-ink hover:text-forest"
                      >
                        <Phone className="h-4 w-4 text-forest" />
                        {COLLEGE_PHONE}
                      </a>
                    </div>

                    <div className="rounded-2xl border border-border bg-cream/50 p-3.5">
                      <p className="text-[11px] font-bold uppercase tracking-wider text-muted">
                        Email Address
                      </p>
                      <a
                        href={`mailto:${COLLEGE_EMAIL}`}
                        className="mt-1 inline-flex items-center gap-2 font-semibold text-ink hover:text-forest"
                      >
                        <Mail className="h-4 w-4 text-forest" />
                        {COLLEGE_EMAIL}
                      </a>
                    </div>

                    <div className="rounded-2xl border border-border bg-cream/50 p-3.5">
                      <p className="text-[11px] font-bold uppercase tracking-wider text-muted">
                        Campus Address
                      </p>
                      <p className="mt-1 flex items-start gap-2 text-xs leading-relaxed font-medium text-ink">
                        <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-forest" />
                        {COLLEGE_ADDRESS}
                      </p>
                    </div>

                    <div className="pt-2">
                      <p className="text-[11px] font-bold uppercase tracking-wider text-muted">
                        Connect on Social Media
                      </p>
                      <div className="mt-2 flex flex-wrap items-center gap-2">
                        {[
                          { label: "WhatsApp", href: WHATSAPP_HREF },
                          { label: "Facebook", href: "https://facebook.com" },
                          { label: "Instagram", href: "https://instagram.com" },
                          { label: "YouTube", href: "https://youtube.com" },
                        ].map((s) => (
                          <a
                            key={s.label}
                            href={s.href}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="rounded-full border border-border bg-cream px-3 py-1 text-xs font-semibold text-ink hover:border-forest/40 hover:text-forest"
                          >
                            {s.label}
                          </a>
                        ))}
                      </div>
                    </div>
                  </div>
                ) : (
                  <form onSubmit={handleConnectSubmit} className="mt-5 space-y-3.5">
                    <p className="text-xs leading-relaxed text-muted">
                      Have a question about IELTS, PTE, or admissions? Send us a
                      note and our team will reply directly.
                    </p>

                    {submitError && (
                      <div
                        role="alert"
                        className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-semibold text-rose-800"
                      >
                        {submitError}
                      </div>
                    )}

                    {submitSuccess && (
                      <div
                        role="status"
                        className="flex items-start gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2.5 text-xs font-semibold text-emerald-800"
                      >
                        <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
                        <span>{submitSuccess}</span>
                      </div>
                    )}

                    {/* Honeypot */}
                    <input
                      type="text"
                      tabIndex={-1}
                      autoComplete="off"
                      value={website}
                      onChange={(e) => setWebsite(e.target.value)}
                      className="hidden"
                      aria-hidden="true"
                    />

                    <div>
                      <label className="block text-xs font-semibold text-ink">
                        Your Name *
                      </label>
                      <input
                        type="text"
                        required
                        value={name}
                        onChange={(e) => setName(e.target.value)}
                        placeholder="Enter your name"
                        className="mt-1 w-full rounded-xl border border-border bg-cream/60 px-3 py-2 text-sm text-ink focus:border-forest focus:bg-surface focus:outline-none"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-semibold text-ink">
                        Email Address *
                      </label>
                      <input
                        type="email"
                        required
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        placeholder="you@gmail.com"
                        className="mt-1 w-full rounded-xl border border-border bg-cream/60 px-3 py-2 text-sm text-ink focus:border-forest focus:bg-surface focus:outline-none"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-semibold text-ink">
                        Message / Description *
                      </label>
                      <textarea
                        required
                        rows={4}
                        value={message}
                        onChange={(e) => setMessage(e.target.value)}
                        placeholder="How can we help you?"
                        className="mt-1 w-full rounded-xl border border-border bg-cream/60 px-3 py-2 text-sm text-ink focus:border-forest focus:bg-surface focus:outline-none"
                      />
                    </div>

                    <button
                      type="submit"
                      disabled={submitting}
                      className="inline-flex w-full items-center justify-center gap-2 rounded-full bg-forest px-5 py-2.5 text-sm font-bold text-white shadow-xs hover:bg-forest-dark disabled:opacity-60"
                    >
                      <Send className="h-4 w-4" />
                      {submitting ? "Sending..." : "Send Message"}
                    </button>
                  </form>
                )}
              </div>

              <p className="mt-6 border-t border-border pt-3 text-[11px] text-muted">
                Prime IELTS College • Morning 9:00 AM - 11:00 AM • Evening 4:00 PM - 7:00 PM
              </p>
            </div>
          </div>,
          document.body
        )}
    </>
  );
}
