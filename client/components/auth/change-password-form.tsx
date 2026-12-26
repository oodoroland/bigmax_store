"use client";

import { useLayoutEffect, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { ArrowRightIcon } from "@/components/icons";
import { Button } from "@/components/ui/button";
import { FormAlert } from "@/components/ui/form-alert";
import { PasswordField } from "@/components/ui/password-field";
import { toDisplayError, type DisplayError } from "@/lib/api/error-message";
import { useChangePassword } from "@/lib/auth/staff-auth-mutations";
import { useStaffSession } from "@/lib/auth/use-staff-session";

type Field = "currentPassword" | "newPassword" | "confirmPassword";
type FieldErrors = Partial<Record<Field, string>>;

// Mirrors the server rule (server/src/modules/identity/passwords.ts); the server still enforces it.
const MIN_LENGTH = 12;
const MAX_LENGTH = 128;

function validate(current: string, next: string, confirm: string): FieldErrors {
  const errors: FieldErrors = {};
  if (!current) errors.currentPassword = "Enter your current password.";
  if (next.length < MIN_LENGTH) errors.newPassword = `Use at least ${MIN_LENGTH} characters.`;
  else if (next === current) errors.newPassword = "Choose a password different from your current one.";
  if (!errors.newPassword && confirm !== next) errors.confirmPassword = "Passwords do not match.";
  return errors;
}

export function ChangePasswordForm() {
  const router = useRouter();
  const sessionQuery = useStaffSession();
  const changePassword = useChangePassword();
  const { reset: resetChangePassword } = changePassword;
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
  const [formError, setFormError] = useState<DisplayError | null>(null);

  // Next.js keeps this page mounted but hidden after navigating away (React Activity). Clear
  // transient state on hide so returning shows a fresh form, not a stuck spinner or old error.
  useLayoutEffect(() => {
    return () => {
      resetChangePassword();
      setFieldErrors({});
      setFormError(null);
    };
  }, [resetChangePassword]);

  const session = sessionQuery.data;
  // Stay busy after success too, through navigation, so the form cannot be submitted twice.
  const saving = changePassword.isPending || changePassword.isSuccess;

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (saving || !session) return;

    const form = event.currentTarget;
    const data = new FormData(form);
    const currentPassword = String(data.get("currentPassword") ?? "");
    const newPassword = String(data.get("newPassword") ?? "");
    const errors = validate(currentPassword, newPassword, String(data.get("confirmPassword") ?? ""));
    setFieldErrors(errors);
    setFormError(null);
    const firstInvalid = (Object.keys(errors) as Field[])[0];
    if (firstInvalid) {
      form.querySelector<HTMLInputElement>(`[name="${firstInvalid}"]`)?.focus();
      return;
    }

    changePassword.mutate(
      { csrfToken: session.csrfToken, currentPassword, newPassword },
      {
        onSuccess: () => {
          // Next.js keeps visited routes mounted (hidden), so clear passwords from the DOM now.
          form.reset();
          router.replace("/admin");
        },
        onError: (error) => {
          const display = toDisplayError(error);
          setFormError(display);
          setFieldErrors({ currentPassword: display.fields.currentPassword, newPassword: display.fields.newPassword });
        },
      },
    );
  }

  // Only when there is no session at all. A failed background refetch (tab focus) keeps the
  // cached session, so the form and anything typed into it stay put.
  if (sessionQuery.isError && !session) {
    const display = toDisplayError(sessionQuery.error);
    return (
      <div className="mt-8">
        <FormAlert message={display.message} requestId={display.requestId} />
      </div>
    );
  }

  return (
    <form onSubmit={handleSubmit} noValidate className="mt-8">
      {formError ? (
        <div className="mb-6">
          <FormAlert message={formError.message} requestId={formError.requestId} />
        </div>
      ) : null}
      <div className="space-y-5">
        <PasswordField
          id="change-current-password"
          name="currentPassword"
          label="Current password"
          autoComplete="current-password"
          maxLength={MAX_LENGTH}
          required
          error={fieldErrors.currentPassword}
        />
        <PasswordField
          id="change-new-password"
          name="newPassword"
          label="New password"
          placeholder={`At least ${MIN_LENGTH} characters`}
          autoComplete="new-password"
          minLength={MIN_LENGTH}
          maxLength={MAX_LENGTH}
          required
          error={fieldErrors.newPassword}
        />
        <PasswordField
          id="change-confirm-password"
          name="confirmPassword"
          label="Confirm new password"
          autoComplete="new-password"
          maxLength={MAX_LENGTH}
          required
          error={fieldErrors.confirmPassword}
        />
      </div>
      <Button
        type="submit"
        size="lg"
        pending={saving || !session}
        pendingLabel={session ? "Saving…" : "Loading…"}
        className="mt-8 w-full"
      >
        Save password
        <ArrowRightIcon className="size-5" strokeWidth={2.25} />
      </Button>
      <p className="mt-4 text-center text-body-sm text-ink-muted">
        Saving signs you out on your other devices.
      </p>
    </form>
  );
}
