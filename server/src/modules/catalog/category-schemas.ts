import { z } from "zod";
import { descriptionSchema, expectedVersionSchema, hasChange, nameSchema, orderedIdsSchema } from "./catalog-fields.js";
import { slugSchema } from "./slugs.js";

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
    expectedVersion: expectedVersionSchema,
  })
  .refine(hasChange, { message: "Provide at least one field to change." });

export const reorderCategoriesSchema = z.strictObject({
  parentId: z.uuid().nullable(),
  orderedIds: orderedIdsSchema,
});

export type CreateCategoryInput = z.output<typeof createCategorySchema>;
export type UpdateCategoryInput = z.output<typeof updateCategorySchema>;
export type ReorderCategoriesInput = z.output<typeof reorderCategoriesSchema>;
