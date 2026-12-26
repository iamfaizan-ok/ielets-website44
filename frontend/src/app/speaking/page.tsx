import { Suspense } from "react";
import type { Metadata } from "next";
import { RequireAuth } from "@/context/AuthContext";
import { Navbar } from "@/components/Navbar";
import { SpeakingLibrary } from "@/components/SpeakingLibrary";
import { SkillLearningModule } from "@/components/SkillLearningModule";
import { Footer } from "@/components/CtaFooter";
import { SPEAKING_MODULE } from "@/data/learningModules";

export const metadata: Metadata = {
  title: "IELTS Speaking Practice — Cue Cards & Studio | PRIME IELTS COLLEGE",
  description:
    "Practice IELTS Speaking Part 1, Part 2 Cue Cards, and Part 3 discussions with live microphone recording and prep timers.",
};

export default function SpeakingPage() {
  return (
    <div className="flex min-h-screen flex-col">
      <Navbar />
      <main className="flex-1">
        <RequireAuth>
          <Suspense fallback={null}>
            <SpeakingLibrary />
          </Suspense>
          <SkillLearningModule
            module={SPEAKING_MODULE}
            eyebrowOverride="More Learn About Speaking in IELTS"
            titleOverride="Learn IELTS Speaking from Top Teachers"
            showCta={false}
          />
        </RequireAuth>
      </main>
      <Footer />
    </div>
  );
}
