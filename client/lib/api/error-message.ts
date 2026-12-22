import { isApiError, type ApiErrorCode } from "@/lib/api/errors";

/** Staff-facing wording per error code. Server messages are not shown verbatim. */
const MESSAGES: Partial<Record<ApiErrorCode, string>> = {
  INVALID_CREDENTIALS: "The email or password is incorrect. Check them and try again.",
  RATE_LIMITED: "Too many attempts. Wait a few minutes, then try again.",
  CSRF_REJECTED: "Your session could not be verified. Refresh the page and try again.",
  UNAUTHENTICATED: "Your session has ended. Sign in again.",
  FORBIDDEN: "You do not have access to this.",
  NETWORK_ERROR: "Unable to reach BigMax. Check your connection and try again.",
  TIMEOUT: "The request took too long. Try again.",
  SERVICE_UNAVAILABLE: "BigMax is temporarily unavailable. Try again shortly.",
  VALIDATION_FAILED: "Some fields need attention.",
};

const FALLBACK = "Something went wrong. Try again.";

export interface DisplayError {
  message: string;
  /** Shown for unexpected failures so staff can quote it to support. */
  requestId: string | null;
  fields: Record<string, string>;
}

/** Converts any thrown value into what a form can display. */
export function toDisplayError(error: unknown, overrides: Partial<Record<ApiErrorCode, string>> = {}): DisplayError {
  if (!isApiError(error)) return { message: FALLBACK, requestId: null, fields: {} };

  const fields: Record<string, string> = {};
  for (const issue of error.fieldIssues) fields[issue.path] ??= issue.message;

  const message = overrides[error.code] ?? MESSAGES[error.code] ?? FALLBACK;
  const expected = error.code in MESSAGES || error.code in overrides;
  return { message, requestId: expected ? null : error.requestId, fields };
}
