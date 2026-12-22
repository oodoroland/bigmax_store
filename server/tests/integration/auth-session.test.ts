import { afterAll, beforeAll, describe, expect, it } from "vitest";
import request from "supertest";
import { createTestContext, type TestContext } from "../helpers/test-app.js";
import { cookieAttributes, seedBusiness, seedStaff, signIn } from "../helpers/identity.js";

const ME = "/api/v1/admin/me";
let ctx: TestContext;
let businessId: string;

beforeAll(async () => {
  ctx = await createTestContext();
  businessId = await seedBusiness(ctx.db);
});
afterAll(async () => {
  await ctx.close();
});

describe("authentication", () => {
  it("rejects requests without a session", async () => {
    const res = await request(ctx.app).get(ME);
    expect(res.status).toBe(401);
    expect(res.body.code).toBe("UNAUTHENTICATED");
  });

  it("rejects malformed and unknown tokens and clears the cookie", async () => {
    for (const value of ["garbage", "a".repeat(43), "'; DROP TABLE users; --"]) {
      const res = await request(ctx.app).get(ME).set("Cookie", `bmx_session=${encodeURIComponent(value)}`);
      expect(res.status).toBe(401);
      expect(cookieAttributes(res)).toMatch(/bmx_session=;.*Expires=Thu, 01 Jan 1970/);
    }
  });

  it("returns the current identity with a CSRF token", async () => {
    const staff = await seedStaff(ctx.db, businessId, { roles: ["INVENTORY"] });
    const session = await signIn(ctx.app, staff.email);
    const res = await session.agent.get(ME);
    expect(res.status).toBe(200);
    expect(res.body.user.roles).toEqual(["INVENTORY"]);
    expect(res.body.csrfToken).toBe(session.csrfToken);
  });
});

describe("expiry and revocation", () => {
  it("expires after the idle timeout", async () => {
    const staff = await seedStaff(ctx.db, businessId);
    const session = await signIn(ctx.app, staff.email);
    await ctx.db.$executeRaw`UPDATE sessions SET last_seen_at = now() - interval '31 minutes' WHERE id = ${session.sessionId}::uuid`;
    await session.agent.get(ME).expect(401);
  });

  it("expires at the absolute lifetime even when active", async () => {
    const staff = await seedStaff(ctx.db, businessId);
    const session = await signIn(ctx.app, staff.email);
    await ctx.db.$executeRaw`
      UPDATE sessions SET created_at = now() - interval '13 hours', absolute_expires_at = now() - interval '1 second'
      WHERE id = ${session.sessionId}::uuid`;
    await session.agent.get(ME).expect(401);
  });

  it("refreshes last activity at most once per minute", async () => {
    const staff = await seedStaff(ctx.db, businessId);
    const session = await signIn(ctx.app, staff.email);
    const seen = async () =>
      (await ctx.db.session.findUniqueOrThrow({ where: { id: session.sessionId } })).lastSeenAt.getTime();

    const before = await seen();
    await session.agent.get(ME).expect(200);
    expect(await seen()).toBe(before);

    await ctx.db.$executeRaw`UPDATE sessions SET last_seen_at = now() - interval '5 minutes' WHERE id = ${session.sessionId}::uuid`;
    const stale = await seen();
    await session.agent.get(ME).expect(200);
    expect(await seen()).toBeGreaterThan(stale);
  });

  it("rejects an existing session as soon as the account is disabled", async () => {
    const staff = await seedStaff(ctx.db, businessId);
    const session = await signIn(ctx.app, staff.email);
    await ctx.db.user.update({ where: { id: staff.id }, data: { status: "DISABLED" } });
    await session.agent.get(ME).expect(401);
  });

  it("logout revokes server-side so a copied cookie stops working", async () => {
    const staff = await seedStaff(ctx.db, businessId);
    const session = await signIn(ctx.app, staff.email);
    const res = await session.agent.post("/api/v1/admin/auth/logout");
    expect(res.status).toBe(204);
    expect(cookieAttributes(res)).toMatch(/Expires=Thu, 01 Jan 1970/);
    await request(ctx.app).get(ME).set("Cookie", session.cookie).expect(401);
    const row = await ctx.db.session.findUniqueOrThrow({ where: { id: session.sessionId } });
    expect(row.revokedReason).toBe("LOGOUT");
  });

  it("logout is idempotent without a session", async () => {
    await request(ctx.app).post("/api/v1/admin/auth/logout").expect(204);
    await request(ctx.app).post("/api/v1/admin/auth/logout").set("Cookie", "bmx_session=junk").expect(204);
  });

  it("logout-all revokes every session of the user", async () => {
    const staff = await seedStaff(ctx.db, businessId);
    const a = await signIn(ctx.app, staff.email);
    const b = await signIn(ctx.app, staff.email);
    const res = await a.agent.post("/api/v1/admin/auth/logout-all").set("X-CSRF-Token", a.csrfToken);
    expect(res.status).toBe(200);
    expect(res.body.revokedSessions).toBe(2);
    await b.agent.get(ME).expect(401);
  });
});

describe("own session management", () => {
  it("lists live sessions and marks the current one", async () => {
    const staff = await seedStaff(ctx.db, businessId);
    await signIn(ctx.app, staff.email);
    const current = await signIn(ctx.app, staff.email);
    const res = await current.agent.get(`${ME}/sessions`);
    expect(res.body.items).toHaveLength(2);
    expect(res.body.items.filter((item: { current: boolean }) => item.current)).toHaveLength(1);
  });

  it("revokes one of the user's other sessions", async () => {
    const staff = await seedStaff(ctx.db, businessId);
    const other = await signIn(ctx.app, staff.email);
    const current = await signIn(ctx.app, staff.email);
    await current.agent.delete(`${ME}/sessions/${other.sessionId}`).set("X-CSRF-Token", current.csrfToken).expect(204);
    await other.agent.get(ME).expect(401);
    await current.agent.get(ME).expect(200);
  });

  it("cannot revoke another user's session (404, no probing)", async () => {
    const victim = await signIn(ctx.app, (await seedStaff(ctx.db, businessId)).email);
    const attacker = await signIn(ctx.app, (await seedStaff(ctx.db, businessId)).email);
    const res = await attacker.agent.delete(`${ME}/sessions/${victim.sessionId}`).set("X-CSRF-Token", attacker.csrfToken);
    expect(res.status).toBe(404);
    await victim.agent.get(ME).expect(200);
  });

  it("returns 404 for malformed session ids", async () => {
    const session = await signIn(ctx.app, (await seedStaff(ctx.db, businessId)).email);
    await session.agent.delete(`${ME}/sessions/not-a-uuid`).set("X-CSRF-Token", session.csrfToken).expect(404);
  });
});
