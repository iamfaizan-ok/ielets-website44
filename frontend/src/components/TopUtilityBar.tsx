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
              className="rounded-full border border-crimson/80 bg-crimson/10 px-2.5 py-0.5 font-semibold text-white transition-colors hover:border-crimson hover:bg-crimson/25"
            >
              Contact
            </button>
            <button
              type="button"
              onClick={() => openDrawer("connect")}
              className="inline-flex items-center gap-1 rounded-full bg-crimson/90 px-2.5 py-0.5 font-semibold text-white transition-colors hover:bg-crimson"
            >
              <Coffee className="h-3 w-3 shrink-0" aria-hidden="true" />
              <span>Coffee with Me</span>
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
                : "Coffee with Me — Prime IELTS College"
            }
            onClick={() => setActiveDrawer(null)}
            className="fixed inset-0 z-[120] flex items-center justify-center p-4 sm:p-6 bg-black/45 backdrop-blur-md transition-opacity motion-reduce:transition-none"
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className="relative flex w-full max-w-lg max-h-[90vh] flex-col justify-between overflow-y-auto rounded-2xl border border-border bg-surface p-5 sm:p-6 shadow-2xl animate-auth-modal-enter motion-reduce:animate-none"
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
                        : "Coffee with Me"}
                    </h2>
                  </div>
                  <button
                    type="button"
                    onClick={() => setActiveDrawer(null)}
                    aria-label="Close modal"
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
                    Coffee with Me
                  </button>
                </div>

                <div key={activeDrawer} className="animate-page-swap-in motion-reduce:animate-none">
                {activeDrawer === "contact" ? (
                  <div className="mt-4 space-y-3 text-sm">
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
                      <div className="mt-2 flex flex-wrap items-center gap-2.5">
                        <a
                          href={WHATSAPP_HREF}
                          target="_blank"
                          rel="noopener noreferrer"
                          aria-label="WhatsApp"
                          title="WhatsApp"
                          className="flex h-9 w-9 items-center justify-center rounded-full bg-[#25D366] text-white shadow-2xs transition-transform hover:scale-105"
                        >
                          <svg className="h-4.5 w-4.5" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                            <path d="M12.04 2C6.58 2 2.13 6.45 2.13 11.91c0 1.75.46 3.45 1.32 4.95L2.05 22l5.25-1.38c1.45.79 3.08 1.21 4.74 1.21 5.46 0 9.91-4.45 9.91-9.91 0-2.65-1.03-5.14-2.9-7.01A9.816 9.816 0 0 0 12.04 2zm5.81 14.08c-.25.7-1.45 1.34-2.01 1.42-.51.08-1.16.11-1.87-.12-.43-.14-.99-.33-1.7-.64-2.99-1.29-4.94-4.3-5.09-4.5-.15-.2-1.22-1.62-1.22-3.09 0-1.47.77-2.19 1.04-2.49.27-.3.6-.37.8-.37.2 0 .4.01.57.01.18.01.43-.07.67.51.25.6.85 2.07.92 2.22.07.15.12.33.02.53-.1.2-.15.33-.3.5-.15.17-.31.38-.45.51-.15.15-.3.31-.13.61.17.3.76 1.26 1.64 2.04 1.13 1.01 2.08 1.32 2.38 1.47.3.15.48.12.66-.07.18-.2.76-.88.96-1.19.2-.3.4-.25.67-.15.27.1 1.74.82 2.04.97.3.15.5.22.57.35.07.12.07.72-.18 1.42z" />
                          </svg>
                        </a>
                        <a
                          href="https://facebook.com"
                          target="_blank"
                          rel="noopener noreferrer"
                          aria-label="Facebook"
                          title="Facebook"
                          className="flex h-9 w-9 items-center justify-center rounded-full bg-[#1877F2] text-white shadow-2xs transition-transform hover:scale-105"
                        >
                          <svg className="h-4.5 w-4.5" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                            <path d="M13.5 22v-8h2.7l.4-3h-3.1V9.1c0-.9.3-1.5 1.6-1.5h1.6V4.9c-.3 0-1.3-.1-2.4-.1-2.4 0-4 1.4-4 4.1V11H7.5v3h2.8v8h3.2z" />
                          </svg>
                        </a>
                        <a
                          href="https://instagram.com"
                          target="_blank"
                          rel="noopener noreferrer"
                          aria-label="Instagram"
                          title="Instagram"
                          className="flex h-9 w-9 items-center justify-center rounded-full bg-[radial-gradient(circle_at_30%_107%,#fdf497_0%,#fdf497_5%,#fd5949_45%,#d6249f_60%,#285AEB_90%)] text-white shadow-2xs transition-transform hover:scale-105"
                        >
                          <svg className="h-4.5 w-4.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                            <rect x="2" y="2" width="20" height="20" rx="5" ry="5" />
                            <path d="M16 11.37A4 4 0 1 1 12.63 8 4 4 0 0 1 16 11.37z" />
                            <line x1="17.5" y1="6.5" x2="17.51" y2="6.5" />
                          </svg>
                        </a>
                        <a
                          href="https://youtube.com"
                          target="_blank"
                          rel="noopener noreferrer"
                          aria-label="YouTube"
                          title="YouTube"
                          className="flex h-9 w-9 items-center justify-center rounded-full bg-[#FF0000] text-white shadow-2xs transition-transform hover:scale-105"
                        >
                          <svg className="h-4.5 w-4.5" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                            <path d="M10 15l5.19-3L10 9v6zm11.56-7.83c.13.47.22 1.1.28 1.9.07.8.1 1.49.1 2.09L22 12c0 2.19-.16 3.8-.44 4.83-.25.9-.83 1.48-1.73 1.73-.47.13-1.33.22-2.65.28-1.3.07-2.49.1-3.59.1L12 19c-4.19 0-6.8-.16-7.83-.44-.9-.25-1.48-.83-1.73-1.73-.13-.47-.22-1.1-.28-1.9-.07-.8-.1-1.49-.1-2.09L2 12c0-2.19.16-3.8.44-4.83.25-.9.83-1.48 1.73-1.73.47-.13 1.33-.22 2.65-.28 1.3-.07 2.49-.1 3.59-.1L12 5c4.19 0 6.8.16 7.83.44.9.25 1.48.83 1.73 1.73z" />
                          </svg>
                        </a>
                      </div>
                    </div>
                  </div>
                ) : (
                  <form onSubmit={handleConnectSubmit} className="mt-4 space-y-3">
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
