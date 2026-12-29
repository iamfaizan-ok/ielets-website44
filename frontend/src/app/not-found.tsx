import Link from "next/link";
import { Navbar } from "@/components/Navbar";
import { Footer } from "@/components/CtaFooter";

export default function NotFoundPage() {
  return (
    <div className="flex min-h-screen flex-col">
      <Navbar />
      <main className="flex-1 site-container flex items-center justify-center py-16">
        <div className="max-w-md rounded-2xl border border-border bg-surface p-8 text-center shadow-xs">
          <p className="text-xs font-semibold uppercase tracking-widest text-forest">404</p>
          <h1 className="mt-2 font-serif text-3xl font-semibold text-ink">Page not found</h1>
          <p className="mt-2 text-sm text-muted">
            The page you are looking for does not exist or may have moved.
          </p>
          <div className="mt-6 flex flex-wrap justify-center gap-3">
            <Link
              href="/"
              className="rounded-full bg-forest px-5 py-2 text-sm font-semibold text-white hover:bg-forest-dark transition-colors"
            >
              Go Home
            </Link>
            <Link
              href="/practice"
              className="rounded-full border border-border px-5 py-2 text-sm font-semibold text-ink hover:bg-cream transition-colors"
            >
              Practice Hub
            </Link>
          </div>
        </div>
      </main>
      <Footer />
    </div>
  );
}
