/** Mirrors the server error catalog (Kriwheel Commerce Core §9) plus client-only failures. */
export type ApiErrorCode =
  | "VALIDATION_FAILED"
  | "UNAUTHENTICATED"
  | "INVALID_CREDENTIALS"
  | "FORBIDDEN"
  | "CSRF_REJECTED"
  | "PASSWORD_CHANGE_REQUIRED"
  | "NOT_FOUND"
  | "ALREADY_EXISTS"
  | "STOCK_UNAVAILABLE"
  | "PRICE_CHANGED"
  | "STATE_CONFLICT"
  | "IDEMPOTENCY_CONFLICT"
  | "VERSION_CONFLICT"
  | "PAYLOAD_TOO_LARGE"
  | "UNSUPPORTED_MEDIA_TYPE"
  | "UNSUPPORTED_OPERATION"
  | "RATE_LIMITED"
  | "INTERNAL_ERROR"
  | "SERVICE_UNAVAILABLE"
  // Client-side only: request never produced a server response.
  | "NETWORK_ERROR"
  | "TIMEOUT";

export interface FieldIssue {
  path: string;
  message: string;
  /** A free alternative the server found, e.g. "smartphones-2" for a taken slug. */
  suggestion?: string;
}

export class ApiError extends Error {
  readonly code: ApiErrorCode;
  readonly status: number;
  readonly requestId: string | null;
  readonly details: unknown;

  constructor(code: ApiErrorCode, message: string, status: number, requestId: string | null, details?: unknown) {
    super(message);
    this.name = "ApiError";
    this.code = code;
    this.status = status;
    this.requestId = requestId;
    this.details = details;
  }

  /** Safe to retry with the same idempotency key (no response, or server says temporary). */
  get isRetryable(): boolean {
    return ["NETWORK_ERROR", "TIMEOUT", "SERVICE_UNAVAILABLE", "RATE_LIMITED"].includes(this.code);
  }

  /** Field-level issues for form display: invalid values, or values already taken. */
  get fieldIssues(): FieldIssue[] {
    const hasFields = this.code === "VALIDATION_FAILED" || this.code === "ALREADY_EXISTS";
    return hasFields && Array.isArray(this.details) ? (this.details as FieldIssue[]) : [];
  }
}

export function isApiError(error: unknown): error is ApiError {
  return error instanceof ApiError;
}
