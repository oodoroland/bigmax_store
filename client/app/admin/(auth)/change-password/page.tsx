import type { Metadata } from "next";
import { AuthHeading } from "@/components/auth/auth-heading";
import { ChangePasswordForm } from "@/components/auth/change-password-form";
import { StaffSessionGate } from "@/components/auth/staff-session-gate";

export const metadata: Metadata = { title: "Choose a new password" };

export default function ChangePasswordPage() {
  return (
    <StaffSessionGate>
      <AuthHeading title="Choose a new password" subtitle="Replace your temporary password to continue." />
      <ChangePasswordForm />
    </StaffSessionGate>
  );
}
