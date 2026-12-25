import { describe, expect, it } from "vitest";
import { firstFreeSlug, slugify, slugSchema, SLUG_MAX_LENGTH } from "../../src/modules/catalog/slugs.js";

describe("slugify", () => {
  it("builds lowercase dash-separated slugs", () => {
    expect(slugify("Phone Cases & Covers")).toBe("phone-cases-and-covers");
    expect(slugify("  iPhone 14 Pro Max ")).toBe("iphone-14-pro-max");
    expect(slugify("Écouteurs sans fil")).toBe("ecouteurs-sans-fil");
    expect(slugify("USB-C -- Cables!!")).toBe("usb-c-cables");
  });

  it("returns empty when nothing usable is left", () => {
    expect(slugify("!!!")).toBe("");
    expect(slugify("手机")).toBe("");
  });

  it("stays within the length limit without a trailing dash", () => {
    const slug = slugify(`${"a".repeat(79)} b`);
    expect(slug.length).toBeLessThanOrEqual(SLUG_MAX_LENGTH);
    expect(slug.endsWith("-")).toBe(false);
  });
});

describe("firstFreeSlug", () => {
  it("returns the base when free, otherwise the first free numbered slug", () => {
    expect(firstFreeSlug("cases", new Set())).toBe("cases");
    expect(firstFreeSlug("cases", new Set(["cases", "cases-2"]))).toBe("cases-3");
  });

  it("truncates long bases so the suffix fits", () => {
    const base = "a".repeat(SLUG_MAX_LENGTH);
    const slug = firstFreeSlug(base, new Set([base]));
    expect(slug).toHaveLength(SLUG_MAX_LENGTH);
    expect(slug.endsWith("-2")).toBe(true);
  });
});

describe("slugSchema", () => {
  it("accepts valid slugs and normalizes case", () => {
    expect(slugSchema.parse(" Phone-Cases ")).toBe("phone-cases");
  });

  it("rejects invalid shapes", () => {
    for (const bad of ["", "a--b", "-a", "a-", "a b", "a_b"]) {
      expect(slugSchema.safeParse(bad).success).toBe(false);
    }
  });
});
