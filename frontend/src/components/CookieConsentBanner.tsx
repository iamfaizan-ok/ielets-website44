"use client";

import { useEffect, useState } from "react";
import Link from "next/link";

const CONSENT_KEY = "prime_cookie_consent";

export function CookieConsentBanner() {
  const [choice, setChoice] = useState<string | null>("pending");

  useEffect(() => {
    try {
      setChoice(localStorage.getItem(CONSENT_KEY));
    } catch {
      setChoice(null);
    }
  }, []);

  if (choice !== null) return null;

  function saveChoice(value: "accepted" | "essential-only") {
    try {
      localStorage.setItem(CONSENT_KEY, value);
    } catch {
      // ignore storage errors
    }
    setChoice(value);
  }

  return (
    <aside
      role="region"
      aria-label="Cookie consent"
      className="fixed bottom-4 left-4 right-4 z-50 mx-auto max-w-3xl rounded-2xl border border-border bg-surface p-4 shadow-lg sm:flex sm:items-center sm:justify-between sm:gap-4"
    >
      <p className="text-xs leading-relaxed text-ink/90 sm:text-sm">
        We use essential browser storage for login sessions and test drafts.{" "}
        <Link href="/cookies" className="font-semibold text-forest underline hover:text-forest-dark">
          Cookie Policy
        </Link>
        .
      </p>
      <div className="mt-3 flex shrink-0 items-center gap-2 sm:mt-0">
        <button
          type="button"
          onClick={() => saveChoice("essential-only")}
          className="rounded-full border border-border px-3.5 py-1.5 text-xs font-semibold text-ink hover:bg-cream transition-colors"
        >
          Essential Only
        </button>
        <button
          type="button"
          onClick={() => saveChoice("accepted")}
          className="rounded-full bg-forest px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-forest-dark transition-colors"
        >
          Accept All
        </button>
      </div>
    </aside>
  );
}
