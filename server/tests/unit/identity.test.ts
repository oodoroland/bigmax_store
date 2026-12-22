import { describe, expect, it } from "vitest";
import { permissionsFor } from "../../src/modules/identity/permissions.js";
import { generateTemporaryPassword, passwordSchema } from "../../src/modules/identity/passwords.js";
import {
  deriveCsrfToken,
  generateSessionToken,
  hashSessionToken,
  isValidCsrfToken,
  isWellFormedSessionToken,
} from "../../src/modules/identity/session-tokens.js";

describe("permissionsFor", () => {
  it("grants owners every permission", () => {
    expect(permissionsFor(["OWNER"])).toContain("staff.manage");
    expect(permissionsFor(["OWNER"])).toContain("payments.verify");
  });

  it("denies by default and unions multiple roles", () => {
    expect(permissionsFor([])).toEqual([]);
    const sales = permissionsFor(["SALES"]);
    expect(sales).not.toContain("staff.manage");
    expect(sales).not.toContain("payments.verify");
    expect(permissionsFor(["SALES", "FINANCE"])).toEqual(expect.arrayContaining(["orders.create_manual", "payments.verify"]));
  });

  it("does not grant matrix cells marked Config by default", () => {
    expect(permissionsFor(["FINANCE"])).not.toContain("refunds.approve");
    expect(permissionsFor(["CATALOG"])).not.toContain("catalog.price");
  });
});

describe("session tokens", () => {
  it("generates 256-bit url-safe tokens that hash to 32 bytes", () => {
    const token = generateSessionToken();
    expect(isWellFormedSessionToken(token)).toBe(true);
    expect(hashSessionToken(token)).toHaveLength(32);
    expect(generateSessionToken()).not.toBe(token);
  });

  it("rejects malformed tokens before any lookup", () => {
    expect(isWellFormedSessionToken(undefined)).toBe(false);
    expect(isWellFormedSessionToken("short")).toBe(false);
    expect(isWellFormedSessionToken(`${"a".repeat(42)}'`)).toBe(false);
  });

  it("binds CSRF tokens to secret and session", () => {
    const token = deriveCsrfToken("secret-a", "session-1");
    expect(isValidCsrfToken("secret-a", "session-1", token)).toBe(true);
    expect(isValidCsrfToken("secret-a", "session-2", token)).toBe(false);
    expect(isValidCsrfToken("secret-b", "session-1", token)).toBe(false);
    expect(isValidCsrfToken("secret-a", "session-1", undefined)).toBe(false);
    expect(isValidCsrfToken("secret-a", "session-1", "x")).toBe(false);
  });
});

describe("passwords", () => {
  it("enforces length bounds", () => {
    expect(passwordSchema.safeParse("short").success).toBe(false);
    expect(passwordSchema.safeParse("a".repeat(12)).success).toBe(true);
    expect(passwordSchema.safeParse("a".repeat(129)).success).toBe(false);
  });

  it("generates unambiguous temporary passwords that satisfy the policy", () => {
    const password = generateTemporaryPassword();
    expect(password).toHaveLength(16);
    expect(password).not.toMatch(/[0O1lI]/);
    expect(passwordSchema.safeParse(password).success).toBe(true);
  });
});
