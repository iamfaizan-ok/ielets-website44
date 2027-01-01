"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { ArrowRight, Check, Lock } from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import { BrandLogo } from "./Navbar";

const CTA_PERKS = ["Free modules", "Daily challenges", "Progress tracking"];

export function CtaFooter() {
  const { openAuthModal } = useAuth();
  return (
    <>
      <section id="get-started" className="site-container pb-14">
        <div className="rounded-3xl bg-forest/85 px-6 py-9 text-white sm:px-10 sm:py-10 flex flex-col gap-6 lg:flex-row lg:items-center lg:justify-between">
          <div className="max-w-xl">
            <p className="text-xs font-semibold uppercase tracking-[0.16em] text-slate-300">
              Get Started
            </p>
            <h2 className="mt-2 font-serif text-2xl font-semibold tracking-tight sm:text-3xl">
              Give your ambition a little more.
            </h2>
            <p className="mt-3 text-sm text-slate-200 sm:text-base">
              Start with PRIME IELTS COLLEGE today. No credit card required.
            </p>
            <ul className="mt-5 flex flex-wrap gap-x-6 gap-y-2 text-xs text-slate-200 sm:text-sm">
              {CTA_PERKS.map((perk) => (
                <li key={perk} className="inline-flex items-center gap-2">
                  <span className="flex h-4 w-4 items-center justify-center rounded-full bg-white/15 text-white">
                    <Check className="h-3 w-3" />
                  </span>
                  {perk}
                </li>
              ))}
            </ul>
          </div>

          <div className="flex flex-col items-start lg:items-end gap-2.5 shrink-0">
            <button
              type="button"
              onClick={() => openAuthModal("signup")}
              className="inline-flex h-11 items-center gap-2 rounded-full bg-white px-5 text-[15px] font-semibold text-forest shadow-sm transition-colors hover:bg-slate-100"
            >
              Create free account
              <ArrowRight className="h-[18px] w-[18px]" />
            </button>
            <span className="text-xs text-slate-300">
              Free forever plan. Upgrade anytime.
            </span>
          </div>
        </div>
      </section>

      <Footer />
    </>
  );
}

const WHATSAPP_HREF =
  process.env.NEXT_PUBLIC_WHATSAPP_URL || "https://wa.me";

const SOCIAL_LINKS = [
  {
    name: "Facebook",
    href: "https://facebook.com",
    shapeClass: "rounded-full bg-[#1877F2] text-white",
    icon: (
      <svg className="h-4.5 w-4.5" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
        <path d="M15.12 5.32H17V2.14A26.11 26.11 0 0 0 14.26 2c-2.72 0-4.58 1.66-4.58 4.7v2.62H6.61v3.56h3.07V22h3.68v-9.12h3.06l.46-3.56h-3.52V7.05c0-1.05.29-1.73 1.76-1.73z" />
      </svg>
    ),
  },
  {
    name: "Instagram",
    href: "https://instagram.com",
    shapeClass:
      "rounded-xl text-white bg-[radial-gradient(circle_at_30%_107%,#fdf497_0%,#fdf497_5%,#fd5949_45%,#d6249f_60%,#285AEB_90%)]",
    icon: (
      <svg
        className="h-4.5 w-4.5"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
      >
        <rect x="2" y="2" width="20" height="20" rx="5" ry="5" />
        <path d="M16 11.37A4 4 0 1 1 12.63 8 4 4 0 0 1 16 11.37z" />
        <line x1="17.5" y1="6.5" x2="17.51" y2="6.5" />
      </svg>
    ),
  },
  {
    name: "YouTube",
    href: "https://youtube.com",
    shapeClass: "rounded-xl bg-[#FF0000] text-white",
    icon: (
      <svg className="h-4.5 w-4.5" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
        <path d="M10 15l5.19-3L10 9v6zm11.56-7.83c.13.47.22 1.1.28 1.9.07.8.1 1.49.1 2.09L22 12c0 2.19-.16 3.8-.44 4.83-.25.9-.83 1.48-1.73 1.73-.47.13-1.33.22-2.65.28-1.3.07-2.49.1-3.59.1L12 19c-4.19 0-6.8-.16-7.83-.44-.9-.25-1.48-.83-1.73-1.73-.13-.47-.22-1.1-.28-1.9-.07-.8-.1-1.49-.1-2.09L2 12c0-2.19.16-3.8.44-4.83.25-.9.83-1.48 1.73-1.73.47-.13 1.33-.22 2.65-.28 1.3-.07 2.49-.1 3.59-.1L12 5c4.19 0 6.8.16 7.83.44.9.25 1.48.83 1.73 1.73z" />
      </svg>
    ),
  },
  {
    name: "LinkedIn",
    href: "https://linkedin.com",
    shapeClass: "rounded-lg bg-[#0A66C2] text-white",
    icon: (
      <svg className="h-4 w-4" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
        <path d="M6.94 5a2 2 0 1 1-4-.002 2 2 0 0 1 4 .002zM7 8.48H3V21h4V8.48zm6.32 0H9.34V21h3.94v-6.57c0-3.66 4.77-4 4.77 0V21H22v-7.93c0-6.17-7.06-5.94-8.72-2.91l.04-1.68z" />
      </svg>
    ),
  },
  {
    name: "X",
    href: "https://x.com",
    shapeClass: "rounded-lg bg-[#0F172A] text-white",
    icon: (
      <svg className="h-4 w-4" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
        <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z" />
      </svg>
    ),
  },
  {
    name: "WhatsApp",
    href: WHATSAPP_HREF,
    shapeClass: "rounded-full bg-[#25D366] text-white",
    icon: (
      <svg className="h-4.5 w-4.5" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
        <path d="M12.04 2C6.58 2 2.13 6.45 2.13 11.91c0 1.75.46 3.45 1.32 4.95L2.05 22l5.25-1.38c1.45.79 3.08 1.21 4.74 1.21 5.46 0 9.91-4.45 9.91-9.91 0-2.65-1.03-5.14-2.9-7.01A9.816 9.816 0 0 0 12.04 2zm5.81 14.08c-.25.7-1.45 1.34-2.01 1.42-.51.08-1.16.11-1.87-.12-.43-.14-.99-.33-1.7-.64-2.99-1.29-4.94-4.3-5.09-4.5-.15-.2-1.22-1.62-1.22-3.09 0-1.47.77-2.19 1.04-2.49.27-.3.6-.37.8-.37.2 0 .4.01.57.01.18.01.43-.07.67.51.25.6.85 2.07.92 2.22.07.15.12.33.02.53-.1.2-.15.33-.3.5-.15.17-.31.38-.45.51-.15.15-.3.31-.13.61.17.3.76 1.26 1.64 2.04 1.13 1.01 2.08 1.32 2.38 1.47.3.15.48.12.66-.07.18-.2.76-.88.96-1.19.2-.3.4-.25.67-.15.27.1 1.74.82 2.04.97.3.15.5.22.57.35.07.12.07.72-.18 1.42z" />
      </svg>
    ),
  },
];

const ADMIN_LOGIN_URL = (process.env.NEXT_PUBLIC_ADMIN_URL || "").trim();

function getAdminLoginHref(): string {
  if (ADMIN_LOGIN_URL) return ADMIN_LOGIN_URL;
  if (typeof window !== "undefined") {
    const host = window.location.hostname;
    if (
      host === "localhost" ||
      host === "127.0.0.1" ||
      /^(192\.168\.|10\.|172\.(1[6-9]|2\d|3[01])\.)/.test(host)
    ) {
      return `http://${host}:5174`;
    }
  }
  return "http://localhost:5174";
}

export function Footer() {
  const { user } = useAuth();
  const pathname = usePathname();
  const isGeneralPage = pathname === "/";

  return (
    <footer className="mt-auto border-t border-border/60 bg-white text-ink">
      <div className="site-container py-8">
        <div className="flex flex-col justify-between gap-6 md:flex-row md:items-center">
          {/* Left: Logo & College Name */}
          <div className="flex flex-col items-start gap-2">
            <BrandLogo href={user ? "/dashboard" : "/"} />
            {isGeneralPage && (
              <a
                href={getAdminLoginHref()}
                target="_blank"
                rel="noopener noreferrer"
                aria-label="Admin Portal Login"
                className="inline-flex items-center gap-1.5 rounded-md border border-transparent px-2 py-0.5 text-[11px] font-medium text-slate-400/75 transition-colors hover:border-slate-200/80 hover:bg-slate-50 hover:text-slate-600 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-slate-300"
              >
                <Lock className="h-3 w-3 opacity-70" aria-hidden="true" />
                <span>Admin</span>
              </a>
            )}
          </div>

          {/* Right: Social Media Links */}
          <div className="md:text-right">
            <h3 className="text-xs font-bold uppercase tracking-wider text-forest-dark sm:text-[13px]">
              Connect &amp; Follow Us
            </h3>
            <div className="mt-2.5 flex flex-wrap items-center gap-2 md:justify-end">
              {SOCIAL_LINKS.map((item) => (
                <a
                  key={item.name}
                  href={item.href}
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label={item.name}
                  title={item.name}
                  className={`flex h-9 w-9 items-center justify-center shadow-xs transition-all hover:-translate-y-0.5 hover:shadow-md ${item.shapeClass}`}
                >
                  {item.icon}
                </a>
              ))}
            </div>
          </div>
        </div>
      </div>

      <div className="border-t border-forest/15 bg-[#FDF7F8]">
        <div className="site-container flex flex-col items-start justify-between gap-3 py-4 text-xs text-muted sm:flex-row sm:items-center sm:text-[13px]">
          <div>
            <p>© 2026 PRIME IELTS COLLEGE. All rights reserved.</p>
            <p className="mt-0.5 text-[11px] text-muted/90">
              Academy Support &amp; Data Requests: [Contact Email / Address — Review Required]
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-4 font-medium">
            <Link href="/privacy" className="hover:text-forest transition-colors">
              Privacy Policy
            </Link>
            <span aria-hidden="true">·</span>
            <Link href="/terms" className="hover:text-forest transition-colors">
              Terms of Service
            </Link>
            <span aria-hidden="true">·</span>
            <Link href="/refund" className="hover:text-forest transition-colors">
              Refund Policy
            </Link>
            <span aria-hidden="true">·</span>
            <Link href="/cookies" className="hover:text-forest transition-colors">
              Cookie Policy
            </Link>
          </div>
        </div>
      </div>
    </footer>
  );
}
