import type { Prisma } from "../../generated/prisma/client.js";
import type { Database } from "../../infrastructure/database.js";
import type { Logger } from "../../infrastructure/logger.js";
import type { RequestContext } from "../../shared/request-context.js";

export type AuditActor =
  | { type: "STAFF"; id: string }
  | { type: "SYSTEM"; id?: null }
  | { type: "ANONYMOUS"; id?: null };

export type AuditOutcome = "SUCCESS" | "DENIED" | "FAILED";

export interface AuditEntry {
  businessId: string | null;
  actor: AuditActor;
  action: string;
  target?: { type: string; id: string };
  outcome: AuditOutcome;
  reason?: string;
  /** Previous/new values and other detail. Never include secrets, tokens or password hashes. */
  metadata?: Prisma.InputJsonObject;
  context: RequestContext;
}

type AuditWriter = Pick<Prisma.TransactionClient, "auditEvent">;

function toRow(entry: AuditEntry): Prisma.AuditEventUncheckedCreateInput {
  return {
    businessId: entry.businessId,
    actorType: entry.actor.type,
    actorId: entry.actor.id ?? null,
    action: entry.action,
    targetType: entry.target?.type ?? null,
    targetId: entry.target?.id ?? null,
    outcome: entry.outcome,
    reason: entry.reason ?? null,
    ...(entry.metadata && { metadata: entry.metadata }),
    requestId: entry.context.requestId,
    ipAddress: entry.context.ipAddress,
  };
}

/** Records an audit event inside the caller's transaction (commits with the business change). */
export async function recordAudit(writer: AuditWriter, entry: AuditEntry): Promise<void> {
  await writer.auditEvent.create({ data: toRow(entry) });
}

/**
 * Records a security event outside any business transaction (failed login, denied access).
 * A failure to write must not change the security decision, so errors are logged, not thrown.
 */
export async function recordSecurityEvent(db: Database, logger: Logger, entry: AuditEntry): Promise<void> {
  try {
    await db.auditEvent.create({ data: toRow(entry) });
  } catch (error) {
    logger.error({ err: error, action: entry.action }, "failed to record security audit event");
  }
}
