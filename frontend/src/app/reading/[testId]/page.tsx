import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { RequireAuth } from "@/context/AuthContext";
import { Navbar } from "@/components/Navbar";
import { ReadingPractice } from "@/components/ReadingPractice";
import { ReadingReport } from "@/components/ReadingReport";
import { Footer } from "@/components/CtaFooter";
import { READING_TESTS } from "@/data/readingTests";

export const metadata: Metadata = {
  title: "Give Reading Test — PRIME IELTS COLLEGE",
  description: "Interactive IELTS Reading passage and instant answer evaluation.",
};

export function generateStaticParams() {
  return READING_TESTS.map((t) => ({ testId: t.id }));
}

export default async function ReadingTestPage({
  params,
}: {
  params: Promise<{ testId: string }>;
}) {
  const { testId } = await params;
  const test = READING_TESTS.find((t) => t.id === testId);
  if (!test) notFound();

  return (
    <div className="flex min-h-screen flex-col">
      <Navbar />
      <main className="flex-1">
        <RequireAuth>
          <ReadingPractice test={test} />
          <ReadingReport />
        </RequireAuth>
      </main>
      <Footer />
    </div>
  );
}
