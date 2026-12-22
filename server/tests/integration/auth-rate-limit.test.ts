import { afterAll, beforeAll, describe, expect, it } from "vitest";
import request from "supertest";
import { createTestContext, type TestContext } from "../helpers/test-app.js";

const LOGIN = "/api/v1/admin/auth/login";

describe("login rate limit", () => {
  let ctx: TestContext;
  beforeAll(async () => {
    ctx = await createTestContext({ LOGIN_RATE_LIMIT: "3" });
  });
  afterAll(async () => {
    await ctx.close();
  });

  it("returns RATE_LIMITED once the per-IP limit is reached", async () => {
    for (let attempt = 0; attempt < 3; attempt += 1) {
      await request(ctx.app).post(LOGIN).send({ email: "x@test.bigmax", password: "nope" }).expect(401);
    }
    const res = await request(ctx.app).post(LOGIN).send({ email: "x@test.bigmax", password: "nope" });
    expect(res.status).toBe(429);
    expect(res.body.code).toBe("RATE_LIMITED");
  });
});

describe("login when Redis is down", () => {
  let ctx: TestContext;
  beforeAll(async () => {
    ctx = await createTestContext({ REDIS_URL: "redis://127.0.0.1:1/0" });
  });
  afterAll(async () => {
    await ctx.close();
  });

  it("fails closed with SERVICE_UNAVAILABLE instead of allowing unbounded guessing", async () => {
    const res = await request(ctx.app).post(LOGIN).send({ email: "x@test.bigmax", password: "nope" });
    expect(res.status).toBe(503);
    expect(res.body.code).toBe("SERVICE_UNAVAILABLE");
  });
});
