import type { Prisma } from "../../generated/prisma/client.js";
import type { Database } from "../../infrastructure/database.js";
import { isUniqueViolation } from "../../infrastructure/database-errors.js";
import { AppError } from "../../shared/errors.js";
import type { RequestContext } from "../../shared/request-context.js";
import { recordAudit } from "../audit/audit-log.js";
import type { AuthContext } from "../identity/auth-context.js";
import { getBrand, type BrandView } from "./brand-queries.js";
import type { CreateBrandInput, ReorderBrandsInput, UpdateBrandInput } from "./brand-schemas.js";
import {
  assertBrandCapacity,
  assertBrandSlugAvailable,
  assertBrandVersion,
  findBrandForUpdate,
  freeBrandSlug,
  lockBrands,
  nextBrandSortOrder,
} from "./brand-store.js";
import { slugify } from "./slugs.js";

/** Brand commands (ADR-017 §2.3). Each runs in one transaction under the brands lock and is audited. */

type Tx = Prisma.TransactionClient;

function audit(tx: Tx, actor: AuthContext, context: RequestContext, action: string, id: string, metadata?: Prisma.InputJsonObject) {
  return recordAudit(tx, {
    actor: { type: "STAFF", id: actor.userId },
    action,
    target: { type: "brand", id },
    outcome: "SUCCESS",
    ...(metadata && { metadata }),
    context,
  });
}

/** Maps constraint failures that reach the database to field errors. */
async function withBrandConstraints<T>(work: () => Promise<T>): Promise<T> {
  try {
    return await work();
  } catch (error) {
    if (isUniqueViolation(error, "brands_name_uq")) {
      const message = "A brand with this name already exists (it may be archived).";
      throw new AppError("ALREADY_EXISTS", message, [{ path: "name", message }]);
    }
    if (isUniqueViolation(error, "brands_slug_uq")) {
      throw new AppError("ALREADY_EXISTS", "This slug is already used by another brand.", [
        { path: "slug", message: "This slug is already in use." },
      ]);
    }
    throw error;
  }
}

export async function createBrand(db: Database, actor: AuthContext, input: CreateBrandInput, context: RequestContext): Promise<BrandView> {
  const id = await withBrandConstraints(() =>
    db.$transaction(async (tx) => {
      await lockBrands(tx);
      await assertBrandCapacity(tx);

      let slug: string;
      if (input.slug) {
        await assertBrandSlugAvailable(tx, input.slug, null);
        slug = input.slug;
      } else {
        const base = slugify(input.name);
        if (!base) {
          const message = "Enter a slug: the name has no letters or numbers to build one from.";
          throw new AppError("VALIDATION_FAILED", message, [{ path: "slug", message }]);
        }
        slug = await freeBrandSlug(tx, base);
      }

      const created = await tx.brand.create({
        data: {
          name: input.name,
          slug,
          description: input.description,
          isVisible: input.isVisible,
          sortOrder: await nextBrandSortOrder(tx),
        },
        select: { id: true },
      });
      await audit(tx, actor, context, "brand.create", created.id, { name: input.name, slug, isVisible: input.isVisible });
      return created.id;
    }),
  );
  return getBrand(db, id);
}

export async function updateBrand(
  db: Database,
  actor: AuthContext,
  id: string,
  patch: UpdateBrandInput,
  context: RequestContext,
): Promise<BrandView> {
  await withBrandConstraints(() =>
    db.$transaction(async (tx) => {
      await lockBrands(tx);
      const current = await findBrandForUpdate(tx, id);
      assertBrandVersion(current, patch.expectedVersion);
      if (current.archivedAt) throw new AppError("STATE_CONFLICT", "Restore this brand before editing it.");
      if (patch.slug !== undefined && patch.slug !== current.slug) await assertBrandSlugAvailable(tx, patch.slug, id);

      const previous = { name: current.name, slug: current.slug, description: current.description, isVisible: current.isVisible };
      const next = {
        name: patch.name ?? current.name,
        slug: patch.slug ?? current.slug,
        description: patch.description === undefined ? current.description : patch.description,
        isVisible: patch.isVisible ?? current.isVisible,
      };
      await tx.brand.update({ where: { id }, data: { ...next, version: { increment: 1 } } });
      await audit(tx, actor, context, "brand.update", id, { previous, next });
    }),
  );
  return getBrand(db, id);
}

/**
 * Rewrites the display order. The ids must be exactly the active brands, so a reorder built from
 * a stale list is rejected instead of silently misplacing rows. Versions are not bumped.
 */
export async function reorderBrands(db: Database, actor: AuthContext, input: ReorderBrandsInput, context: RequestContext): Promise<void> {
  await db.$transaction(async (tx) => {
    await lockBrands(tx);
    const active = await tx.brand.findMany({ where: { archivedAt: null }, select: { id: true } });
    const current = new Set(active.map((row) => row.id));
    const matches = current.size === input.orderedIds.length && input.orderedIds.every((rowId) => current.has(rowId));
    if (!matches) throw new AppError("STATE_CONFLICT", "The brand list changed. Reload and try again.");

    await tx.$executeRaw`
      UPDATE brands AS b
      SET sort_order = o.position - 1, updated_at = now()
      FROM unnest(${input.orderedIds}::uuid[]) WITH ORDINALITY AS o(id, position)
      WHERE b.id = o.id`;
    await audit(tx, actor, context, "brand.reorder", "all", { orderedIds: input.orderedIds });
  });
}

export async function archiveBrand(
  db: Database,
  actor: AuthContext,
  id: string,
  expectedVersion: number,
  context: RequestContext,
): Promise<BrandView> {
  await db.$transaction(async (tx) => {
    await lockBrands(tx);
    const current = await findBrandForUpdate(tx, id);
    assertBrandVersion(current, expectedVersion);
    if (current.archivedAt) throw new AppError("STATE_CONFLICT", "This brand is already archived.");
    // Products (1.5) will require moving active products to another brand first (ADR-017 §2.3).
    await tx.brand.update({ where: { id }, data: { archivedAt: new Date(), version: { increment: 1 } } });
    await audit(tx, actor, context, "brand.archive", id);
  });
  return getBrand(db, id);
}

export async function restoreBrand(
  db: Database,
  actor: AuthContext,
  id: string,
  expectedVersion: number,
  context: RequestContext,
): Promise<BrandView> {
  await db.$transaction(async (tx) => {
    await lockBrands(tx);
    const current = await findBrandForUpdate(tx, id);
    assertBrandVersion(current, expectedVersion);
    if (!current.archivedAt) throw new AppError("STATE_CONFLICT", "This brand is not archived.");
    await tx.brand.update({
      where: { id },
      data: { archivedAt: null, sortOrder: await nextBrandSortOrder(tx), version: { increment: 1 } },
    });
    await audit(tx, actor, context, "brand.restore", id);
  });
  return getBrand(db, id);
}

/**
 * Hard delete only for unused brands (created by mistake); anything referenced is archived instead.
 * Products (1.5) reference brands with ON DELETE RESTRICT, and that violation gets mapped here then.
 */
export async function deleteBrand(db: Database, actor: AuthContext, id: string, expectedVersion: number, context: RequestContext): Promise<void> {
  await db.$transaction(async (tx) => {
    await lockBrands(tx);
    const current = await findBrandForUpdate(tx, id);
    assertBrandVersion(current, expectedVersion);
    await tx.brand.delete({ where: { id } });
    await audit(tx, actor, context, "brand.delete", id, { name: current.name, slug: current.slug });
  });
}
