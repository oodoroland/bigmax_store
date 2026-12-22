import type { Metadata } from "next";
import { AuthHeading } from "@/components/auth/auth-heading";
import { ArrowLeftIcon } from "@/components/icons";
import { TextLink } from "@/components/ui/text-link";

export const metadata: Metadata = { title: "Reset your password" };

/**
 * Self-service reset by email is deferred until a notification provider is chosen (ADR-016).
 * Until then the store owner issues a temporary password from staff management.
 */
export default function ForgotPasswordPage() {
  return (
    <>
      <AuthHeading title="Forgot your password?" subtitle="Your administrator can reset it for you." />
      <ol className="mt-8 list-decimal space-y-2 pl-5 text-body text-ink">
        <li>Contact your administrator.</li>
        <li>They will give you a temporary password.</li>
        <li>Sign in with it. You will then be asked to choose a new password.</li>
      </ol>
      <p className="mt-5 text-body-sm text-ink-muted">
        For your security, BigMax staff never ask for your password by phone or message.
      </p>
      <TextLink href="/admin/login" className="mt-6 text-body-sm">
        <ArrowLeftIcon className="size-5" />
        Back to sign in
      </TextLink>
    </>
  );
}
