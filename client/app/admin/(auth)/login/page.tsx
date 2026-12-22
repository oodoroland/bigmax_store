import type { Metadata } from "next";
import { LoginForm } from "@/components/auth/login-form";
import { AuthHeading } from "@/components/auth/auth-heading";

export const metadata: Metadata = { title: "Staff sign in" };

export default function StaffLoginPage() {
  return (
    <>
      <AuthHeading title="Welcome back" subtitle="Sign in to your BigMax staff account." />
      <LoginForm />
    </>
  );
}
