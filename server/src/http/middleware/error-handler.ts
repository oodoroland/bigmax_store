import type { ErrorRequestHandler, RequestHandler } from "express";
import { AppError, type ErrorBody } from "../../shared/errors.js";
import { postgresErrorInfo } from "../../infrastructure/database-errors.js";

interface BodyParserError {
  type: string;
  status: number;
}

function isBodyParserError(error: unknown): error is BodyParserError {
  return typeof error === "object" && error !== null && "type" in error && "status" in error;
}

/** Translates framework-level failures into catalog errors before they reach the handler. */
function toAppError(error: unknown): AppError | null {
  if (error instanceof AppError) return error;
  if (!isBodyParserError(error)) return null;

  switch (error.type) {
    case "entity.parse.failed":
      return new AppError("VALIDATION_FAILED", "Request body is not valid JSON.");
    case "entity.too.large":
      return new AppError("PAYLOAD_TOO_LARGE", "Request body is too large.");
    case "encoding.unsupported":
    case "charset.unsupported":
      return new AppError("UNSUPPORTED_MEDIA_TYPE", "Unsupported request encoding.");
    default:
      return error.status >= 400 && error.status < 500
        ? new AppError("VALIDATION_FAILED", "Request could not be read.")
        : null;
  }
}

export const notFoundHandler: RequestHandler = (_req, _res, next) => {
  next(new AppError("NOT_FOUND", "Resource not found."));
};

/**
 * Single exit point for errors. Known errors return their catalog code; anything else is
 * logged with full detail server-side and returned as a generic 500 (no stack traces/SQL).
 */
export const errorHandler: ErrorRequestHandler = (error: unknown, req, res, _next) => {
  const requestId = typeof req.id === "string" ? req.id : "unknown";
  const appError = toAppError(error);

  if (!appError) {
    // Database errors carry the failing row (emails, password hashes) in their detail.
    // Log only the error class and constraint name for those.
    const database = postgresErrorInfo(error);
    if (database) req.log.error({ database }, "unhandled database error");
    else req.log.error({ err: error }, "unhandled error");
  }

  const failure = appError ?? new AppError("INTERNAL_ERROR", "Something went wrong. Please try again.");
  const body: ErrorBody = { code: failure.code, message: failure.message, requestId };
  if (failure.details !== undefined) body.details = failure.details;

  if (res.headersSent) return;
  res.status(failure.status).json(body);
};
