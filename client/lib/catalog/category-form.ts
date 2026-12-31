import type { Category, CreateCategoryInput, UpdateCategoryInput } from "@/lib/api/categories";
import {
  hasChanges,
  normalizeName,
  normalizeSlug,
  validateCatalogFields,
  type CatalogFieldValues,
} from "@/lib/catalog/catalog-form";

export interface CategoryFormValues extends CatalogFieldValues {
  /** "" means top level. */
  parentId: string;
}

export type CategoryField = keyof CategoryFormValues;
export type CategoryFormErrors = Partial<Record<CategoryField, string>>;

export function initialValues(category: Category | null): CategoryFormValues {
  return {
    name: category?.name ?? "",
    parentId: category?.parentId ?? "",
    description: category?.description ?? "",
    isVisible: category?.isVisible ?? true,
    slug: category?.slug ?? "",
  };
}

export const validateCategory = (values: CategoryFormValues, editing: boolean): CategoryFormErrors =>
  validateCatalogFields(values, editing);

export function toCreateInput(values: CategoryFormValues): CreateCategoryInput {
  const slug = normalizeSlug(values.slug);
  return {
    name: normalizeName(values.name),
    ...(slug !== "" && { slug }),
    parentId: values.parentId || null,
    description: values.description.trim() || null,
    isVisible: values.isVisible,
  };
}

/** Only what changed since the form opened; null when nothing did. */
export function toUpdateInput(values: CategoryFormValues, base: Category): UpdateCategoryInput | null {
  const next = toCreateInput(values);
  const input: UpdateCategoryInput = { expectedVersion: base.version };
  if (next.name !== base.name) input.name = next.name;
  if ((next.slug ?? "") !== base.slug) input.slug = next.slug;
  if (next.parentId !== base.parentId) input.parentId = next.parentId;
  if (next.description !== base.description) input.description = next.description;
  if (next.isVisible !== base.isVisible) input.isVisible = next.isVisible;
  return Object.keys(input).length > 1 ? input : null;
}

export const isDirty = (values: CategoryFormValues, base: Category | null) => hasChanges(values, initialValues(base));
