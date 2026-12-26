import { MutationCache, QueryCache, QueryClient } from "@tanstack/react-query";
import { isApiError } from "@/lib/api/errors";

const MAX_QUERY_RETRIES = 2;

/** Only failures that can succeed on a second try: no response, timeout, or a 5xx. Never 4xx. */
function isRetryable(error: unknown): boolean {
  if (!isApiError(error)) return false;
  return error.code === "NETWORK_ERROR" || error.code === "TIMEOUT" || error.status >= 500;
}

export interface AuthRedirects {
  /** Session missing or expired: drop cached staff data and go to sign-in. */
  onUnauthenticated: () => void;
  /** Server says the user still has a temporary password. */
  onPasswordChangeRequired: () => void;
}

/**
 * One client per browser tab. Reads retry transient failures with backoff; writes never retry
 * automatically (they change state, and retrying needs the same idempotency key, which the caller
 * owns). Auth failures from any request go to the redirect callbacks, once per failed request; the
 * callbacks must be idempotent (see lib/auth/leave-signed-in-area.ts).
 */
export function createQueryClient(redirects: AuthRedirects): QueryClient {
  function handleError(error: unknown) {
    if (!isApiError(error)) return;
    if (error.code === "UNAUTHENTICATED") redirects.onUnauthenticated();
    else if (error.code === "PASSWORD_CHANGE_REQUIRED") redirects.onPasswordChangeRequired();
  }

  return new QueryClient({
    queryCache: new QueryCache({ onError: handleError }),
    mutationCache: new MutationCache({ onError: handleError }),
    defaultOptions: {
      queries: {
        // Avoid refetching on every mount; data still refreshes when the tab regains focus.
        staleTime: 30_000,
        retry: (failureCount, error) => failureCount < MAX_QUERY_RETRIES && isRetryable(error),
      },
      // "always": run writes even when the browser reports offline, so they fail fast with
      // NETWORK_ERROR and the form shows it. The default pauses them silently until reconnect.
      mutations: { retry: false, networkMode: "always" },
    },
  });
}
