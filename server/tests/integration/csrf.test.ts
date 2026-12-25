import { afterAll, beforeAll, describe, expect, it } from "vitest";
import request from "supertest";
import { createTestContext, type TestContext } from "../helpers/test-app.js";
import { seedStaff, signIn, TEST_PASSWORD } from "../helpers/identity.js";

const LOGOUT_ALL = "/api/v1/admin/auth/logout-all";
let ctx: TestContext;

beforeAll(async () => {
  ctx = await createTestContext();
});
afterAll(async () => {
  await ctx.close();
});

describe("CSRF token (session-bound)", () => {
  it("rejects state-changing requests without the token", async () => {
    const session = await signIn(ctx.app, (await seedStaff(ctx.db)).email);
    const res = await session.agent.post(LOGOUT_ALL);
    expect(res.status).toBe(403);
    expect(res.body.code).toBe("CSRF_REJECTED");
  });

  it("rejects a token issued to a different session", async () => {
    const staff = await seedStaff(ctx.db);
    const a = await signIn(ctx.app, staff.email);
    const b = await signIn(ctx.app, staff.email);
    await a.agent.post(LOGOUT_ALL).set("X-CSRF-Token", b.csrfToken).expect(403);
  });

  it("does not require the token for safe methods", async () => {
    const session = await signIn(ctx.app, (await seedStaff(ctx.db)).email);
    await session.agent.get("/api/v1/admin/me").expect(200);
  });
});

describe("origin check (applies before authentication, including login)", () => {
  it("rejects login from a foreign origin", async () => {
    const staff = await seedStaff(ctx.db);
    const res = await request(ctx.app)
      .post("/api/v1/admin/auth/login")
      .set("Origin", "https://evil.example")
      .send({ email: staff.email, password: TEST_PASSWORD });
    expect(res.status).toBe(403);
    expect(res.body.code).toBe("CSRF_REJECTED");
    expect(res.headers["set-cookie"]).toBeUndefined();
  });

  it("rejects the opaque 'null' origin and cross-site fetch metadata", async () => {
    await request(ctx.app).post("/api/v1/admin/auth/logout").set("Origin", "null").expect(403);
    await request(ctx.app).post("/api/v1/admin/auth/logout").set("Sec-Fetch-Site", "cross-site").expect(403);
  });

  it("accepts the configured app origin and same-origin fetch metadata", async () => {
    const staff = await seedStaff(ctx.db);
    await request(ctx.app)
      .post("/api/v1/admin/auth/login")
      .set("Origin", "http://localhost:3000")
      .set("Sec-Fetch-Site", "same-origin")
      .send({ email: staff.email, password: TEST_PASSWORD })
      .expect(200);
  });
});
