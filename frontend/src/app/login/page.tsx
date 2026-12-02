import type { Metadata } from "next";
import { AuthCard } from "@/components/AuthCard";

export const metadata: Metadata = {
  title: "Log In — PRIME IELTS COLLEGE",
  description: "Log in to your PRIME IELTS COLLEGE IELTS learning account.",
};

export default function LoginPage() {
  return <AuthCard mode="login" />;
}
