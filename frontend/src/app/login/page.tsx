import type { Metadata } from "next";
import { AuthRouteShell } from "@/components/AuthCard";
import HomePage from "@/app/page";

export const metadata: Metadata = {
  title: "Log In — PRIME IELTS COLLEGE",
  description: "Log in to your PRIME IELTS COLLEGE IELTS learning account.",
};

export default function LoginPage() {
  return (
    <AuthRouteShell mode="login">
      <HomePage />
    </AuthRouteShell>
  );
}
