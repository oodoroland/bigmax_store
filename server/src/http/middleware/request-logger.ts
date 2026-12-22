import { randomUUID } from "node:crypto";
import type { IncomingMessage } from "node:http";
import type { Request } from "express";
import { pinoHttp } from "pino-http";
import type { Logger } from "../../infrastructure/logger.js";

const SAFE_REQUEST_ID = /^[A-Za-z0-9._-]{8,64}$/;

/**
 * Inbound X-Request-Id is caller-controlled (Next.js forwards client headers as-is), so it is
 * never used as our ID: a caller could reuse another request's ID and muddle audit correlation.
 * A well-formed value is kept only as `upstreamRequestId`, to match against proxy logs.
 */
function upstreamRequestId(req: IncomingMessage): string | undefined {
  const inbound = req.headers["x-request-id"];
  return typeof inbound === "string" && SAFE_REQUEST_ID.test(inbound) ? inbound : undefined;
}

/**
 * Assigns a server-generated correlation ID, echoes it in the response, and logs one line per
 * request with the client IP. `req.ip` honours `trust proxy` (TRUST_PROXY_HOPS), so it is the
 * address our edge proxy saw, not a spoofable header value (see ADR-016).
 */
export function requestLogger(logger: Logger) {
  return pinoHttp({
    logger,
    genReqId: (_req, res) => {
      const id = randomUUID();
      res.setHeader("X-Request-Id", id);
      return id;
    },
    customProps: (req) => {
      // Mounted in Express, so the raw request carries Express's `ip` getter.
      const ip = (req as Request).ip;
      const upstream = upstreamRequestId(req);
      return upstream ? { ip, upstreamRequestId: upstream } : { ip };
    },
    customLogLevel: (_req, res, err) => {
      if (err || res.statusCode >= 500) return "error";
      if (res.statusCode >= 400) return "warn";
      return "info";
    },
    autoLogging: { ignore: (req) => req.url?.startsWith("/health/") ?? false },
    serializers: {
      req: (req: { id: unknown; method: string; url: string }) => ({
        id: req.id,
        method: req.method,
        // Strip query strings: they may carry tokens or search terms we should not retain.
        url: req.url.split("?")[0],
      }),
      res: (res: { statusCode: number }) => ({ statusCode: res.statusCode }),
    },
  });
}
