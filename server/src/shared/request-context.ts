import type { Request } from "express";

/** Who/where a command came from; carried into audit events. */
export interface RequestContext {
  requestId: string;
  ipAddress: string | null;
  userAgent: string | null;
}

const MAX_USER_AGENT = 512;

export function requestContext(req: Request): RequestContext {
  const userAgent = req.get("user-agent");
  return {
    requestId: typeof req.id === "string" ? req.id : "unknown",
    ipAddress: req.ip ?? null,
    userAgent: userAgent ? userAgent.slice(0, MAX_USER_AGENT) : null,
  };
}
