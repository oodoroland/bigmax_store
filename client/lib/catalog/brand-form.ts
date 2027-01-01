import type { Brand, CreateBrandInput, UpdateBrandInput } from "@/lib/api/brands";
import {
  hasChanges,
  normalizeName,
  normalizeSlug,
  validateCatalogFields,
  type CatalogFieldValues,
} from "@/lib/catalog/catalog-form";

export type BrandFormValues = CatalogFieldValues;
export type BrandField = keyof BrandFormValues;
export type BrandFormErrors = Partial<Record<BrandField, string>>;

export function initialBrandValues(brand: Brand | null): BrandFormValues {
  return {
    name: brand?.name ?? "",
    description: brand?.description ?? "",
    isVisible: brand?.isVisible ?? true,
    slug: brand?.slug ?? "",
  };
}

export const validateBrand = (values: BrandFormValues, editing: boolean): BrandFormErrors =>
  validateCatalogFields(values, editing);

export function toCreateBrandInput(values: BrandFormValues): CreateBrandInput {
  const slug = normalizeSlug(values.slug);
  return {
    name: normalizeName(values.name),
    ...(slug !== "" && { slug }),
    description: values.description.trim() || null,
    isVisible: values.isVisible,
  };
}

/** Only what changed since the form opened; null when nothing did. */
export function toUpdateBrandInput(values: BrandFormValues, base: Brand): UpdateBrandInput | null {
  const next = toCreateBrandInput(values);
  const input: UpdateBrandInput = { expectedVersion: base.version };
  if (next.name !== base.name) input.name = next.name;
  if ((next.slug ?? "") !== base.slug) input.slug = next.slug;
  if (next.description !== base.description) input.description = next.description;
  if (next.isVisible !== base.isVisible) input.isVisible = next.isVisible;
  return Object.keys(input).length > 1 ? input : null;
}

export const isBrandDirty = (values: BrandFormValues, base: Brand | null) => hasChanges(values, initialBrandValues(base));
