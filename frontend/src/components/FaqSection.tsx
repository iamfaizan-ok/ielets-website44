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
    <section id="faq" className="site-container py-4 md:py-5">
      <h2 className="font-serif text-3xl font-semibold tracking-tight text-ink">
        Frequently Asked Questions
      </h2>
      <div className="mt-3 grid gap-2.5 sm:gap-3 md:grid-cols-2">
        {FAQS.map((item) => (
          <div key={item.q} className="rounded-2xl border border-border bg-surface p-3.5 sm:p-4">
            <h3 className="text-base font-semibold text-ink">{item.q}</h3>
            <p className="mt-1.5 text-sm leading-relaxed text-muted">{item.a}</p>
          </div>
        ))}
      </div>
    </section>
  );
}
