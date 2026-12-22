import type { Prisma, StaffRole, UserStatus } from "../../generated/prisma/client.js";
import { AppError } from "../../shared/errors.js";
import type { AuthContext } from "./auth-context.js";
import { permissionsFor } from "./permissions.js";

type Tx = Prisma.TransactionClient;

/**
 * Lock order for every staff-management command (prevents deadlocks and lost updates):
 *   1. all OWNER role rows of the business (ascending user_id) — serializes owner changes
 *   2. the target user row
 * Inside the lock the actor's own authority is re-checked: two owners disabling each other
 * concurrently cannot both succeed, so the business never loses its last owner.
 */
export async function lockForStaffChange(tx: Tx, actor: AuthContext): Promise<void> {
  await tx.$queryRaw`
    SELECT user_id FROM staff_roles
    WHERE business_id = ${actor.businessId}::uuid AND role = 'OWNER'
    ORDER BY user_id FOR UPDATE`;

  const rows = await tx.$queryRaw<{ status: UserStatus; roles: StaffRole[] | null }[]>`
    SELECT u.status,
           (SELECT array_agg(r.role::text) FROM staff_roles r
            WHERE r.user_id = u.id AND r.business_id = ${actor.businessId}::uuid) AS roles
    FROM users u WHERE u.id = ${actor.userId}::uuid`;
  const self = rows[0];
  if (!self || self.status !== "ACTIVE" || !permissionsFor(self.roles ?? []).includes("staff.manage")) {
    throw new AppError("FORBIDDEN", "You no longer have permission to manage staff.");
  }
}

export interface LockedStaff {
  id: string;
  status: UserStatus;
  version: number;
  roles: StaffRole[];
}

export async function lockTargetStaff(tx: Tx, businessId: string, userId: string): Promise<LockedStaff> {
  const rows = await tx.$queryRaw<LockedStaff[]>`
    SELECT u.id, u.status, u.version,
           COALESCE((SELECT array_agg(r.role::text ORDER BY r.role) FROM staff_roles r
                     WHERE r.user_id = u.id AND r.business_id = ${businessId}::uuid), '{}') AS roles
    FROM users u
    WHERE u.id = ${userId}::uuid
      AND EXISTS (SELECT 1 FROM staff_roles r WHERE r.user_id = u.id AND r.business_id = ${businessId}::uuid)
    FOR UPDATE OF u`;
  const target = rows[0];
  if (!target) throw new AppError("NOT_FOUND", "Staff member not found.");
  return target;
}

/** Defense in depth: never leave the business without an active owner. */
export async function assertAnotherActiveOwner(tx: Tx, businessId: string, excludingUserId: string): Promise<void> {
  const rows = await tx.$queryRaw<{ count: number }[]>`
    SELECT count(*)::int AS count
    FROM staff_roles r JOIN users u ON u.id = r.user_id
    WHERE r.business_id = ${businessId}::uuid AND r.role = 'OWNER'
      AND u.status = 'ACTIVE' AND u.id <> ${excludingUserId}::uuid`;
  if ((rows[0]?.count ?? 0) < 1) {
    throw new AppError("UNSUPPORTED_OPERATION", "The business must keep at least one active owner.");
  }
}

export function assertNotSelf(actor: AuthContext, targetId: string, message: string): void {
  if (actor.userId === targetId) throw new AppError("UNSUPPORTED_OPERATION", message);
}
