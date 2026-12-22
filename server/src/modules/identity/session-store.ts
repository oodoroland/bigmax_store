import type { Prisma, StaffRole, UserStatus } from "../../generated/prisma/client.js";
import type { Database } from "../../infrastructure/database.js";

/**
 * Session persistence. Raw SQL so every expiry comparison uses database time (now()), never
 * the app server clock, which may drift between instances.
 */
type SqlClient = Pick<Prisma.TransactionClient, "$queryRaw" | "$executeRaw">;

export type RevokeReason =
  | "LOGOUT"
  | "LOGOUT_ALL"
  | "REPLACED_BY_LOGIN"
  | "SESSION_LIMIT"
  | "PASSWORD_CHANGED"
  | "PASSWORD_RESET"
  | "ROLES_CHANGED"
  | "ACCOUNT_DISABLED"
  | "REVOKED_BY_USER"
  | "REVOKED_BY_ADMIN";

/** Last-seen writes are throttled to one per minute per session to avoid a write per request. */
const TOUCH_INTERVAL_SECONDS = 60;
/** Expired/revoked sessions older than this are pruned on the user's next login. */
const RETENTION_DAYS = 30;

export interface ActiveSession {
  sessionId: string;
  userId: string;
  businessId: string;
  email: string;
  name: string;
  status: UserStatus;
  mustChangePassword: boolean;
  roles: StaffRole[];
  absoluteExpiresAt: Date;
  needsTouch: boolean;
}

export async function createSession(
  sql: SqlClient,
  input: {
    userId: string;
    businessId: string;
    tokenHash: Uint8Array<ArrayBuffer>;
    absoluteHours: number;
    ipAddress: string | null;
    userAgent: string | null;
  },
): Promise<{ id: string; absoluteExpiresAt: Date }> {
  const rows = await sql.$queryRaw<{ id: string; absoluteExpiresAt: Date }[]>`
    INSERT INTO sessions (token_hash, user_id, business_id, absolute_expires_at, ip_address, user_agent)
    VALUES (${input.tokenHash}, ${input.userId}::uuid, ${input.businessId}::uuid,
            now() + make_interval(hours => ${input.absoluteHours}::int),
            ${input.ipAddress}::inet, ${input.userAgent})
    RETURNING id, absolute_expires_at AS "absoluteExpiresAt"`;
  const row = rows[0];
  if (!row) throw new Error("session insert returned no row");
  return row;
}

/** Resolves a token hash to a usable session: not revoked, not idle/absolute expired, user active. */
export async function findActiveSession(
  db: Database,
  tokenHash: Uint8Array<ArrayBuffer>,
  idleMinutes: number,
): Promise<ActiveSession | null> {
  const rows = await db.$queryRaw<ActiveSession[]>`
    SELECT s.id AS "sessionId", s.user_id AS "userId", s.business_id AS "businessId",
           u.email, u.name, u.status, u.must_change_password AS "mustChangePassword",
           COALESCE((SELECT array_agg(r.role::text ORDER BY r.role)
                     FROM staff_roles r
                     WHERE r.user_id = s.user_id AND r.business_id = s.business_id), '{}') AS roles,
           s.absolute_expires_at AS "absoluteExpiresAt",
           (s.last_seen_at < now() - make_interval(secs => ${TOUCH_INTERVAL_SECONDS}::int)) AS "needsTouch"
    FROM sessions s
    JOIN users u ON u.id = s.user_id
    WHERE s.token_hash = ${tokenHash}
      AND s.revoked_at IS NULL
      AND s.absolute_expires_at > now()
      AND s.last_seen_at > now() - make_interval(mins => ${idleMinutes}::int)
      AND u.status = 'ACTIVE'`;
  return rows[0] ?? null;
}

export async function touchSession(db: Database, sessionId: string): Promise<void> {
  await db.$executeRaw`
    UPDATE sessions SET last_seen_at = now()
    WHERE id = ${sessionId}::uuid AND revoked_at IS NULL
      AND last_seen_at < now() - make_interval(secs => ${TOUCH_INTERVAL_SECONDS}::int)`;
}

/** Revokes the session holding this token, whoever owns it. Returns the revoked session id. */
export async function revokeSessionByToken(
  sql: SqlClient,
  tokenHash: Uint8Array<ArrayBuffer>,
  reason: RevokeReason,
): Promise<{ id: string; userId: string; businessId: string } | null> {
  const rows = await sql.$queryRaw<{ id: string; userId: string; businessId: string }[]>`
    UPDATE sessions SET revoked_at = now(), revoked_reason = ${reason}
    WHERE token_hash = ${tokenHash} AND revoked_at IS NULL
    RETURNING id, user_id AS "userId", business_id AS "businessId"`;
  return rows[0] ?? null;
}

/** Revokes one of the user's own sessions. Scoped by user id so users cannot revoke others'. */
export async function revokeUserSession(
  sql: SqlClient,
  userId: string,
  sessionId: string,
  reason: RevokeReason,
): Promise<boolean> {
  const count = await sql.$executeRaw`
    UPDATE sessions SET revoked_at = now(), revoked_reason = ${reason}
    WHERE id = ${sessionId}::uuid AND user_id = ${userId}::uuid AND revoked_at IS NULL`;
  return count > 0;
}

export async function revokeAllUserSessions(
  sql: SqlClient,
  userId: string,
  reason: RevokeReason,
  exceptSessionId: string | null = null,
): Promise<number> {
  return sql.$executeRaw`
    UPDATE sessions SET revoked_at = now(), revoked_reason = ${reason}
    WHERE user_id = ${userId}::uuid AND revoked_at IS NULL
      AND (${exceptSessionId}::uuid IS NULL OR id <> ${exceptSessionId}::uuid)`;
}

/** Keeps only the newest `max` live sessions; older ones are revoked (oldest device loses). */
export async function enforceSessionLimit(sql: SqlClient, userId: string, max: number): Promise<number> {
  return sql.$executeRaw`
    UPDATE sessions SET revoked_at = now(), revoked_reason = 'SESSION_LIMIT'
    WHERE id IN (
      SELECT id FROM sessions
      WHERE user_id = ${userId}::uuid AND revoked_at IS NULL AND absolute_expires_at > now()
      ORDER BY created_at DESC, id DESC
      OFFSET ${max}::int
    )`;
}

export async function pruneStaleSessions(sql: SqlClient, userId: string): Promise<void> {
  await sql.$executeRaw`
    DELETE FROM sessions
    WHERE user_id = ${userId}::uuid
      AND COALESCE(revoked_at, absolute_expires_at) < now() - make_interval(days => ${RETENTION_DAYS}::int)`;
}

export interface SessionSummary {
  id: string;
  createdAt: Date;
  lastSeenAt: Date;
  absoluteExpiresAt: Date;
  ipAddress: string | null;
  userAgent: string | null;
}

export async function listActiveSessions(db: Database, userId: string, idleMinutes: number): Promise<SessionSummary[]> {
  return db.$queryRaw<SessionSummary[]>`
    SELECT id, created_at AS "createdAt", last_seen_at AS "lastSeenAt",
           absolute_expires_at AS "absoluteExpiresAt", host(ip_address) AS "ipAddress", user_agent AS "userAgent"
    FROM sessions
    WHERE user_id = ${userId}::uuid AND revoked_at IS NULL AND absolute_expires_at > now()
      AND last_seen_at > now() - make_interval(mins => ${idleMinutes}::int)
    ORDER BY created_at DESC`;
}
