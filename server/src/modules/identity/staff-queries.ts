import type { Prisma, StaffRole, UserStatus } from "../../generated/prisma/client.js";
import type { Database } from "../../infrastructure/database.js";
import { AppError } from "../../shared/errors.js";
import { toPage, type Page, type PageQuery } from "../../shared/pagination.js";

/** Staff record as shown to owners. Never includes password hash or session data. */
export interface StaffView {
  id: string;
  email: string;
  name: string;
  status: UserStatus;
  roles: StaffRole[];
  mustChangePassword: boolean;
  lockedUntil: string | null;
  lastLoginAt: string | null;
  createdAt: string;
  version: number;
}

export const staffSelect = {
    id: true,
    email: true,
    name: true,
    status: true,
    mustChangePassword: true,
    lockedUntil: true,
    lastLoginAt: true,
    createdAt: true,
    version: true,
    roles: { select: { role: true }, orderBy: { role: "asc" } },
} satisfies Prisma.UserSelect;

type StaffRow = Prisma.UserGetPayload<{ select: typeof staffSelect }>;

export function toStaffView(row: StaffRow): StaffView {
  return {
    id: row.id,
    email: row.email,
    name: row.name,
    status: row.status,
    roles: row.roles.map((entry) => entry.role),
    mustChangePassword: row.mustChangePassword,
    lockedUntil: row.lockedUntil && row.lockedUntil > new Date() ? row.lockedUntil.toISOString() : null,
    lastLoginAt: row.lastLoginAt?.toISOString() ?? null,
    createdAt: row.createdAt.toISOString(),
    version: row.version,
  };
}

/** Staff are users with at least one role; anyone else is invisible to the staff endpoints. */
const isStaff: Prisma.UserWhereInput = { roles: { some: {} } };

export async function listStaff(db: Database, page: PageQuery): Promise<Page<StaffView>> {
  const rows = await db.user.findMany({
    where: { ...isStaff, ...(page.cursor && { id: { lt: page.cursor } }) },
    select: staffSelect,
    orderBy: { id: "desc" },
    take: page.limit + 1,
  });
  const result = toPage(rows, page.limit);
  return { items: result.items.map(toStaffView), nextCursor: result.nextCursor };
}

export async function getStaff(db: Database, userId: string): Promise<StaffView> {
  const row = await db.user.findFirst({ where: { id: userId, ...isStaff }, select: staffSelect });
  if (!row) throw new AppError("NOT_FOUND", "Staff member not found.");
  return toStaffView(row);
}
