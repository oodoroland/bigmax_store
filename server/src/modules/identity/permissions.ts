import type { StaffRole } from "../../generated/prisma/client.js";

/**
 * Granular permissions (Kriwheel Commerce Core §10 proposed matrix). Authorization checks
 * permissions, never role names, so the matrix can change without touching route code.
 * Matrix cells marked "Config" in the standard are NOT granted by default.
 */
export const PERMISSIONS = [
  "staff.manage",
  "settings.manage",
  "audit.read",
  "catalog.read",
  "catalog.write",
  "catalog.price",
  "orders.create_manual",
  "inventory.adjust",
  "payments.verify",
  "refunds.approve",
  "fulfillment.execute",
  "reports.financial",
] as const;

export type Permission = (typeof PERMISSIONS)[number];

const ROLE_PERMISSIONS: Record<StaffRole, readonly Permission[]> = {
  OWNER: PERMISSIONS,
  SALES: ["catalog.read", "orders.create_manual"],
  INVENTORY: ["catalog.read", "inventory.adjust"],
  FINANCE: ["catalog.read", "payments.verify", "reports.financial"],
  FULFILLMENT: ["catalog.read", "fulfillment.execute"],
  CATALOG: ["catalog.read", "catalog.write"],
};

/** Union of permissions for the given roles, sorted for stable output. Unknown roles grant nothing. */
export function permissionsFor(roles: readonly StaffRole[]): Permission[] {
  const granted = new Set<Permission>();
  for (const role of roles) {
    for (const permission of ROLE_PERMISSIONS[role] ?? []) granted.add(permission);
  }
  return [...granted].sort();
}
