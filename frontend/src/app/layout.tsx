import type { Metadata } from "next";
import { Lora, Plus_Jakarta_Sans } from "next/font/google";
import { AuthProvider } from "@/context/AuthContext";
import { AuthModalHost } from "@/components/AuthCard";
import { CookieConsentBanner } from "@/components/CookieConsentBanner";
import { GlobalLoadingHost } from "@/components/BrandLoadingOverlay";
import { PageMascotHost } from "@/components/PageMascotHost";
import { PageSwapTransition } from "@/components/PageSwapTransition";
import "./globals.css";

const lora = Lora({
  variable: "--font-serif",
  subsets: ["latin"],
  weight: ["500", "600", "700"],
});

const jakarta = Plus_Jakarta_Sans({
  variable: "--font-sans",
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
});

const siteUrl = (
  process.env.NEXT_PUBLIC_SITE_URL || "https://ielets-website44.vercel.app"
).replace(/\/+$/, "");

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: "PRIME IELTS COLLEGE — From Prep to Perfect",
  description:
    "Train your English skills, build daily study habits, and feel ready for IELTS with PRIME IELTS COLLEGE.",
  icons: {
    icon: [
      { url: "/favicon.ico", sizes: "any" },
      { url: "/icon.png", type: "image/png", sizes: "512x512" },
    ],
    shortcut: "/favicon.ico",
    apple: [{ url: "/apple-icon.png", sizes: "180x180", type: "image/png" }],
  },
  openGraph: {
    title: "PRIME IELTS COLLEGE — From Prep to Perfect",
    description:
      "Structured IELTS Reading, Writing, Listening, and Speaking practice with progress tracking.",
    type: "website",
    siteName: "PRIME IELTS COLLEGE",
  },
  twitter: {
    card: "summary_large_image",
    title: "PRIME IELTS COLLEGE — From Prep to Perfect",
    description:
      "Structured IELTS Reading, Writing, Listening, and Speaking practice with progress tracking.",
  },
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      className={`${lora.variable} ${jakarta.variable} h-full scroll-smooth antialiased`}
    >
      <body className="min-h-full bg-cream text-ink font-sans flex flex-col">
        <AuthProvider>
          <PageSwapTransition>{children}</PageSwapTransition>
          <AuthModalHost />
          <GlobalLoadingHost />
          <PageMascotHost />
          <CookieConsentBanner />
        </AuthProvider>
      </body>
    </html>
  );
}
