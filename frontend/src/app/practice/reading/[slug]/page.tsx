import { Suspense } from "react";
import type { Metadata } from "next";
import { RequireAuth } from "@/context/AuthContext";
import { Navbar } from "@/components/Navbar";
import { DbReadingRunner } from "@/components/DbReadingRunner";
import { Footer } from "@/components/CtaFooter";

export const metadata: Metadata = {
  title: "Reading Test Workspace — PRIME IELTS COLLEGE",
  description: "Timed 3-passage IELTS Reading test workspace with instant band scoring.",
};

async function ReadingRunnerLoader({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  return (
    <RequireAuth>
      <DbReadingRunner slug={decodeURIComponent(slug)} />
    </RequireAuth>
  );
}

export default function PracticeReadingTestPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  return (
    <div className="flex min-h-screen flex-col">
      <Suspense fallback={<div className="h-16 border-b border-border bg-cream" />}>
        <Navbar />
      </Suspense>
      <main className="flex-1">
        <Suspense
          fallback={
            <div className="flex min-h-[50vh] items-center justify-center text-sm text-muted">
              Loading reading test...
            </div>
          }
        >
          <ReadingRunnerLoader params={params} />
        </Suspense>
      </main>
      <Footer />
    </div>
  );
}
