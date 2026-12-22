import { pino, type Logger } from "pino";
import type { Env } from "../config/env.js";

export type { Logger };

/**
 * Paths that must never reach logs: credentials, session tokens, and customer contact data
 * (Kriwheel Commerce Core §10: no credentials, tokens, bank proof or unnecessary PII in logs).
 */
const REDACT_PATHS = [
  "req.headers.authorization",
  "req.headers.cookie",
  "req.headers['idempotency-key']",
  'res.headers["set-cookie"]',
  "*.password",
  "*.passwordHash",
  "*.token",
  "*.sessionToken",
  "*.phone",
  "*.email",
];

export function createLogger(env: Pick<Env, "LOG_LEVEL" | "NODE_ENV">): Logger {
  return pino({
    level: env.LOG_LEVEL,
    redact: { paths: REDACT_PATHS, censor: "[REDACTED]" },
    base: { service: "bigmax-api" },
    timestamp: pino.stdTimeFunctions.isoTime,
    ...(env.NODE_ENV === "development" && {
      transport: { target: "pino-pretty", options: { singleLine: true } },
    }),
  });
}
