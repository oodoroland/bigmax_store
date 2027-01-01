import type { Prisma } from "../../generated/prisma/client.js";
import { AppError } from "../../shared/errors.js";
import { firstFreeSlug } from "./slugs.js";

type Tx = Prisma.TransactionClient;

/** Two levels: top-level categories and their subcategories (ADR-017 §2.1). */
export const MAX_CATEGORY_DEPTH = 2;

/**
 * Ceiling on categories, archived included. The admin and storefront load the whole tree in one
 * request (no pagination), which is only sound while the table stays small; this keeps it so.
 */
export const MAX_CATEGORIES = 500;

/** Call under the tree lock, so concurrent creates cannot both pass at the limit. */
export async function assertCategoryCapacity(tx: Tx): Promise<void> {
  if ((await tx.category.count()) >= MAX_CATEGORIES) {
    throw new AppError(
      "STATE_CONFLICT",
      `The store can have at most ${MAX_CATEGORIES} categories, archived included. Delete unused ones first.`,
    );
  }
}

export interface CategoryRecord {
  id: string;
  parentId: string | null;
  name: string;
  slug: string;
  description: string | null;
  isVisible: boolean;
  archivedAt: Date | null;
  version: number;
}

/**
 * Every category write takes this transaction lock first. Writes are rare, and serializing them
 * gives clear errors from the checks below (parent, free slug, sibling order) instead of racing.
 * The two-level rule itself is also enforced by the database (categories_parent_fkey).
 */
export async function lockCategoryTree(tx: Tx): Promise<void> {
  await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtextextended('catalog.categories', 0))`;
}

/**
 * Plain read, no row lock. Call it only while holding lockCategoryTree: that lock serializes every
 * category write, so the version check and the write that follows see the same row.
 */
export async function findCategory(tx: Tx, id: string): Promise<CategoryRecord> {
  const row = await tx.category.findUnique({
    where: { id },
    select: {
      id: true,
      parentId: true,
      name: true,
      slug: true,
      description: true,
      isVisible: true,
      archivedAt: true,
      version: true,
    },
  });
  if (!row) throw new AppError("NOT_FOUND", "Category not found.");
  return row;
}

export function assertVersion(category: CategoryRecord, expectedVersion: number): void {
  if (category.version !== expectedVersion) {
    throw new AppError("VERSION_CONFLICT", "This category was changed by someone else. Reload and try again.", {
      currentVersion: category.version,
    });
  }
}

/**
 * A parent must be an active top-level category, and a category that
 * has subcategories cannot itself become a subcategory (that would create a third level).
 */
export async function assertValidParent(
  tx: Tx,
  parentId: string,
  movingCategoryId: string | null,
): Promise<void> {
  const invalid = (message: string) => new AppError("VALIDATION_FAILED", message, [{ path: "parentId", message }]);
  if (parentId === movingCategoryId) throw invalid("A category cannot be its own parent.");

  const parent = await tx.category.findUnique({
    where: { id: parentId },
    select: { parentId: true, archivedAt: true },
  });
  if (!parent) throw invalid("Parent category not found.");
  if (parent.archivedAt) throw invalid("The parent category is archived.");
  if (parent.parentId !== null) throw invalid(`Categories can be at most ${MAX_CATEGORY_DEPTH} levels deep.`);

  if (movingCategoryId) {
    const children = await tx.category.count({ where: { parentId: movingCategoryId } });
    if (children > 0) {
      throw invalid("This category has subcategories, so it must stay at the top level.");
    }
  }
}

/** New and restored categories go to the end of their sibling list. */
export async function nextSortOrder(tx: Tx, parentId: string | null): Promise<number> {
  const result = await tx.category.aggregate({
    where: { parentId, archivedAt: null },
    _max: { sortOrder: true },
  });
  return (result._max.sortOrder ?? -1) + 1;
}

/** First free slug among `base`, `base-2`, `base-3`… */
export async function freeSlugFor(tx: Tx, base: string): Promise<string> {
  const rows = await tx.category.findMany({
    where: { OR: [{ slug: base }, { slug: { startsWith: `${base}-` } }] },
    select: { slug: true },
  });
  return firstFreeSlug(base, new Set(rows.map((row) => row.slug)));
}

export async function assertSlugAvailable(
  tx: Tx,
  slug: string,
  exceptId: string | null,
): Promise<void> {
  const clash = await tx.category.findFirst({
    where: { slug, ...(exceptId && { id: { not: exceptId } }) },
    select: { id: true },
  });
  if (clash) {
    const suggestion = await freeSlugFor(tx, slug);
    throw new AppError("ALREADY_EXISTS", "This slug is already used by another category.", [
      { path: "slug", message: "This slug is already in use.", suggestion },
    ]);
  }
}
