import type { z } from "zod";
import { AppError } from "./errors.js";

export interface FieldIssue {
  path: string;
  message: string;
}

/**
 * Validates untrusted input against a schema. Use strict object schemas (z.strictObject)
 * for request bodies so protected fields cannot be mass-assigned (§9).
 */
export function parseInput<Schema extends z.ZodType>(schema: Schema, input: unknown): z.output<Schema> {
  const result = schema.safeParse(input);
  if (result.success) return result.data;

  const issues: FieldIssue[] = result.error.issues.map((issue) => ({
    path: issue.path.join("."),
    message: issue.message,
  }));
  throw new AppError("VALIDATION_FAILED", "Some fields are invalid.", issues);
}
