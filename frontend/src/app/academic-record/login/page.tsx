"use client";

import { useEffect } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { AcademicRecordLoginForm } from "@/components/AcademicRecordLoginModal";
import { BrandLogo } from "@/components/Navbar";
import { useAuth } from "@/context/AuthContext";

export default function AcademicRecordLoginPage() {
  const router = useRouter();
  const { user, loading: authLoading, academicScopeOnly } = useAuth();

  useEffect(() => {
    if (!authLoading && user && academicScopeOnly) {
      router.replace("/academic-record");
    }
  }, [authLoading, user, academicScopeOnly, router]);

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
        <AcademicRecordLoginForm />
      </main>
    </div>
  );
}
