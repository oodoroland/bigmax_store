import type { StaffRole, UserStatus } from "../../generated/prisma/client.js";
import type { Database } from "../../infrastructure/database.js";
import { isUniqueViolation } from "../../infrastructure/database-errors.js";
import { AppError } from "../../shared/errors.js";
import type { RequestContext } from "../../shared/request-context.js";
import { recordAudit } from "../audit/audit-log.js";
import type { AuthContext } from "./auth-context.js";
import { normalizeEmail } from "./auth-service.js";
import { generateTemporaryPassword, hashPassword } from "./passwords.js";
import * as sessions from "./session-store.js";
import { assertAnotherActiveOwner, assertNotSelf, lockForStaffChange, lockTargetStaff } from "./staff-guards.js";
import { getStaff, type StaffView } from "./staff-queries.js";

/** Owner-only staff administration. Temporary passwords are returned once and never stored in plain text. */

export interface StaffWithTemporaryPassword {
  staff: StaffView;
  temporaryPassword: string;
}

const sameRoles = (a: readonly StaffRole[], b: readonly StaffRole[]) =>
  a.length === b.length && [...a].sort().join() === [...b].sort().join();

export async function createStaff(
  db: Database,
  actor: AuthContext,
  input: { email: string; name: string; roles: StaffRole[] },
  context: RequestContext,
): Promise<StaffWithTemporaryPassword> {
  const temporaryPassword = generateTemporaryPassword();
  const passwordHash = await hashPassword(temporaryPassword);
  try {
    const userId = await db.$transaction(async (tx) => {
      await lockForStaffChange(tx, actor);
      const user = await tx.user.create({
        data: {
          email: normalizeEmail(input.email),
          name: input.name.trim(),
          passwordHash,
          mustChangePassword: true,
          roles: { create: input.roles.map((role) => ({ role, businessId: actor.businessId })) },
        },
        select: { id: true },
      });
      await recordAudit(tx, {
        businessId: actor.businessId,
        actor: { type: "STAFF", id: actor.userId },
        action: "staff.create",
        target: { type: "user", id: user.id },
        outcome: "SUCCESS",
        metadata: { roles: input.roles },
        context,
      });
      return user.id;
    });
    return { staff: await getStaff(db, actor.businessId, userId), temporaryPassword };
  } catch (error) {
    if (isUniqueViolation(error, "users_email_uq")) {
      throw new AppError("ALREADY_EXISTS", "A staff member with this email already exists.", [
        { path: "email", message: "This email is already in use." },
      ]);
    }
    throw error;
  }
}

export interface StaffPatch {
  name?: string | undefined;
  roles?: StaffRole[] | undefined;
  status?: UserStatus | undefined;
  expectedVersion: number;
}

export async function updateStaff(
  db: Database,
  actor: AuthContext,
  userId: string,
  patch: StaffPatch,
  context: RequestContext,
): Promise<StaffView> {
  if (patch.roles !== undefined || patch.status !== undefined) {
    assertNotSelf(actor, userId, "You cannot change your own roles or status.");
  }

  await db.$transaction(async (tx) => {
    await lockForStaffChange(tx, actor);
    const target = await lockTargetStaff(tx, actor.businessId, userId);
    if (target.version !== patch.expectedVersion) {
      throw new AppError("VERSION_CONFLICT", "This staff member was changed by someone else. Reload and try again.", {
        currentVersion: target.version,
      });
    }

    const nextRoles = patch.roles ?? target.roles;
    const nextStatus = patch.status ?? target.status;
    const rolesChanged = !sameRoles(nextRoles, target.roles);
    const disabling = target.status === "ACTIVE" && nextStatus === "DISABLED";
    const enabling = target.status === "DISABLED" && nextStatus === "ACTIVE";
    const losesOwner = target.roles.includes("OWNER") && (!nextRoles.includes("OWNER") || disabling);
    if (losesOwner) await assertAnotherActiveOwner(tx, actor.businessId, userId);

    const updated = await tx.user.update({
      where: { id: userId },
      data: {
        ...(patch.name !== undefined && { name: patch.name.trim() }),
        status: nextStatus,
        ...(enabling && { failedLoginCount: 0, lockedUntil: null }),
        version: { increment: 1 },
      },
      select: { name: true },
    });
    if (rolesChanged) {
      await tx.staffRoleAssignment.deleteMany({ where: { userId, businessId: actor.businessId } });
      await tx.staffRoleAssignment.createMany({
        data: nextRoles.map((role) => ({ role, userId, businessId: actor.businessId })),
      });
    }
    // Privilege changes take effect immediately: existing sessions carry the old authority.
    if (rolesChanged || disabling) {
      await sessions.revokeAllUserSessions(tx, userId, disabling ? "ACCOUNT_DISABLED" : "ROLES_CHANGED");
    }
    await recordAudit(tx, {
      businessId: actor.businessId,
      actor: { type: "STAFF", id: actor.userId },
      action: "staff.update",
      target: { type: "user", id: userId },
      outcome: "SUCCESS",
      metadata: {
        previous: { roles: target.roles, status: target.status },
        next: { roles: nextRoles, status: nextStatus, name: updated.name },
      },
      context,
    });
  });
  return getStaff(db, actor.businessId, userId);
}

export async function resetStaffPassword(
  db: Database,
  actor: AuthContext,
  userId: string,
  context: RequestContext,
): Promise<StaffWithTemporaryPassword> {
  assertNotSelf(actor, userId, "Use change password for your own account.");
  const temporaryPassword = generateTemporaryPassword();
  const passwordHash = await hashPassword(temporaryPassword);

  await db.$transaction(async (tx) => {
    await lockForStaffChange(tx, actor);
    await lockTargetStaff(tx, actor.businessId, userId);
    await tx.user.update({
      where: { id: userId },
      data: {
        passwordHash,
        mustChangePassword: true,
        passwordChangedAt: new Date(),
        failedLoginCount: 0,
        lockedUntil: null,
        version: { increment: 1 },
      },
    });
    await sessions.revokeAllUserSessions(tx, userId, "PASSWORD_RESET");
    await recordAudit(tx, {
      businessId: actor.businessId,
      actor: { type: "STAFF", id: actor.userId },
      action: "staff.password_reset",
      target: { type: "user", id: userId },
      outcome: "SUCCESS",
      context,
    });
  });
  return { staff: await getStaff(db, actor.businessId, userId), temporaryPassword };
}

export async function revokeStaffSessions(
  db: Database,
  actor: AuthContext,
  userId: string,
  context: RequestContext,
): Promise<number> {
  assertNotSelf(actor, userId, "Use sign out everywhere for your own sessions.");
  return db.$transaction(async (tx) => {
    await lockForStaffChange(tx, actor);
    await lockTargetStaff(tx, actor.businessId, userId);
    const count = await sessions.revokeAllUserSessions(tx, userId, "REVOKED_BY_ADMIN");
    await recordAudit(tx, {
      businessId: actor.businessId,
      actor: { type: "STAFF", id: actor.userId },
      action: "staff.sessions_revoke",
      target: { type: "user", id: userId },
      outcome: "SUCCESS",
      metadata: { revokedSessions: count },
      context,
    });
    return count;
  });
}
