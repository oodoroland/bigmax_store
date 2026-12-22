import { describe, expect, it } from "vitest";
import { loadEnv } from "../../src/config/env.js";

const valid = {
  DATABASE_URL: "postgresql://user:secret-value@localhost:5432/db",
  REDIS_URL: "redis://localhost:6379/0",
  APP_ORIGINS: "http://localhost:3000, https://shop.example.com",
  SESSION_SECRET: "a-sufficiently-long-session-secret-value-123",
};

describe("loadEnv", () => {
  it("applies defaults and parses the origin list", () => {
    const env = loadEnv(valid);
    expect(env.PORT).toBe(4000);
    expect(env.NODE_ENV).toBe("development");
    expect(env.APP_ORIGINS).toEqual(["http://localhost:3000", "https://shop.example.com"]);
  });

  it("names invalid fields without echoing secret values", () => {
    const run = () => loadEnv({ ...valid, DATABASE_URL: "mysql://user:secret-value@x/db", PORT: "99999" });
    expect(run).toThrow(/DATABASE_URL/);
    expect(run).toThrow(/PORT/);
    expect(run).not.toThrow(/secret-value/);
  });

  it("rejects a missing Redis URL", () => {
    expect(() => loadEnv({ ...valid, REDIS_URL: undefined })).toThrow(/REDIS_URL/);
  });
});
