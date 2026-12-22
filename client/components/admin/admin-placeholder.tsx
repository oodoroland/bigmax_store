"use client";

import { useEffect, useLayoutEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { FormAlert } from "@/components/ui/form-alert";
import { toDisplayError } from "@/lib/api/error-message";
import { signOut } from "@/lib/api/staff-auth";
import { useStaffSession } from "@/lib/auth/use-staff-session";

/**
 * Temporary signed-in landing page: proves the sign-in flow end to end until the admin shell
 * mockup is built. Replace with the real dashboard shell.
 */
export function AdminPlaceholder() {
  const router = useRouter();
  const state = useStaffSession();
  const [signingOut, setSigningOut] = useState(false);
  // Reset on hide (React Activity keeps this page mounted) so a later visit is not stuck "signing out".
  useLayoutEffect(() => () => setSigningOut(false), []);
  const mustChangePassword = state.status === "ready" && state.session.user.mustChangePassword;

  useEffect(() => {
    if (mustChangePassword) router.replace("/admin/change-password");
  }, [mustChangePassword, router]);

  async function handleSignOut() {
    setSigningOut(true);
    // Sign-out is idempotent server-side; leave the page even if the request failed.
    await signOut().catch(() => undefined);
    router.replace("/admin/login");
  }

  if (state.status === "error") {
    const display = toDisplayError(state.error);
    return <FormAlert message={display.message} requestId={display.requestId} />;
  }
  if (state.status === "loading" || mustChangePassword) {
    return <p className="text-body-sm text-ink-muted" role="status">Loading your account…</p>;
  }

  const { user } = state.session;
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-h1 text-ink">Hello, {user.name}</h1>
        <p className="mt-2 text-body-sm text-ink-muted">
          Signed in as {user.email} ({user.roles.join(", ").toLowerCase()}).
        </p>
      </div>
      <p className="text-body-sm text-ink-muted">The admin dashboard will appear here once its design is ready.</p>
      <Button variant="secondary" onClick={handleSignOut} pending={signingOut} pendingLabel="Signing out…">
        Sign out
      </Button>
    </div>
  );
}
