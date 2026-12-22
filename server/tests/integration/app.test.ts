import { afterAll, beforeAll, describe, expect, it } from "vitest";
import request from "supertest";
import { createTestContext, type TestContext } from "../helpers/test-app.js";

let ctx: TestContext;

beforeAll(async () => {
  ctx = await createTestContext();
});

afterAll(async () => {
  await ctx.close();
});

describe("health", () => {
  it("reports liveness", async () => {
    const res = await request(ctx.app).get("/health/live");
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ status: "ok" });
  });

  it("reports ready when PostgreSQL and Redis are up", async () => {
    const res = await request(ctx.app).get("/health/ready");
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ status: "ok", checks: { database: "up", redis: "up" } });
  });
});

describe("request correlation", () => {
  it("generates a request id when none is supplied", async () => {
    const res = await request(ctx.app).get("/health/live");
    expect(res.headers["x-request-id"]).toMatch(/^[0-9a-f-]{36}$/);
  });

  it("never adopts a caller-supplied request id", async () => {
    const res = await request(ctx.app).get("/health/live").set("X-Request-Id", "edge-req-12345");
    expect(res.headers["x-request-id"]).toMatch(/^[0-9a-f-]{36}$/);
  });

  it("does not echo a malformed inbound request id", async () => {
    const res = await request(ctx.app).get("/health/live").set("X-Request-Id", "<script>alert(1)</script>");
    expect(res.headers["x-request-id"]).not.toContain("<");
  });
});

describe("error contract", () => {
  it("returns a catalog 404 with request id for unknown routes", async () => {
    const res = await request(ctx.app).get("/api/v1/does-not-exist");
    expect(res.status).toBe(404);
    expect(res.body).toEqual({
      code: "NOT_FOUND",
      message: "Resource not found.",
      requestId: res.headers["x-request-id"],
    });
  });

  it("rejects malformed JSON with VALIDATION_FAILED and no parser internals", async () => {
    const res = await request(ctx.app)
      .post("/api/v1/anything")
      .set("Content-Type", "application/json")
      .send('{"broken":');
    expect(res.status).toBe(400);
    expect(res.body.code).toBe("VALIDATION_FAILED");
    expect(JSON.stringify(res.body)).not.toMatch(/SyntaxError|at JSON/);
  });

  it("rejects oversized bodies with PAYLOAD_TOO_LARGE", async () => {
    const res = await request(ctx.app)
      .post("/api/v1/anything")
      .set("Content-Type", "application/json")
      .send(JSON.stringify({ blob: "x".repeat(150_000) }));
    expect(res.status).toBe(413);
    expect(res.body.code).toBe("PAYLOAD_TOO_LARGE");
  });
});

describe("security headers and cross-origin policy", () => {
  it("sets hardening headers and hides the framework", async () => {
    const res = await request(ctx.app).get("/health/live");
    expect(res.headers["x-powered-by"]).toBeUndefined();
    expect(res.headers["x-content-type-options"]).toBe("nosniff");
    expect(res.headers["strict-transport-security"]).toBeDefined();
    expect(res.headers["content-security-policy"]).toBeDefined();
  });

  it("grants no CORS access to any origin (same-origin deployment)", async () => {
    for (const origin of ["http://localhost:3000", "https://evil.example"]) {
      const res = await request(ctx.app).get("/health/live").set("Origin", origin);
      expect(res.headers["access-control-allow-origin"]).toBeUndefined();
      expect(res.headers["access-control-allow-credentials"]).toBeUndefined();
    }
  });
});

describe("api rate limit", () => {
  it("advertises the limit policy on API routes", async () => {
    const res = await request(ctx.app).get("/api/v1/does-not-exist");
    expect(res.headers["ratelimit-policy"]).toMatch(/300/);
  });
});
