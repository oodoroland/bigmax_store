import type { QueryClient } from "@tanstack/react-query";

type Destination = "/admin/login" | "/admin/change-password";

// One exit per page. Several requests can fail with 401 at the same moment (each runs the cache's
// error callback), and the URL doesn't change until the next page loads, so the path alone can't
// tell us a redirect has already started.
let leaving = false;

// A page restored from the back/forward cache keeps this module's state; let it redirect again.
if (typeof window !== "undefined") {
  window.addEventListener("pageshow", (event) => {
    if (event.persisted) leaving = false;
  });
}

/**
 * The only way out of the signed-in admin (sign-out, expired session, temporary password).
 * Idempotent: only the first call does anything until the page is replaced.
 *
 * 1. Cancels in-flight requests and clears the query and mutation caches, so no staff data or
 *    queued write survives in memory, even if the navigation is slow or blocked.
 * 2. Full page load instead of router.replace, on purpose: a client-side replace fired while
 *    Next.js is finishing another navigation can be dropped, and a page load also discards the
 *    pages Next.js keeps mounted but hidden (React Activity) with the previous user's data.
 *
 * Already on the destination: nothing to do, and the guard stays open for a later real redirect.
 */
export function leaveSignedInArea(destination: Destination, queryClient: QueryClient): void {
  if (leaving || window.location.pathname === destination) return;
  leaving = true;
  void queryClient.cancelQueries();
  queryClient.clear(); // queries and mutations
  window.location.replace(destination);
}
