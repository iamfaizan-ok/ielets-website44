import { Suspense } from "react";
import type { Metadata } from "next";
import { RequireAuth } from "@/context/AuthContext";
import { Navbar } from "@/components/Navbar";
import { ListeningLibrary } from "@/components/ListeningLibrary";
import { SkillLearningModule } from "@/components/SkillLearningModule";
import { Footer } from "@/components/CtaFooter";
import { LISTENING_MODULE } from "@/data/learningModules";

export const metadata: Metadata = {
  title: "IELTS Listening Tests — Audio & Practice | PRIME IELTS COLLEGE",
  description:
    "Practice all 4 IELTS Listening parts with interactive audio playback, speed control, transcripts, and instant answer checking.",
};

export default function ListeningPage() {
  return (
    <div className="flex min-h-screen flex-col">
      <Navbar />
      <main className="flex-1">
        <RequireAuth>
          <Suspense fallback={null}>
            <ListeningLibrary />
          </Suspense>
          <SkillLearningModule
            module={LISTENING_MODULE}
            eyebrowOverride="More Learn About Listening in IELTS"
            titleOverride="Learn IELTS Listening from Top Teachers"
            showCta={false}
          />
        </RequireAuth>
      </main>
      <Footer />
    </div>
  );
}
