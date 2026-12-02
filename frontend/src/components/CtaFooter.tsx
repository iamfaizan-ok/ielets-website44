"use client";

import Link from "next/link";
import { ArrowRight, Check } from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import { BrandLogo } from "./Navbar";

const CTA_PERKS = ["Free modules", "Daily challenges", "Progress tracking"];

export function CtaFooter() {
  return (
    <>
      <section id="get-started" className="site-container pb-16 sm:px-6 lg:px-10 xl:px-12">
        <div className="rounded-3xl bg-forest/85 px-6 py-10 text-white sm:px-12 sm:py-12 flex flex-col gap-8 lg:flex-row lg:items-center lg:justify-between">
          <div className="max-w-xl">
            <p className="text-xs font-semibold uppercase tracking-[0.16em] text-slate-300">
              Get Started
            </p>
            <h2 className="mt-2 font-serif text-3xl font-semibold tracking-tight sm:text-4xl">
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
            <Link
              href="/signup"
              className="inline-flex items-center gap-2 rounded-full bg-white px-6 py-3.5 text-sm font-semibold text-forest shadow-sm transition-colors hover:bg-slate-100"
            >
              Create free account
              <ArrowRight className="h-4 w-4" />
            </Link>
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

const SOCIAL_LINKS = [
  {
    name: "Facebook",
    href: "https://facebook.com",
    path: "M18 2h-3a5 5 0 0 0-5 5v3H7v4h3v8h4v-8h3l1-4h-4V7a1 1 0 0 1 1-1h3z",
  },
  {
    name: "Instagram",
    href: "https://instagram.com",
    path: "M7 2h10a5 5 0 0 1 5 5v10a5 5 0 0 1-5 5H7a5 5 0 0 1-5-5V7a5 5 0 0 1 5-5zm9.5 4.5a1 1 0 1 0 0 2 1 1 0 0 0 0-2zM12 7a5 5 0 1 0 0 10 5 5 0 0 0 0-10z",
  },
  {
    name: "YouTube",
    href: "https://youtube.com",
    path: "M22.54 6.42a2.78 2.78 0 0 0-1.94-2C18.88 4 12 4 12 4s-6.88 0-8.6.46a2.78 2.78 0 0 0-1.94 2A29 29 0 0 0 1 11.75a29 29 0 0 0 .46 5.33A2.78 2.78 0 0 0 3.4 19c1.72.46 8.6.46 8.6.46s6.88 0 8.6-.46a2.78 2.78 0 0 0 1.94-2 29 29 0 0 0 .46-5.25 29 29 0 0 0-.46-5.33zM9.75 15.02V8.48l5.75 3.27-5.75 3.27z",
  },
  {
    name: "LinkedIn",
    href: "https://linkedin.com",
    path: "M16 8a6 6 0 0 1 6 6v7h-4v-7a2 2 0 0 0-4 0v7h-4v-7a6 6 0 0 1 6-6zM2 9h4v12H2zM4 2a2 2 0 1 0 0 4 2 2 0 0 0 0-4z",
  },
  {
    name: "X",
    href: "https://x.com",
    path: "M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z",
  },
  {
    name: "WhatsApp",
    href: "https://wa.me",
    path: "M21 11.5a8.38 8.38 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.38 8.38 0 0 1-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.38 8.38 0 0 1 3.8-.9h.5a8.48 8.48 0 0 1 8 8v.5z",
  },
];

export function Footer() {
  const { user } = useAuth();
  return (
    <footer className="mt-auto border-t border-border/60 bg-white text-ink">
      <div className="site-container py-10 sm:px-6 lg:px-10 xl:px-12">
        <div className="flex flex-col justify-between gap-8 md:flex-row md:items-center">
          {/* Left: Logo & College Name */}
          <div>
            <BrandLogo size="lg" href={user ? "/dashboard" : "/"} />
          </div>

          {/* Right: Social Media Links */}
          <div className="md:text-right">
            <h3 className="text-xs font-bold uppercase tracking-wider text-forest-dark">
              Connect With Us
            </h3>
            <div className="mt-3 flex flex-wrap items-center gap-2.5 md:justify-end">
              {SOCIAL_LINKS.map((item) => (
                <a
                  key={item.name}
                  href={item.href}
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label={item.name}
                  title={item.name}
                  className="flex h-9 w-9 items-center justify-center rounded-full border border-forest/25 bg-[#FDF7F8] text-forest-dark transition-all hover:-translate-y-0.5 hover:border-forest hover:bg-forest hover:text-white"
                >
                  <svg
                    width="15"
                    height="15"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    aria-hidden="true"
                  >
                    <path d={item.path} />
                  </svg>
                </a>
              ))}
            </div>
          </div>
        </div>
      </div>

      <div className="border-t border-forest/15 bg-[#FDF7F8]">
        <div className="site-container flex flex-col items-start justify-between gap-4 py-5 text-xs text-muted sm:flex-row sm:items-center">
          <p>© 2026 PRIME IELTS COLLEGE. All rights reserved.</p>
          <div className="flex flex-wrap items-center gap-4 font-medium">
            <Link href="/#get-started" className="hover:text-forest transition-colors">
              Privacy Policy
            </Link>
            <span aria-hidden="true">·</span>
            <Link href="/#get-started" className="hover:text-forest transition-colors">
              Terms of Service
            </Link>
            <span aria-hidden="true">·</span>
            <Link href="/#get-started" className="hover:text-forest transition-colors">
              Cookie Policy
            </Link>
          </div>
        </div>
      </div>
    </footer>
  );
}
