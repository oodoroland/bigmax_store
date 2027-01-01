import { z } from "zod";

/** Input rules shared by categories and brands (ADR-017 §2.8), matching the database CHECKs. */

/** Internal whitespace collapsed so "Phone  Cases" and "Phone Cases" count as the same name. */
export const nameSchema = z
  .string()
  .transform((value) => value.replace(/\s+/g, " ").trim())
  .pipe(z.string().min(1, "Name is required.").max(80, "Use at most 80 characters."));

/** Plain text. Blank means no description. */
export const descriptionSchema = z
  .string()
  .trim()
  .max(500, "Use at most 500 characters.")
  .transform((value) => (value === "" ? null : value))
  .nullable();

export const expectedVersionSchema = z.number().int().min(1);

/** Body of archive and restore. */
export const versionBodySchema = z.strictObject({ expectedVersion: expectedVersionSchema });

/** DELETE carries the version in the query string (bodies on DELETE are unreliable through proxies). */
export const deleteQuerySchema = z.strictObject({ expectedVersion: z.coerce.number().int().min(1) });

export const listQuerySchema = z.strictObject({
  archived: z.enum(["true", "false"]).default("false").transform((value) => value === "true"),
});

/** Ids of one list in display order; the service checks they are exactly the current active rows. */
export const orderedIdsSchema = z
  .array(z.uuid())
  .min(1)
  .max(500)
  .refine((ids) => new Set(ids).size === ids.length, "Ids must not repeat.");

/** PATCH bodies must change something besides the version. */
export function hasChange({ expectedVersion: _version, ...fields }: { expectedVersion: number }): boolean {
  return Object.values(fields).some((value) => value !== undefined);
}
