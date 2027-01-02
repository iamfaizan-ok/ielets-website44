import { Navbar } from "@/components/Navbar";
import { RedirectAuthenticatedToDashboard } from "@/context/AuthContext";
import { Hero } from "@/components/Hero";
import { EcosystemMarquee } from "@/components/EcosystemMarquee";
import { ModulesSection } from "@/components/ModulesSection";
import { LearnerReviewsSection } from "@/components/LearnerReviewsSection";
import { PracticeSection } from "@/components/PracticeSection";
import { ChallengeBanner } from "@/components/ChallengeBanner";
import { TestimonialsSection } from "@/components/TestimonialsSection";
import { FaqSection } from "@/components/FaqSection";
import { ResourcesSection } from "@/components/ResourcesSection";
import { CtaFooter } from "@/components/CtaFooter";

export default function HomePage() {
  return (
    <div className="flex min-h-screen flex-col">
      <RedirectAuthenticatedToDashboard />
      <Navbar />
      <main className="flex-1">
        <Hero />
        <ModulesSection />
        <LearnerReviewsSection />
        <div className="site-container pb-3">
          <EcosystemMarquee />
        </div>
        <PracticeSection />
        <ChallengeBanner />
        <TestimonialsSection />
        <FaqSection />
        <ResourcesSection />
      </main>
      <CtaFooter />
    </div>
  );
}
