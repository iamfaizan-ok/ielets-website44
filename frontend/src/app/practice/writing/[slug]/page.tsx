import { Suspense } from "react";
import type { Metadata } from "next";
import { RequireAuth } from "@/context/AuthContext";
import { Navbar } from "@/components/Navbar";
import { DbWritingRunner } from "@/components/DbWritingRunner";
import { Footer } from "@/components/CtaFooter";

export const metadata: Metadata = {
  title: "Writing Test Workspace — PRIME IELTS COLLEGE",
  description: "Timed IELTS Writing Task 1 & Task 2 workspace with sample answer comparison.",
};

async function WritingRunnerLoader({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  return (
    <RequireAuth>
      <DbWritingRunner slug={decodeURIComponent(slug)} />
    </RequireAuth>
  );
}

export default function PracticeWritingTestPage({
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
              Loading writing test...
            </div>
          }
        >
          <WritingRunnerLoader params={params} />
        </Suspense>
      </main>
      <Footer />
    </div>
  );
}
