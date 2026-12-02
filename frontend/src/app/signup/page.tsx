import type { Metadata } from "next";
import { AuthCard } from "@/components/AuthCard";

export const metadata: Metadata = {
  title: "Sign Up — PRIME IELTS COLLEGE",
  description: "Create your free PRIME IELTS COLLEGE IELTS learning account.",
};

export default function SignupPage() {
  return <AuthCard mode="signup" />;
}
