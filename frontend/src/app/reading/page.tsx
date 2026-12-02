import { Suspense } from "react";
import type { Metadata } from "next";
import { RequireAuth } from "@/context/AuthContext";
import { Navbar } from "@/components/Navbar";
import { ReadingLibrary } from "@/components/ReadingLibrary";
import { ReadingReport } from "@/components/ReadingReport";
import { SkillLearningModule } from "@/components/SkillLearningModule";
import { Footer } from "@/components/CtaFooter";
import { READING_MODULE } from "@/data/learningModules";

export const metadata: Metadata = {
  title: "IELTS Reading Tests — Books & Practice | PRIME IELTS COLLEGE",
  description:
    "Choose a Cambridge IELTS book, pick an Academic or General Reading test, and track your reading accuracy.",
};

export default function ReadingPage() {
  return (
    <div className="flex min-h-screen flex-col">
      <Navbar />
      <main className="flex-1">
        <RequireAuth>
          <Suspense fallback={null}>
            <ReadingLibrary />
          </Suspense>
          <ReadingReport />
          <SkillLearningModule
            module={READING_MODULE}
            eyebrowOverride="More Learn About Reading in IELTS"
            titleOverride="Learn IELTS Reading from Top Teachers"
            showCta={false}
          />
        </RequireAuth>
      </main>
      <Footer />
    </div>
  );
}
