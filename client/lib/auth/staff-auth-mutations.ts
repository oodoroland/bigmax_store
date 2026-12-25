"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { changePassword, signIn, signOut } from "@/lib/api/staff-auth";
import { STAFF_SESSION_KEY } from "@/lib/auth/use-staff-session";

/** Signing in starts a new session: drop anything cached from before, then seed the new one. */
export function useSignIn() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: { email: string; password: string }) => signIn(input.email, input.password),
    onSuccess: (session) => {
      queryClient.clear();
      queryClient.setQueryData(STAFF_SESSION_KEY, session);
    },
  });
}

/** The server rotates the session (new CSRF token) on password change; cache the new one. */
export function useChangePassword() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: { csrfToken: string; currentPassword: string; newPassword: string }) =>
      changePassword(input.csrfToken, { currentPassword: input.currentPassword, newPassword: input.newPassword }),
    onSuccess: (session) => queryClient.setQueryData(STAFF_SESSION_KEY, session),
  });
}

/** Sign-out is idempotent server-side, so the caller leaves the page even if the request failed. */
export function useSignOut() {
  return useMutation({ mutationFn: () => signOut() });
}
