import type { Prisma } from "../../generated/prisma/client.js";
import type { Database } from "../../infrastructure/database.js";
import { AppError } from "../../shared/errors.js";

/** Category as shown in the admin. `childCount` counts active subcategories only. */
export interface CategoryView {
  id: string;
  parentId: string | null;
  name: string;
  slug: string;
  description: string | null;
  isVisible: boolean;
  sortOrder: number;
  childCount: number;
  archivedAt: string | null;
  version: number;
  createdAt: string;
  updatedAt: string;
}

const categorySelect = {
  id: true,
  parentId: true,
  name: true,
  slug: true,
  description: true,
  isVisible: true,
  sortOrder: true,
  archivedAt: true,
  version: true,
  createdAt: true,
  updatedAt: true,
  _count: { select: { children: { where: { archivedAt: null } } } },
} satisfies Prisma.CategorySelect;

type CategoryRow = Prisma.CategoryGetPayload<{ select: typeof categorySelect }>;

function toCategoryView(row: CategoryRow): CategoryView {
  return {
    id: row.id,
    parentId: row.parentId,
    name: row.name,
    slug: row.slug,
    description: row.description,
    isVisible: row.isVisible,
    sortOrder: row.sortOrder,
    childCount: row._count.children,
    archivedAt: row.archivedAt?.toISOString() ?? null,
    version: row.version,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  };
}

/**
 * The whole tree in display order (tens of rows, no pagination: ADR-017 §2.1).
 * Flat list; clients group by parentId. Archived categories are listed separately.
 */
export async function listCategories(
  db: Database,
  options: { archived: boolean },
): Promise<{ items: CategoryView[] }> {
  const rows = await db.category.findMany({
    where: { archivedAt: options.archived ? { not: null } : null },
    select: categorySelect,
    orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
  });
  return { items: rows.map(toCategoryView) };
}

export async function getCategory(db: Database, id: string): Promise<CategoryView> {
  const row = await db.category.findUnique({ where: { id }, select: categorySelect });
  if (!row) throw new AppError("NOT_FOUND", "Category not found.");
  return toCategoryView(row);
}
