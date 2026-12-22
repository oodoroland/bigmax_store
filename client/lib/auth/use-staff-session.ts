"use client";

import { useLayoutEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { isApiError } from "@/lib/api/errors";
import { getStaffSession, type StaffSession } from "@/lib/api/staff-auth";

export type SessionState =
  | { status: "loading" }
  | { status: "ready"; session: StaffSession }
  | { status: "error"; error: unknown };

/**
 * Loads the signed-in staff session in the browser. A missing or expired session redirects to
 * sign-in. The API remains the authority on every request; this only drives navigation.
 */
export function useStaffSession(): SessionState {
  const router = useRouter();
  const [state, setState] = useState<SessionState>({ status: "loading" });

  // Layout effect: Next.js keeps visited pages mounted but hidden (React Activity). The cleanup
  // runs on hide and drops the cached session, so the next person to sign in on this browser
  // never sees the previous user's details while the fresh session loads.
  useLayoutEffect(() => {
    const controller = new AbortController();
    getStaffSession(controller.signal)
      .then((session) => setState({ status: "ready", session }))
      .catch((error: unknown) => {
        if (controller.signal.aborted) return;
        if (isApiError(error) && error.code === "UNAUTHENTICATED") {
          router.replace("/admin/login");
          return;
        }
        setState({ status: "error", error });
      });
    return () => {
      controller.abort();
      setState({ status: "loading" });
    };
  }, [router]);

  return state;
}
