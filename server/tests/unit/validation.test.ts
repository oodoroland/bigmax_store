import { describe, expect, it } from "vitest";
import { z } from "zod";
import { parseInput } from "../../src/shared/validation.js";
import { AppError } from "../../src/shared/errors.js";

const schema = z.strictObject({ name: z.string().min(1), qty: z.number().int().positive() });

describe("parseInput", () => {
  it("returns typed data for valid input", () => {
    expect(parseInput(schema, { name: "Case", qty: 2 })).toEqual({ name: "Case", qty: 2 });
  });

  it("throws VALIDATION_FAILED with field paths", () => {
    try {
      parseInput(schema, { name: "", qty: 0 });
      expect.unreachable();
    } catch (error) {
      expect(error).toBeInstanceOf(AppError);
      const appError = error as AppError;
      expect(appError.code).toBe("VALIDATION_FAILED");
      expect(appError.status).toBe(400);
      expect(appError.details).toEqual([
        expect.objectContaining({ path: "name" }),
        expect.objectContaining({ path: "qty" }),
      ]);
    }
  });

  it("rejects unknown fields to prevent mass assignment", () => {
    expect(() => parseInput(schema, { name: "Case", qty: 1, unitPriceMinor: "1" })).toThrow(AppError);
  });
});
