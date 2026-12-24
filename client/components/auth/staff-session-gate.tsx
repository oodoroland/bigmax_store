"use client";

import type { ReactNode } from "react";
import { BrandLoader } from "@/components/ui/brand-loader";
import { isAuthRedirectError, useStaffSession } from "@/lib/auth/use-staff-session";

/**
 * For signed-in screens outside the admin shell (change password). Until the browser confirms the
 * session, covers the whole page with the branded loader, so a signed-out visitor never sees the
 * screen before being sent to sign-in. Other failures (network, server) fall through to the
 * children, which show their own error.
 */
export function StaffSessionGate({ children }: { children: ReactNode }) {
  const sessionQuery = useStaffSession();

  if (!sessionQuery.data && (!sessionQuery.isError || isAuthRedirectError(sessionQuery.error))) {
    return (
      <div className="fixed inset-0 z-50 grid place-items-center bg-canvas px-5">
        <BrandLoader label="Loading your account…" />
      </div>
    );
  }

  return children;
}
