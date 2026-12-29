import type { Prisma } from "../../generated/prisma/client.js";
import type { Database } from "../../infrastructure/database.js";
import { isForeignKeyViolation, isUniqueViolation } from "../../infrastructure/database-errors.js";
import { AppError } from "../../shared/errors.js";
import type { RequestContext } from "../../shared/request-context.js";
import { recordAudit } from "../audit/audit-log.js";
import type { AuthContext } from "../identity/auth-context.js";
import { getCategory, type CategoryView } from "./category-queries.js";
import type { CreateCategoryInput, ReorderCategoriesInput, UpdateCategoryInput } from "./category-schemas.js";
import {
  assertCategoryCapacity,
  assertSlugAvailable,
  assertValidParent,
  assertVersion,
  findCategoryForUpdate,
  freeSlugFor,
  lockCategoryTree,
  nextSortOrder,
} from "./category-tree.js";
import { slugify } from "./slugs.js";

/** Category commands (ADR-017 §2.1). Each runs in one transaction under the tree lock and is audited. */

type Tx = Prisma.TransactionClient;

function audit(tx: Tx, actor: AuthContext, context: RequestContext, action: string, id: string, metadata?: Prisma.InputJsonObject) {
  return recordAudit(tx, {
    actor: { type: "STAFF", id: actor.userId },
    action,
    target: { type: "category", id },
    outcome: "SUCCESS",
    ...(metadata && { metadata }),
    context,
  });
}

/** Maps constraint failures that can still reach the database to field errors. */
async function withCategoryConstraints<T>(work: () => Promise<T>): Promise<T> {
  try {
    return await work();
  } catch (error) {
    if (isUniqueViolation(error, "categories_sibling_name_uq")) {
      const message = "A category with this name already exists here (it may be archived).";
      throw new AppError("ALREADY_EXISTS", message, [{ path: "name", message }]);
    }
    if (isUniqueViolation(error, "categories_slug_uq")) {
      throw new AppError("ALREADY_EXISTS", "This slug is already used by another category.", [
        { path: "slug", message: "This slug is already in use." },
      ]);
    }
    // Backstop for the two-level rule (the checks above normally give a clearer error first).
    if (isForeignKeyViolation(error, "categories_parent_fkey")) {
      throw new AppError("STATE_CONFLICT", "Categories can only be two levels deep, and a category with subcategories stays at the top. Reload and try again.");
    }
    throw error;
  }
}

export async function createCategory(
  db: Database,
  actor: AuthContext,
  input: CreateCategoryInput,
  context: RequestContext,
): Promise<CategoryView> {
  const id = await withCategoryConstraints(() =>
    db.$transaction(async (tx) => {
      await lockCategoryTree(tx);
      await assertCategoryCapacity(tx);
      if (input.parentId) await assertValidParent(tx, input.parentId, null);

      let slug: string;
      if (input.slug) {
        await assertSlugAvailable(tx, input.slug, null);
        slug = input.slug;
      } else {
        const base = slugify(input.name);
        if (!base) {
          const message = "Enter a slug: the name has no letters or numbers to build one from.";
          throw new AppError("VALIDATION_FAILED", message, [{ path: "slug", message }]);
        }
        slug = await freeSlugFor(tx, base);
      }

      const created = await tx.category.create({
        data: {
          parentId: input.parentId,
          name: input.name,
          slug,
          description: input.description,
          isVisible: input.isVisible,
          sortOrder: await nextSortOrder(tx, input.parentId),
        },
        select: { id: true },
      });
      await audit(tx, actor, context, "category.create", created.id, {
        name: input.name,
        slug,
        parentId: input.parentId,
        isVisible: input.isVisible,
      });
      return created.id;
    }),
  );
  return getCategory(db, id);
}

export async function updateCategory(
  db: Database,
  actor: AuthContext,
  id: string,
  patch: UpdateCategoryInput,
  context: RequestContext,
): Promise<CategoryView> {
  await withCategoryConstraints(() =>
    db.$transaction(async (tx) => {
      await lockCategoryTree(tx);
      const current = await findCategoryForUpdate(tx, id);
      assertVersion(current, patch.expectedVersion);
      if (current.archivedAt) throw new AppError("STATE_CONFLICT", "Restore this category before editing it.");

      const moving = patch.parentId !== undefined && patch.parentId !== current.parentId;
      if (moving && patch.parentId) await assertValidParent(tx, patch.parentId, id);
      if (patch.slug !== undefined && patch.slug !== current.slug) {
        await assertSlugAvailable(tx, patch.slug, id);
      }

      const next = {
        name: patch.name ?? current.name,
        slug: patch.slug ?? current.slug,
        parentId: patch.parentId === undefined ? current.parentId : patch.parentId,
        description: patch.description === undefined ? current.description : patch.description,
        isVisible: patch.isVisible ?? current.isVisible,
      };
      await tx.category.update({
        where: { id },
        data: {
          ...next,
          ...(moving && { sortOrder: await nextSortOrder(tx, next.parentId) }),
          version: { increment: 1 },
        },
      });

      const previous = {
        name: current.name,
        slug: current.slug,
        parentId: current.parentId,
        description: current.description,
        isVisible: current.isVisible,
      };
      await audit(tx, actor, context, "category.update", id, { previous, next });
    }),
  );
  return getCategory(db, id);
}

/**
 * Rewrites the display order of one sibling list. The ids must be exactly the active siblings,
 * so a reorder built from a stale list is rejected instead of silently misplacing rows.
 * Order is not an edit of the category itself, so versions are not bumped.
 */
export async function reorderCategories(
  db: Database,
  actor: AuthContext,
  input: ReorderCategoriesInput,
  context: RequestContext,
): Promise<void> {
  await db.$transaction(async (tx) => {
    await lockCategoryTree(tx);
    const siblings = await tx.category.findMany({
      where: { parentId: input.parentId, archivedAt: null },
      select: { id: true },
    });
    const current = new Set(siblings.map((row) => row.id));
    const matches = current.size === input.orderedIds.length && input.orderedIds.every((rowId) => current.has(rowId));
    if (!matches) {
      throw new AppError("STATE_CONFLICT", "The category list changed. Reload and try again.");
    }

    await tx.$executeRaw`
      UPDATE categories AS c
      SET sort_order = o.position - 1, updated_at = now()
      FROM unnest(${input.orderedIds}::uuid[]) WITH ORDINALITY AS o(id, position)
      WHERE c.id = o.id`;
    await audit(tx, actor, context, "category.reorder", input.parentId ?? "root", {
      parentId: input.parentId,
      orderedIds: input.orderedIds,
    });
  });
}

export async function archiveCategory(
  db: Database,
  actor: AuthContext,
  id: string,
  expectedVersion: number,
  context: RequestContext,
): Promise<CategoryView> {
  await db.$transaction(async (tx) => {
    await lockCategoryTree(tx);
    const current = await findCategoryForUpdate(tx, id);
    assertVersion(current, expectedVersion);
    if (current.archivedAt) throw new AppError("STATE_CONFLICT", "This category is already archived.");

    const activeChildren = await tx.category.count({ where: { parentId: id, archivedAt: null } });
    if (activeChildren > 0) {
      throw new AppError("STATE_CONFLICT", "Archive or move its subcategories first.");
    }
    await tx.category.update({ where: { id }, data: { archivedAt: new Date(), version: { increment: 1 } } });
    await audit(tx, actor, context, "category.archive", id);
  });
  return getCategory(db, id);
}

export async function restoreCategory(
  db: Database,
  actor: AuthContext,
  id: string,
  expectedVersion: number,
  context: RequestContext,
): Promise<CategoryView> {
  await db.$transaction(async (tx) => {
    await lockCategoryTree(tx);
    const current = await findCategoryForUpdate(tx, id);
    assertVersion(current, expectedVersion);
    if (!current.archivedAt) throw new AppError("STATE_CONFLICT", "This category is not archived.");
    if (current.parentId) {
      const parent = await findCategoryForUpdate(tx, current.parentId);
      if (parent.archivedAt) throw new AppError("STATE_CONFLICT", "Restore its parent category first.");
    }

    await tx.category.update({
      where: { id },
      data: {
        archivedAt: null,
        sortOrder: await nextSortOrder(tx, current.parentId),
        version: { increment: 1 },
      },
    });
    await audit(tx, actor, context, "category.restore", id);
  });
  return getCategory(db, id);
}

/** Hard delete only for unused categories (created by mistake). Anything referenced is archived instead. */
export async function deleteCategory(
  db: Database,
  actor: AuthContext,
  id: string,
  expectedVersion: number,
  context: RequestContext,
): Promise<void> {
  await withCategoryConstraints(() =>
    db.$transaction(async (tx) => {
      await lockCategoryTree(tx);
      const current = await findCategoryForUpdate(tx, id);
      assertVersion(current, expectedVersion);
      const children = await tx.category.count({ where: { parentId: id } });
      if (children > 0) {
        throw new AppError("STATE_CONFLICT", "This category has subcategories. Delete or move them first.");
      }
      await tx.category.delete({ where: { id } });
      await audit(tx, actor, context, "category.delete", id, { name: current.name, slug: current.slug });
    }),
  );
}
