import type { Prisma } from "../../generated/prisma/client.js";
import type { Database } from "../../infrastructure/database.js";
import { AppError } from "../../shared/errors.js";

/** Brand as shown in the admin. */
export interface BrandView {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  isVisible: boolean;
  sortOrder: number;
  archivedAt: string | null;
  version: number;
  createdAt: string;
  updatedAt: string;
}

const brandSelect = {
  id: true,
  name: true,
  slug: true,
  description: true,
  isVisible: true,
  sortOrder: true,
  archivedAt: true,
  version: true,
  createdAt: true,
  updatedAt: true,
} satisfies Prisma.BrandSelect;

type BrandRow = Prisma.BrandGetPayload<{ select: typeof brandSelect }>;

function toBrandView(row: BrandRow): BrandView {
  return {
    ...row,
    archivedAt: row.archivedAt?.toISOString() ?? null,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  };
}

/** All brands in display order: a capped list (MAX_BRANDS), so no pagination. Archived listed separately. */
export async function listBrands(db: Database, options: { archived: boolean }): Promise<{ items: BrandView[] }> {
  const rows = await db.brand.findMany({
    where: { archivedAt: options.archived ? { not: null } : null },
    select: brandSelect,
    orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
  });

  return { items: rows.map(toBrandView) };
}

export async function getBrand(db: Database, id: string): Promise<BrandView> {
  const row = await db.brand.findUnique({ where: { id }, select: brandSelect });
  if (!row) throw new AppError("NOT_FOUND", "Brand not found.");
  return toBrandView(row);
}
