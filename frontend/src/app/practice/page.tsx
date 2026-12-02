import type { Metadata } from "next";
import { RequireAuth } from "@/context/AuthContext";
import { Navbar } from "@/components/Navbar";
import { PracticeHub } from "@/components/PracticeHub";
import { Footer } from "@/components/CtaFooter";

export const metadata: Metadata = {
  title: "Practice & Mock Tests Hub — PRIME IELTS COLLEGE",
  description:
    "Browse all 7 IELTS Reading and Writing test series with live category counts, search, and pagination.",
};

export default function PracticePage() {
  return (
    <div className="flex min-h-screen flex-col">
      <Navbar />
      <main className="flex-1">
        <RequireAuth>
          <PracticeHub />
        </RequireAuth>
      </main>
      <Footer />
    </div>
  );
}
