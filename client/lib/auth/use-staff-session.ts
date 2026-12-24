"use client";

import { useQuery } from "@tanstack/react-query";
import { isApiError } from "@/lib/api/errors";
import { getStaffSession } from "@/lib/api/staff-auth";

export const STAFF_SESSION_KEY = ["staff-session"] as const;

/**
 * The signed-in staff session, cached per tab. Sign-in and password change write the fresh session
 * straight into the cache; a 401 from any request clears the cache and reloads into sign-in, once
 * (lib/auth/leave-signed-in-area.ts).
 * Refetches when the tab regains focus, so an expired session is noticed on return. No polling:
 * that would keep an idle session alive. The API remains the authority on every request.
 */
export function useStaffSession() {
  return useQuery({
    queryKey: STAFF_SESSION_KEY,
    queryFn: ({ signal }) => getStaffSession(signal),
  });
}

/**
 * True when the session check failed because the visitor must go elsewhere (signed out, or a
 * temporary password). The QueryProvider has already started that full page load, so screens keep
 * their loader up instead of flashing an error or their content.
 */
export function isAuthRedirectError(error: unknown): boolean {
  return isApiError(error) && (error.code === "UNAUTHENTICATED" || error.code === "PASSWORD_CHANGE_REQUIRED");
}
