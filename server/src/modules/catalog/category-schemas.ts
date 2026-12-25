import { z } from "zod";
import { slugSchema } from "./slugs.js";

/** Internal whitespace collapsed so "Phone  Cases" and "Phone Cases" are the same sibling name. */
const nameSchema = z
  .string()
  .transform((value) => value.replace(/\s+/g, " ").trim())
  .pipe(z.string().min(1, "Name is required.").max(80, "Use at most 80 characters."));

/** Plain text (ADR-017 §2.8). Blank means no description. */
const descriptionSchema = z
  .string()
  .trim()
  .max(500, "Use at most 500 characters.")
  .transform((value) => (value === "" ? null : value))
  .nullable();

const expectedVersion = z.number().int().min(1);

export const createCategorySchema = z.strictObject({
  name: nameSchema,
  /** Omitted: generated from the name (with -2, -3… if taken). */
  slug: slugSchema.optional(),
  parentId: z.uuid().nullable().default(null),
  description: descriptionSchema.default(null),
  isVisible: z.boolean().default(true),
});

export const updateCategorySchema = z
  .strictObject({
    name: nameSchema.optional(),
    slug: slugSchema.optional(),
    parentId: z.uuid().nullable().optional(),
    description: descriptionSchema.optional(),
    isVisible: z.boolean().optional(),
    expectedVersion,
  })
  .refine(
    ({ expectedVersion: _version, ...fields }) => Object.values(fields).some((value) => value !== undefined),
    { message: "Provide at least one field to change." },
  );

export const reorderCategoriesSchema = z.strictObject({
  parentId: z.uuid().nullable(),
  orderedIds: z
    .array(z.uuid())
    .min(1)
    .max(500)
    .refine((ids) => new Set(ids).size === ids.length, "Ids must not repeat."),
});

export const categoryVersionSchema = z.strictObject({ expectedVersion });

/** DELETE carries the version in the query string (bodies on DELETE are unreliable through proxies). */
export const categoryDeleteQuerySchema = z.strictObject({ expectedVersion: z.coerce.number().int().min(1) });

export const listCategoriesQuerySchema = z.strictObject({
  archived: z.enum(["true", "false"]).default("false").transform((value) => value === "true"),
});

export type CreateCategoryInput = z.output<typeof createCategorySchema>;
export type UpdateCategoryInput = z.output<typeof updateCategorySchema>;
export type ReorderCategoriesInput = z.output<typeof reorderCategoriesSchema>;
