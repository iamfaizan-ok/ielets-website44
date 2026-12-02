import type { Metadata } from "next";
import { RequireAuth } from "@/context/AuthContext";
import { Navbar } from "@/components/Navbar";
import { PerformanceDashboard } from "@/components/PerformanceDashboard";
import { Footer } from "@/components/CtaFooter";

export const metadata: Metadata = {
  title: "Performance & Analytics — PRIME IELTS COLLEGE",
  description:
    "Track your personal IELTS band progress, module scores, and practice time.",
};

export default function PerformancePage() {
  return (
    <div className="flex min-h-screen flex-col">
      <Navbar />
      <main className="flex-1 pb-6">
        <RequireAuth>
          <PerformanceDashboard />
        </RequireAuth>
      </main>
      <Footer />
    </div>
  );
}
