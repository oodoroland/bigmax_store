import { apiRequest } from "@/lib/api/client";

/** Mirrors the server's StaffSessionView (server/src/modules/identity/auth-context.ts). */
export interface StaffSession {
  user: {
    id: string;
    email: string;
    name: string;
    roles: string[];
    permissions: string[];
    mustChangePassword: boolean;
  };
  /** Echo in X-CSRF-Token on signed-in state-changing requests. Kept in memory only. */
  csrfToken: string;
  session: { absoluteExpiresAt: string; idleTimeoutMinutes: number };
}

export function signIn(email: string, password: string, signal?: AbortSignal): Promise<StaffSession> {
  return apiRequest<StaffSession>("/admin/auth/login", { method: "POST", body: { email, password }, signal });
}

/** Reads the current session (also how a reloaded page recovers its CSRF token). */
export function getStaffSession(signal?: AbortSignal): Promise<StaffSession> {
  return apiRequest<StaffSession>("/admin/me", { signal });
}

export function changePassword(
  csrfToken: string,
  input: { currentPassword: string; newPassword: string },
): Promise<StaffSession> {
  return apiRequest<StaffSession>("/admin/me/password", { method: "POST", body: input, csrfToken });
}

export function signOut(): Promise<void> {
  return apiRequest<void>("/admin/auth/logout", { method: "POST" });
}
