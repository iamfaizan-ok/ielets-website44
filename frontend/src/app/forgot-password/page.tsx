import type { Metadata } from "next";
import { AuthRouteShell } from "@/components/AuthCard";
import HomePage from "@/app/page";

export const metadata: Metadata = {
  title: "Reset Password — PRIME IELTS COLLEGE",
  description: "Reset your PRIME IELTS COLLEGE account password.",
};

export default function ForgotPasswordPage() {
  return (
    <AuthRouteShell mode="forgot-password">
      <HomePage />
    </AuthRouteShell>
  );
}
