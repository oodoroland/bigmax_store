import { SLUG_MAX_LENGTH, SLUG_PATTERN } from "@/lib/catalog/slug";

/** Same limits as the server (server/src/modules/catalog/catalog-fields.ts). */
export const NAME_MAX_LENGTH = 80;
export const DESCRIPTION_MAX_LENGTH = 500;

/** Fields every catalog entry (category, brand) has. */
export interface CatalogFieldValues {
  name: string;
  description: string;
  isVisible: boolean;
  /** "" on create means "generate from the name". */
  slug: string;
}

type CatalogFieldErrors = Partial<Record<"name" | "slug" | "description", string>>;

/** Same normalisation as the server, so "Phone  Cases " counts as unchanged. */
export const normalizeName = (name: string) => name.replace(/\s+/g, " ").trim();

export const normalizeSlug = (slug: string) => slug.trim().toLowerCase();

/** Quick checks before sending; the server repeats every rule. */
export function validateCatalogFields(values: CatalogFieldValues, editing: boolean): CatalogFieldErrors {
  const errors: CatalogFieldErrors = {};
  const name = normalizeName(values.name);
  if (name === "") errors.name = "Name is required.";
  else if (name.length > NAME_MAX_LENGTH) errors.name = `Use at most ${NAME_MAX_LENGTH} characters.`;

  const slug = normalizeSlug(values.slug);
  if (slug === "") {
    if (editing) errors.slug = "Slug is required.";
  } else if (slug.length > SLUG_MAX_LENGTH) errors.slug = `Use at most ${SLUG_MAX_LENGTH} characters.`;
  else if (!SLUG_PATTERN.test(slug)) errors.slug = "Use lowercase letters, numbers and single dashes.";

  if (values.description.trim().length > DESCRIPTION_MAX_LENGTH) {
    errors.description = `Use at most ${DESCRIPTION_MAX_LENGTH} characters.`;
  }
  return errors;
}

/** True when any field differs from the values the form opened with. */
export function hasChanges<V extends object>(values: V, start: V): boolean {
  return (Object.keys(start) as (keyof V)[]).some((field) => values[field] !== start[field]);
}
