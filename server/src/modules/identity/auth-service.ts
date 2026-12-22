import type { Env } from "../../config/env.js";
import type { StaffRole } from "../../generated/prisma/client.js";
import type { Database } from "../../infrastructure/database.js";
import type { Logger } from "../../infrastructure/logger.js";
import { AppError } from "../../shared/errors.js";
import type { RequestContext } from "../../shared/request-context.js";
import { recordAudit, recordSecurityEvent } from "../audit/audit-log.js";
import type { AuthContext, StaffSessionView } from "./auth-context.js";
import { hashPassword, passwordNeedsRehash, verifyAgainstDummy, verifyPassword } from "./passwords.js";
import { permissionsFor } from "./permissions.js";
import { deriveCsrfToken, generateSessionToken, hashSessionToken } from "./session-tokens.js";
import * as sessions from "./session-store.js";

export const MAX_FAILED_LOGINS = 5;
export const LOCKOUT_MINUTES = 15;

const INVALID_CREDENTIALS = "Invalid email or password.";

export interface AuthDeps {
  db: Database;
  logger: Logger;
  env: Env;
}

interface LoginCandidate {
  id: string;
  email: string;
  name: string;
  passwordHash: string;
  status: "ACTIVE" | "DISABLED";
  mustChangePassword: boolean;
  isLocked: boolean;
}

export interface IssuedSession {
  token: string;
  view: StaffSessionView;
}

export function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}

export function buildSessionView(env: Env, auth: Omit<AuthContext, "permissions">): StaffSessionView {
  return {
    user: {
      id: auth.userId,
      email: auth.email,
      name: auth.name,
      roles: auth.roles,
      permissions: permissionsFor(auth.roles),
      mustChangePassword: auth.mustChangePassword,
    },
    csrfToken: deriveCsrfToken(env.SESSION_SECRET, auth.sessionId),
    session: { absoluteExpiresAt: auth.absoluteExpiresAt.toISOString(), idleTimeoutMinutes: env.SESSION_IDLE_MINUTES },
  };
}

async function findLoginCandidate(db: Database, email: string): Promise<LoginCandidate | null> {
  const rows = await db.$queryRaw<LoginCandidate[]>`
    SELECT id, email, name, password_hash AS "passwordHash", status::text AS status,
           must_change_password AS "mustChangePassword",
           (locked_until IS NOT NULL AND locked_until > now()) AS "isLocked"
    FROM users WHERE email = ${email}`;
  return rows[0] ?? null;
}

/** Atomic increment: concurrent wrong guesses cannot slip past the lockout threshold. */
async function recordFailedLogin(db: Database, userId: string): Promise<void> {
  await db.$executeRaw`
    UPDATE users SET
      failed_login_count = failed_login_count + 1,
      locked_until = CASE WHEN failed_login_count + 1 >= ${MAX_FAILED_LOGINS}::int
                          THEN now() + make_interval(mins => ${LOCKOUT_MINUTES}::int)
                          ELSE locked_until END
    WHERE id = ${userId}::uuid`;
}

export async function login(
  deps: AuthDeps,
  input: { email: string; password: string; existingToken: string | null; context: RequestContext },
): Promise<IssuedSession> {
  const { db, logger, env } = deps;
  const email = normalizeEmail(input.email);
  const candidate = await findLoginCandidate(db, email);
  
  const fail = async (reason: string, userId: string | null): Promise<never> => {
    await recordSecurityEvent(db, logger, {
      businessId: null,
      actor: userId ? { type: "STAFF", id: userId } : { type: "ANONYMOUS" },
      action: "auth.login",
      outcome: "FAILED",
      reason,
      context: input.context,
    });
    throw new AppError("INVALID_CREDENTIALS", INVALID_CREDENTIALS);
  };

  if (!candidate) {
    await verifyAgainstDummy(input.password);
    return fail("UNKNOWN_EMAIL", null);
  }

  // Always verify first so locked/disabled accounts take the same time as valid ones.
  const passwordOk = await verifyPassword(candidate.passwordHash, input.password);
  if (candidate.isLocked) return fail("ACCOUNT_LOCKED", candidate.id);
  if (!passwordOk) {
    await recordFailedLogin(db, candidate.id);
    return fail("WRONG_PASSWORD", candidate.id);
  }
  if (candidate.status !== "ACTIVE") return fail("ACCOUNT_DISABLED", candidate.id);

  const roleRows = await db.staffRoleAssignment.findMany({
    where: { userId: candidate.id },
    select: { businessId: true, role: true },
    orderBy: { role: "asc" },
  });
  const businessId = roleRows[0]?.businessId;
  if (!businessId) return fail("NO_ROLES", candidate.id);
  const roles: StaffRole[] = roleRows.filter((row) => row.businessId === businessId).map((row) => row.role);
  const newHash = passwordNeedsRehash(candidate.passwordHash) ? await hashPassword(input.password) : null;

  const token = generateSessionToken();
  const session = await db.$transaction(async (tx) => {
    if (input.existingToken) {
      // Session fixation defense: a pre-existing session cookie never survives a login.
      await sessions.revokeSessionByToken(tx, hashSessionToken(input.existingToken), "REPLACED_BY_LOGIN");
    }
    await tx.$executeRaw`
      UPDATE users SET failed_login_count = 0, locked_until = NULL, last_login_at = now(),
                       password_hash = COALESCE(${newHash}, password_hash)
      WHERE id = ${candidate.id}::uuid`;
    const created = await sessions.createSession(tx, {
      userId: candidate.id,
      businessId,
      tokenHash: hashSessionToken(token),
      absoluteHours: env.SESSION_ABSOLUTE_HOURS,
      ipAddress: input.context.ipAddress,
      userAgent: input.context.userAgent,
    });
    await sessions.enforceSessionLimit(tx, candidate.id, env.MAX_SESSIONS_PER_USER);
    await sessions.pruneStaleSessions(tx, candidate.id);
    await recordAudit(tx, {
      businessId,
      actor: { type: "STAFF", id: candidate.id },
      action: "auth.login",
      target: { type: "session", id: created.id },
      outcome: "SUCCESS",
      context: input.context,
    });
    return created;
  });

  const view = buildSessionView(env, {
    sessionId: session.id,
    userId: candidate.id,
    businessId,
    email: candidate.email,
    name: candidate.name,
    roles,
    mustChangePassword: candidate.mustChangePassword,
    absoluteExpiresAt: session.absoluteExpiresAt,
  });
  return { token, view };
}

/** Idempotent: logging out with an unknown or already revoked token is a no-op. */
export async function logout(deps: AuthDeps, token: string, context: RequestContext): Promise<void> {
  await deps.db.$transaction(async (tx) => {
    const revoked = await sessions.revokeSessionByToken(tx, hashSessionToken(token), "LOGOUT");
    if (!revoked) return;
    await recordAudit(tx, {
      businessId: revoked.businessId,
      actor: { type: "STAFF", id: revoked.userId },
      action: "auth.logout",
      target: { type: "session", id: revoked.id },
      outcome: "SUCCESS",
      context,
    });
  });
}

export async function logoutAll(deps: AuthDeps, auth: AuthContext, context: RequestContext): Promise<number> {
  return deps.db.$transaction(async (tx) => {
    const count = await sessions.revokeAllUserSessions(tx, auth.userId, "LOGOUT_ALL");
    await recordAudit(tx, {
      businessId: auth.businessId,
      actor: { type: "STAFF", id: auth.userId },
      action: "auth.logout_all",
      target: { type: "user", id: auth.userId },
      outcome: "SUCCESS",
      metadata: { revokedSessions: count },
      context,
    });
    return count;
  });
}
