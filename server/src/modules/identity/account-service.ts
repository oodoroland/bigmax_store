import { AppError } from "../../shared/errors.js";
import type { RequestContext } from "../../shared/request-context.js";
import { recordAudit, recordSecurityEvent } from "../audit/audit-log.js";
import type { AuthContext } from "./auth-context.js";
import { buildSessionView, type AuthDeps, type IssuedSession } from "./auth-service.js";
import { hashPassword, verifyPassword } from "./passwords.js";
import { generateSessionToken, hashSessionToken } from "./session-tokens.js";
import * as sessions from "./session-store.js";

/** Self-service actions for the signed-in staff member. */

/**
 * Changes the password and rotates the session: every existing session (including the current
 * one) is revoked and a fresh session is issued, so a stolen cookie dies with the old password.
 */
export async function changePassword(
  deps: AuthDeps,
  auth: AuthContext,
  input: { currentPassword: string; newPassword: string; context: RequestContext },
): Promise<IssuedSession> {
  const { db, logger, env } = deps;
  const user = await db.user.findUniqueOrThrow({ where: { id: auth.userId }, select: { passwordHash: true } });

  if (!(await verifyPassword(user.passwordHash, input.currentPassword))) {
    await recordSecurityEvent(db, logger, {
      businessId: auth.businessId,
      actor: { type: "STAFF", id: auth.userId },
      action: "auth.password_change",
      outcome: "FAILED",
      reason: "WRONG_CURRENT_PASSWORD",
      context: input.context,
    });
    // 400 rather than 401: the session is still valid; only the field is wrong.
    throw new AppError("VALIDATION_FAILED", "Some fields are invalid.", [
      { path: "currentPassword", message: "Current password is incorrect." },
    ]);
  }
  if (await verifyPassword(user.passwordHash, input.newPassword)) {
    throw new AppError("VALIDATION_FAILED", "Some fields are invalid.", [
      { path: "newPassword", message: "New password must be different from the current password." },
    ]);
  }

  const newHash = await hashPassword(input.newPassword);
  const token = generateSessionToken();
  const session = await db.$transaction(async (tx) => {
    await tx.user.update({
      where: { id: auth.userId },
      data: { passwordHash: newHash, mustChangePassword: false, passwordChangedAt: new Date(), version: { increment: 1 } },
    });
    await sessions.revokeAllUserSessions(tx, auth.userId, "PASSWORD_CHANGED");
    const created = await sessions.createSession(tx, {
      userId: auth.userId,
      businessId: auth.businessId,
      tokenHash: hashSessionToken(token),
      absoluteHours: env.SESSION_ABSOLUTE_HOURS,
      ipAddress: input.context.ipAddress,
      userAgent: input.context.userAgent,
    });
    await recordAudit(tx, {
      businessId: auth.businessId,
      actor: { type: "STAFF", id: auth.userId },
      action: "auth.password_change",
      target: { type: "user", id: auth.userId },
      outcome: "SUCCESS",
      context: input.context,
    });
    return created;
  });

  const view = buildSessionView(env, {
    ...auth,
    sessionId: session.id,
    mustChangePassword: false,
    absoluteExpiresAt: session.absoluteExpiresAt,
  });
  return { token, view };
}

export async function revokeOwnSession(
  deps: AuthDeps,
  auth: AuthContext,
  sessionId: string,
  context: RequestContext,
): Promise<void> {
  await deps.db.$transaction(async (tx) => {
    const revoked = await sessions.revokeUserSession(tx, auth.userId, sessionId, "REVOKED_BY_USER");
    // Same response for "not yours" and "does not exist": no session-id probing.
    if (!revoked) throw new AppError("NOT_FOUND", "Session not found.");
    await recordAudit(tx, {
      businessId: auth.businessId,
      actor: { type: "STAFF", id: auth.userId },
      action: "auth.session_revoke",
      target: { type: "session", id: sessionId },
      outcome: "SUCCESS",
      context,
    });
  });
}
