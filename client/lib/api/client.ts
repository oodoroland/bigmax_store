import { ApiError, type ApiErrorCode } from "@/lib/api/errors";

const DEFAULT_TIMEOUT_MS = 15_000;

export interface ApiRequestOptions {
  method?: "GET" | "POST" | "PATCH" | "DELETE";
  body?: unknown;
  /** Required by the server for state-changing commands; reuse the same key when retrying. */
  idempotencyKey?: string;
  /** Session-bound CSRF token (from the session view) for signed-in state-changing requests. */
  csrfToken?: string;
  signal?: AbortSignal;
  timeoutMs?: number;
  headers?: Record<string, string>;
}

interface ErrorPayload {
  code?: unknown;
  message?: unknown;
  requestId?: unknown;
  details?: unknown;
}

async function toApiError(response: Response): Promise<ApiError> {
  const requestId = response.headers.get("x-request-id");
  const payload = (await response.json().catch(() => ({}))) as ErrorPayload;
  const code = typeof payload.code === "string" ? (payload.code as ApiErrorCode) : "INTERNAL_ERROR";
  const message = typeof payload.message === "string" ? payload.message : "Something went wrong. Please try again.";
  return new ApiError(code, message, response.status, requestId, payload.details);
}

/**
 * Typed JSON client for the BigMax API, called same-origin at /api/v1 (Next.js proxies it), so the
 * HttpOnly session cookie is first-party. Browser-only: server components need an absolute URL.
 * Throws ApiError for every failure so callers handle one error shape.
 * Callers must not send prices or totals: the server owns them.
 */
export async function apiRequest<T>(path: string, options: ApiRequestOptions = {}): Promise<T> {
  const { method = "GET", body, idempotencyKey, csrfToken, signal, timeoutMs = DEFAULT_TIMEOUT_MS, headers = {} } = options;
  const timeout = AbortSignal.timeout(timeoutMs);
  const requestHeaders: Record<string, string> = { Accept: "application/json", ...headers };
  if (body !== undefined) requestHeaders["Content-Type"] = "application/json";
  if (idempotencyKey) requestHeaders["Idempotency-Key"] = idempotencyKey;
  if (csrfToken) requestHeaders["X-CSRF-Token"] = csrfToken;

  let response: Response;
  try {
    response = await fetch(`/api/v1${path}`, {
      method,
      headers: requestHeaders,
      body: body === undefined ? undefined : JSON.stringify(body),
      credentials: "same-origin",
      signal: signal ? AbortSignal.any([signal, timeout]) : timeout,
    });
  } catch (error) {
    if (timeout.aborted) throw new ApiError("TIMEOUT", "The request took too long. Please try again.", 0, null);
    if (signal?.aborted) throw error; // caller cancelled; not an API failure
    throw new ApiError("NETWORK_ERROR", "Unable to reach BigMax. Check your connection and try again.", 0, null);
  }

  if (!response.ok) throw await toApiError(response);
  if (response.status === 204) return undefined as T;
  return (await response.json()) as T;
}
