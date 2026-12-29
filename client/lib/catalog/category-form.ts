import type { Category, CreateCategoryInput, UpdateCategoryInput } from "@/lib/api/categories";
import { SLUG_MAX_LENGTH, SLUG_PATTERN } from "@/lib/catalog/slug";

export const NAME_MAX_LENGTH = 80;
export const DESCRIPTION_MAX_LENGTH = 500;

export interface CategoryFormValues {
  name: string;
  /** "" means top level. */
  parentId: string;
  description: string;
  isVisible: boolean;
  /** "" on create means "generate from the name". */
  slug: string;
}

export type CategoryField = keyof CategoryFormValues;
export type CategoryFormErrors = Partial<Record<CategoryField, string>>;

/** Same normalisation as the server, so "Phone  Cases " counts as unchanged. */
const normalizeName = (name: string) => name.replace(/\s+/g, " ").trim();

export function initialValues(category: Category | null): CategoryFormValues {
  return {
    name: category?.name ?? "",
    parentId: category?.parentId ?? "",
    description: category?.description ?? "",
    isVisible: category?.isVisible ?? true,
    slug: category?.slug ?? "",
  };
}

/** Quick checks before sending; the server repeats every rule. */
export function validateCategory(values: CategoryFormValues, editing: boolean): CategoryFormErrors {
  const errors: CategoryFormErrors = {};
  const name = normalizeName(values.name);
  if (name === "") errors.name = "Name is required.";
  else if (name.length > NAME_MAX_LENGTH) errors.name = `Use at most ${NAME_MAX_LENGTH} characters.`;

  const slug = values.slug.trim().toLowerCase();
  if (slug === "") {
    if (editing) errors.slug = "Slug is required.";
  } else if (slug.length > SLUG_MAX_LENGTH) errors.slug = `Use at most ${SLUG_MAX_LENGTH} characters.`;
  else if (!SLUG_PATTERN.test(slug)) errors.slug = "Use lowercase letters, numbers and single dashes.";

  if (values.description.trim().length > DESCRIPTION_MAX_LENGTH) {
    errors.description = `Use at most ${DESCRIPTION_MAX_LENGTH} characters.`;
  }
  return errors;
}

export function toCreateInput(values: CategoryFormValues): CreateCategoryInput {
  const slug = values.slug.trim().toLowerCase();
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

export function isDirty(values: CategoryFormValues, base: Category | null): boolean {
  const start = initialValues(base);
  return (Object.keys(start) as CategoryField[]).some((field) => values[field] !== start[field]);
}
