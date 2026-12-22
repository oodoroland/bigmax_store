import { z } from "zod";
import { AppError } from "../shared/errors.js";

const uuid = z.uuid();

/** Malformed ids are reported as not found: callers learn nothing about id formats or existence. */
export function idParam(value: string | string[] | undefined, label = "Resource"): string {
  const result = uuid.safeParse(value);
  if (!result.success) throw new AppError("NOT_FOUND", `${label} not found.`);
  return result.data;
}
