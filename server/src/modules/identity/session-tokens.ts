import { createHash, createHmac, randomBytes, timingSafeEqual } from "node:crypto";

const TOKEN_PATTERN = /^[A-Za-z0-9_-]{43}$/;

/** 256-bit random bearer token; only its hash is persisted. */
export function generateSessionToken(): string {
  return randomBytes(32).toString("base64url");
}

/** Rejects junk before it reaches the database (cheap, avoids hashing arbitrary input). */
export function isWellFormedSessionToken(value: string | undefined): value is string {
  return value !== undefined && TOKEN_PATTERN.test(value);
}

export function hashSessionToken(token: string): Uint8Array<ArrayBuffer> {
  const digest = createHash("sha256").update(token).digest();
  return new Uint8Array(digest);
}

/**
 * CSRF token bound to the session id: HMAC(secret, sessionId). Stateless, unforgeable without
 * the secret, and automatically invalid once the session is replaced.
 */
export function deriveCsrfToken(secret: string, sessionId: string): string {
  return createHmac("sha256", secret).update(`csrf:${sessionId}`).digest("base64url");
}

export function isValidCsrfToken(secret: string, sessionId: string, provided: string | undefined): boolean {
  if (!provided) return false;
  const expected = Buffer.from(deriveCsrfToken(secret, sessionId));
  const actual = Buffer.from(provided);
  return expected.length === actual.length && timingSafeEqual(expected, actual);
}
