import type { RequestHandler } from "express";
import type { Env } from "../../config/env.js";
import type { Database } from "../../infrastructure/database.js";
import type { Logger } from "../../infrastructure/logger.js";
import { AppError } from "../../shared/errors.js";
import { requestContext } from "../../shared/request-context.js";
import { recordSecurityEvent } from "../../modules/audit/audit-log.js";
import { requireAuth } from "../../modules/identity/auth-context.js";
import { permissionsFor, type Permission } from "../../modules/identity/permissions.js";
import { findActiveSession, touchSession } from "../../modules/identity/session-store.js";
import { hashSessionToken, isValidCsrfToken, isWellFormedSessionToken } from "../../modules/identity/session-tokens.js";
import { clearSessionCookie, readSessionToken } from "../session-cookie.js";

export interface AuthMiddlewareDeps {
  env: Env;
  db: Database;
  logger: Logger;
}

const SAFE_METHODS = new Set(["GET", "HEAD", "OPTIONS"]);

/** Resolves the session cookie to a staff identity on every request (revocation is immediate). */
export function authenticate({ env, db, logger }: AuthMiddlewareDeps): RequestHandler {
  return async (req, res, next) => {
    const token = readSessionToken(req, env);
    const session = isWellFormedSessionToken(token)
      ? await findActiveSession(db, hashSessionToken(token), env.SESSION_IDLE_MINUTES)
      : null;

    if (!session || session.roles.length === 0) {
      if (token !== undefined) clearSessionCookie(res, env);
      throw new AppError("UNAUTHENTICATED", "Your session has ended. Please sign in again.");
    }
    if (session.needsTouch) {
      await touchSession(db, session.sessionId).catch((error: unknown) =>
        logger.warn({ err: error }, "failed to refresh session activity"),
      );
    }

    req.auth = {
      sessionId: session.sessionId,
      userId: session.userId,
      businessId: session.businessId,
      email: session.email,
      name: session.name,
      roles: session.roles,
      permissions: permissionsFor(session.roles),
      mustChangePassword: session.mustChangePassword,
      absoluteExpiresAt: session.absoluteExpiresAt,
    };
    next();
  };
}

/** Second CSRF layer: unsafe methods must echo the session-bound token in X-CSRF-Token. */
export function requireCsrfToken(env: Env): RequestHandler {
  return (req, _res, next) => {
    if (SAFE_METHODS.has(req.method)) return next();
    const auth = requireAuth(req);
    if (!isValidCsrfToken(env.SESSION_SECRET, auth.sessionId, req.get("x-csrf-token"))) {
      return next(new AppError("CSRF_REJECTED", "Security token is missing or expired. Reload and try again."));
    }
    next();
  };
}

/** Staff on a temporary password may only reach their own account routes until they change it. */
export const requireCurrentPassword: RequestHandler = (req, _res, next) => {
  if (requireAuth(req).mustChangePassword) {
    return next(new AppError("PASSWORD_CHANGE_REQUIRED", "Please change your temporary password to continue."));
  }
  next();
};

/** Permission gate. Denials are audited as security events (standard §10, T18). */
export function requirePermission({ db, logger }: AuthMiddlewareDeps, permission: Permission): RequestHandler {
  return async (req, _res, next) => {
    const auth = requireAuth(req);
    if (auth.permissions.includes(permission)) return next();

    await recordSecurityEvent(db, logger, {
      businessId: auth.businessId,
      actor: { type: "STAFF", id: auth.userId },
      action: "access.denied",
      outcome: "DENIED",
      reason: `MISSING_PERMISSION:${permission}`,
      metadata: { method: req.method, path: req.baseUrl + req.path },
      context: requestContext(req),
    });
    throw new AppError("FORBIDDEN", "You do not have permission to perform this action.");
  };
}
