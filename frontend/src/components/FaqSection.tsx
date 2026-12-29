const FAQS = [
  {
    q: "How do I sign in to PRIME IELTS COLLEGE?",
    a: "Sign up with your email, verify the 4-digit OTP code, and use your assigned 4-digit Student ID and password once approved by academy administration.",
  },
  {
    q: "Are AI Writing and Reading scores official IELTS results?",
    a: "No. Automated scores and AI feedback are study estimates for practice only and do not replace official IELTS test results.",
  },
  {
    q: "Which IELTS modules can I practice here?",
    a: "You can practice Reading, Writing (Task 1 & Task 2), Listening, and Speaking cue cards with built-in timers and progress tracking.",
  },
  {
    q: "How can I request account or data deletion?",
    a: "See our Privacy Policy page for instructions on contacting academy administration to review or delete your data.",
  },
];

export function FaqSection() {
  return (
    <section id="faq" className="site-container py-12 sm:px-6 lg:px-10 xl:px-12">
      <h2 className="font-serif text-3xl font-semibold tracking-tight text-ink">
        Frequently Asked Questions
      </h2>
      <div className="mt-6 grid gap-4 md:grid-cols-2">
        {FAQS.map((item) => (
          <div key={item.q} className="rounded-2xl border border-border bg-surface p-5">
            <h3 className="text-base font-semibold text-ink">{item.q}</h3>
            <p className="mt-2 text-sm leading-relaxed text-muted">{item.a}</p>
          </div>
        ))}
      </div>
    </section>
  );
}
