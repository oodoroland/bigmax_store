import { afterAll, beforeAll, describe, expect, it } from "vitest";
import request from "supertest";
import { createTestContext, type TestContext } from "../helpers/test-app.js";

describe("readiness with dependency outages", () => {
  let ctx: TestContext;

  beforeAll(async () => {
    ctx = await createTestContext({ REDIS_URL: "redis://127.0.0.1:1/0" });
  });

  afterAll(async () => {
    await ctx.close();
  });

  it("stays ready but degraded when Redis is down", async () => {
    const res = await request(ctx.app).get("/health/ready");
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ status: "degraded", checks: { database: "up", redis: "down" } });
  });

  it("keeps serving API requests when the limiter store is down (fail open)", async () => {
    const res = await request(ctx.app).get("/api/v1/does-not-exist");
    expect(res.status).toBe(404);
  });
});

describe("readiness when PostgreSQL is down", () => {
  let ctx: TestContext;

  beforeAll(async () => {
    ctx = await createTestContext({ DATABASE_URL: "postgresql://bigmax:wrong@127.0.0.1:1/bigmax_test" });
  });

  afterAll(async () => {
    await ctx.close();
  });

  it("reports unavailable with 503", async () => {
    const res = await request(ctx.app).get("/health/ready");
    expect(res.status).toBe(503);
    expect(res.body.status).toBe("unavailable");
    expect(res.body.checks.database).toBe("down");
  });
});
