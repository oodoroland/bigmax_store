"use client";

import { useLayoutEffect, useRef, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { ArrowRightIcon, LockIcon } from "@/components/icons";
import { Button } from "@/components/ui/button";
import { FormAlert } from "@/components/ui/form-alert";
import { PasswordField } from "@/components/ui/password-field";
import { TextField } from "@/components/ui/text-field";
import { TextLink } from "@/components/ui/text-link";
import { toDisplayError, type DisplayError } from "@/lib/api/error-message";
import { useSignIn } from "@/lib/auth/staff-auth-mutations";

type FieldErrors = Partial<Record<"email" | "password", string>>;

// Deliberately loose: the server is the authority; this only catches obvious typos early.
const EMAIL_SHAPE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const MAX_PASSWORD_LENGTH = 128;

function validate(email: string, password: string): FieldErrors {
  const errors: FieldErrors = {};
  if (!email) errors.email = "Enter your email address.";
  else if (!EMAIL_SHAPE.test(email)) errors.email = "Enter a valid email address.";
  if (!password) errors.password = "Enter your password.";
  return errors;
}

export function LoginForm() {
  const router = useRouter();
  const signIn = useSignIn();
  const { reset: resetSignIn } = signIn;
  const formRef = useRef<HTMLFormElement>(null);
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
  const [formError, setFormError] = useState<DisplayError | null>(null);
  // Stay busy after success too, through navigation, so the form cannot be submitted twice.
  const pending = signIn.isPending || signIn.isSuccess;

  // Next.js keeps this page mounted but hidden after navigating away (React Activity). Clear
  // transient state on hide so returning shows a fresh form, not a stuck spinner or old error.
  useLayoutEffect(() => {
    return () => {
      resetSignIn();
      setFieldErrors({});
      setFormError(null);
    };
  }, [resetSignIn]);

  function focusField(name: keyof FieldErrors) {
    formRef.current?.querySelector<HTMLInputElement>(`[name="${name}"]`)?.focus();
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending) return;

    const data = new FormData(event.currentTarget);
    const email = String(data.get("email") ?? "").trim();
    const password = String(data.get("password") ?? "");

    const errors = validate(email, password);
    setFieldErrors(errors);
    setFormError(null);
    if (errors.email || errors.password) {
      focusField(errors.email ? "email" : "password");
      return;
    }

    signIn.mutate(
      { email, password },
      {
        onSuccess: (session) => {
          // Next.js keeps visited routes mounted (hidden), so clear credentials from the DOM now.
          formRef.current?.reset();
          router.replace(session.user.mustChangePassword ? "/admin/change-password" : "/admin");
        },
        onError: (error) => {
          const display = toDisplayError(error);
          setFormError(display);
          setFieldErrors({ email: display.fields.email, password: display.fields.password });
          // Never leave a rejected password in the field; keep the email to save retyping.
          const passwordInput = formRef.current?.querySelector<HTMLInputElement>('[name="password"]');
          if (passwordInput) passwordInput.value = "";
          focusField(display.fields.email ? "email" : "password");
        },
      },
    );
  }

  return (
    <form ref={formRef} onSubmit={handleSubmit} noValidate className="mt-8">
      {formError ? (
        <div className="mb-6">
          <FormAlert message={formError.message} requestId={formError.requestId} />
        </div>
      ) : null}

      <div className="space-y-5">
        <TextField
          id="login-email"
          name="email"
          type="email"
          label="Email address"
          placeholder="Enter your email address"
          autoComplete="username"
          inputMode="email"
          autoCapitalize="none"
          spellCheck={false}
          maxLength={254}
          required
          error={fieldErrors.email}
        />
        <PasswordField
          id="login-password"
          name="password"
          label="Password"
          placeholder="Enter your password"
          autoComplete="current-password"
          maxLength={MAX_PASSWORD_LENGTH}
          required
          error={fieldErrors.password}
        />
      </div>

      <div className="mt-1 flex justify-end">
        <TextLink href="/admin/forgot-password" className="text-body-sm">
          Forgot password?
        </TextLink>
      </div>

      <Button type="submit" size="lg" pending={pending} pendingLabel="Signing in…" className="mt-5 w-full">
        Sign in
        <ArrowRightIcon className="size-5" strokeWidth={2.25} />
      </Button>

      <p className="mt-5 flex items-center justify-center gap-2 text-body-sm text-ink-muted">
        <LockIcon className="size-5" strokeWidth={1.75} />
        Authorized BigMax staff only.
      </p>
    </form>
  );
}
