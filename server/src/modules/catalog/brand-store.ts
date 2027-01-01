import type { Prisma } from "../../generated/prisma/client.js";
import { AppError } from "../../shared/errors.js";
import { firstFreeSlug } from "./slugs.js";

type Tx = Prisma.TransactionClient;

/**
 * Ceiling on brands, archived included. The admin and storefront load every brand in one request
 * (no pagination), which is only sound while the table stays small; this keeps it so.
 */
export const MAX_BRANDS = 500;

export interface BrandRecord {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  isVisible: boolean;
  archivedAt: Date | null;
  version: number;
}

/**
 * Every brand write takes this transaction lock first. Writes are rare, and serializing them keeps
 * the capacity check, free-slug choice and end-of-list position correct under concurrent requests.
 */
export async function lockBrands(tx: Tx): Promise<void> {
  await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtextextended('catalog.brands', 0))`;
}

export async function assertBrandCapacity(tx: Tx): Promise<void> {
  if ((await tx.brand.count()) >= MAX_BRANDS) {
    throw new AppError(
      "STATE_CONFLICT",
      `The store can have at most ${MAX_BRANDS} brands, archived included. Delete unused ones first.`,
    );
  }
}

/**
 * Plain read, no row lock. Call it only while holding lockBrands: that lock serializes every brand
 * write, so the version check and the write that follows see the same row.
 */
export async function findBrand(tx: Tx, id: string): Promise<BrandRecord> {
  const row = await tx.brand.findUnique({
    where: { id },
    select: { id: true, name: true, slug: true, description: true, isVisible: true, archivedAt: true, version: true },
  });
  if (!row) throw new AppError("NOT_FOUND", "Brand not found.");
  return row;
}

export function assertBrandVersion(brand: BrandRecord, expectedVersion: number): void {
  if (brand.version !== expectedVersion) {
    throw new AppError("VERSION_CONFLICT", "This brand was changed by someone else. Reload and try again.", {
      currentVersion: brand.version,
    });
  }
}

/** New and restored brands go to the end of the list. */
export async function nextBrandSortOrder(tx: Tx): Promise<number> {
  const result = await tx.brand.aggregate({ where: { archivedAt: null }, _max: { sortOrder: true } });
  return (result._max.sortOrder ?? -1) + 1;
}

/** First free slug among `base`, `base-2`, `base-3`… */
export async function freeBrandSlug(tx: Tx, base: string): Promise<string> {
  const rows = await tx.brand.findMany({
    where: { OR: [{ slug: base }, { slug: { startsWith: `${base}-` } }] },
    select: { slug: true },
  });
  return firstFreeSlug(base, new Set(rows.map((row) => row.slug)));
}

export async function assertBrandSlugAvailable(tx: Tx, slug: string, exceptId: string | null): Promise<void> {
  const clash = await tx.brand.findFirst({
    where: { slug, ...(exceptId && { id: { not: exceptId } }) },
    select: { id: true },
  });
  if (clash) {
    const suggestion = await freeBrandSlug(tx, slug);
    throw new AppError("ALREADY_EXISTS", "This slug is already used by another brand.", [
      { path: "slug", message: "This slug is already in use.", suggestion },
    ]);
  }
}
