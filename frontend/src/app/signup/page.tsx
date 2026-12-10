import type { Metadata } from "next";
import { AuthRouteShell } from "@/components/AuthCard";
import HomePage from "@/app/page";

export const metadata: Metadata = {
  title: "Sign Up — PRIME IELTS COLLEGE",
  description: "Create your free PRIME IELTS COLLEGE IELTS learning account.",
};

export default function SignupPage() {
  return (
    <AuthRouteShell mode="signup">
      <HomePage />
    </AuthRouteShell>
  );
}
