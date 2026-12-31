import { z } from "zod";
import { descriptionSchema, expectedVersionSchema, hasChange, nameSchema, orderedIdsSchema } from "./catalog-fields.js";
import { slugSchema } from "./slugs.js";

export const createBrandSchema = z.strictObject({
  name: nameSchema,
  /** Omitted: generated from the name (with -2, -3… if taken). */
  slug: slugSchema.optional(),
  description: descriptionSchema.default(null),
  isVisible: z.boolean().default(true),
});

export const updateBrandSchema = z
  .strictObject({
    name: nameSchema.optional(),
    slug: slugSchema.optional(),
    description: descriptionSchema.optional(),
    isVisible: z.boolean().optional(),
    expectedVersion: expectedVersionSchema,
  })
  .refine(hasChange, { message: "Provide at least one field to change." });

export const reorderBrandsSchema = z.strictObject({ orderedIds: orderedIdsSchema });

export type CreateBrandInput = z.output<typeof createBrandSchema>;
export type UpdateBrandInput = z.output<typeof updateBrandSchema>;
export type ReorderBrandsInput = z.output<typeof reorderBrandsSchema>;
