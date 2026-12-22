import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { randomUUID } from "node:crypto";
import request from "supertest";
import { createTestContext, type TestContext } from "../helpers/test-app.js";
import { seedBusiness, seedStaff, signIn, type SignedIn } from "../helpers/identity.js";

const STAFF = "/api/v1/admin/staff";
let ctx: TestContext;
let businessId: string;
let owner: SignedIn;

beforeAll(async () => {
  ctx = await createTestContext();
  businessId = await seedBusiness(ctx.db);
  owner = await signIn(ctx.app, (await seedStaff(ctx.db, businessId, { roles: ["OWNER"] })).email);
});
afterAll(async () => {
  await ctx.close();
});

const post = (session: SignedIn, path: string, body: object = {}) =>
  session.agent.post(path).set("X-CSRF-Token", session.csrfToken).send(body);
const patch = (session: SignedIn, path: string, body: object) =>
  session.agent.patch(path).set("X-CSRF-Token", session.csrfToken).send(body);

describe("authorization", () => {
  it("denies non-owners and records the denial (T18 pattern)", async () => {
    const sales = await seedStaff(ctx.db, businessId, { roles: ["SALES", "FINANCE"] });
    const session = await signIn(ctx.app, sales.email);
    const res = await session.agent.get(STAFF);
    expect(res.status).toBe(403);
    expect(res.body.code).toBe("FORBIDDEN");
    const denial = await ctx.db.auditEvent.findFirst({ where: { actorId: sales.id, action: "access.denied" } });
    expect(denial?.reason).toBe("MISSING_PERMISSION:staff.manage");
  });

  it("hides staff of other businesses (404, not 403)", async () => {
    const otherBusiness = await seedBusiness(ctx.db);
    const outsider = await seedStaff(ctx.db, otherBusiness, { roles: ["SALES"] });
    await owner.agent.get(`${STAFF}/${outsider.id}`).expect(404);
    await patch(owner, `${STAFF}/${outsider.id}`, { status: "DISABLED", expectedVersion: 1 }).expect(404);
    const list = await owner.agent.get(`${STAFF}?limit=100`);
    expect(list.body.items.map((item: { id: string }) => item.id)).not.toContain(outsider.id);
  });
});

describe("create staff", () => {
  it("creates staff with a one-time temporary password that forces a change", async () => {
    const local = `New.Cashier.${randomUUID().slice(0, 8)}`;
    const email = `${local.toLowerCase()}@test.bigmax`;
    const res = await post(owner, STAFF, { email: `  ${local}@Test.BigMax `, name: " Ama ", roles: ["SALES"] });
    expect(res.status).toBe(201);
    expect(res.body.staff).toMatchObject({ email, name: "Ama", roles: ["SALES"], mustChangePassword: true, version: 1 });
    expect(res.body.temporaryPassword).toMatch(/^[A-Za-z2-9]{16}$/);
    expect(JSON.stringify(res.body)).not.toMatch(/argon2|passwordHash/);

    const login = await request(ctx.app)
      .post("/api/v1/admin/auth/login")
      .send({ email, password: res.body.temporaryPassword });
    expect(login.body.user.mustChangePassword).toBe(true);
  });

  it("rejects duplicate emails case-insensitively with a field error", async () => {
    const local = `dup-${randomUUID().slice(0, 8)}`;
    await post(owner, STAFF, { email: `${local}@test.bigmax`, name: "One", roles: ["SALES"] }).expect(201);
    const res = await post(owner, STAFF, { email: `${local.toUpperCase()}@test.bigmax`, name: "Two", roles: ["SALES"] });
    expect(res.status).toBe(409);
    expect(res.body.code).toBe("ALREADY_EXISTS");
    expect(res.body.details[0].path).toBe("email");
  });

  it("validates roles and rejects unknown fields", async () => {
    expect((await post(owner, STAFF, { email: "r1@test.bigmax", name: "X", roles: [] })).status).toBe(400);
    expect((await post(owner, STAFF, { email: "r2@test.bigmax", name: "X", roles: ["ADMIN"] })).status).toBe(400);
    expect((await post(owner, STAFF, { email: "r3@test.bigmax", name: "X", roles: ["SALES", "SALES"] })).status).toBe(400);
    const extra = await post(owner, STAFF, { email: "r4@test.bigmax", name: "X", roles: ["SALES"], status: "ACTIVE" });
    expect(extra.status).toBe(400);
  });
});

describe("list staff", () => {
  it("paginates newest first with a cursor", async () => {
    const business = await seedBusiness(ctx.db);
    const boss = await seedStaff(ctx.db, business, { roles: ["OWNER"] });
    for (let index = 0; index < 4; index += 1) await seedStaff(ctx.db, business, { roles: ["SALES"] });
    const session = await signIn(ctx.app, boss.email);

    const first = await session.agent.get(`${STAFF}?limit=3`);
    expect(first.body.items).toHaveLength(3);
    expect(first.body.nextCursor).toEqual(expect.any(String));
    const second = await session.agent.get(`${STAFF}?limit=3&cursor=${first.body.nextCursor}`);
    expect(second.body.items).toHaveLength(2);
    expect(second.body.nextCursor).toBeNull();
    const ids = [...first.body.items, ...second.body.items].map((item: { id: string }) => item.id);
    expect(new Set(ids).size).toBe(5);

    expect((await session.agent.get(`${STAFF}?limit=500`)).status).toBe(400);
    expect((await session.agent.get(`${STAFF}?cursor=nope`)).status).toBe(400);
  });
});

describe("update staff", () => {
  it("changes roles, revokes the member's sessions and audits previous/new values", async () => {
    const member = await seedStaff(ctx.db, businessId, { roles: ["SALES"] });
    const memberSession = await signIn(ctx.app, member.email);
    const res = await patch(owner, `${STAFF}/${member.id}`, { roles: ["SALES", "FULFILLMENT"], expectedVersion: 1 });
    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({ roles: ["SALES", "FULFILLMENT"], version: 2 });
    await memberSession.agent.get("/api/v1/admin/me").expect(401);

    const audit = await ctx.db.auditEvent.findFirstOrThrow({ where: { targetId: member.id, action: "staff.update" } });
    expect(audit.metadata).toMatchObject({ previous: { roles: ["SALES"] }, next: { roles: ["SALES", "FULFILLMENT"] } });
  });

  it("renaming does not revoke sessions", async () => {
    const member = await seedStaff(ctx.db, businessId, { roles: ["SALES"] });
    const memberSession = await signIn(ctx.app, member.email);
    await patch(owner, `${STAFF}/${member.id}`, { name: "Renamed", expectedVersion: 1 }).expect(200);
    await memberSession.agent.get("/api/v1/admin/me").expect(200);
  });

  it("disabling blocks login and kills sessions; re-enabling clears lockout", async () => {
    const member = await seedStaff(ctx.db, businessId, { roles: ["SALES"] });
    const memberSession = await signIn(ctx.app, member.email);
    await patch(owner, `${STAFF}/${member.id}`, { status: "DISABLED", expectedVersion: 1 }).expect(200);
    await memberSession.agent.get("/api/v1/admin/me").expect(401);
    await request(ctx.app).post("/api/v1/admin/auth/login").send({ email: member.email, password: member.password }).expect(401);

    await ctx.db.user.update({ where: { id: member.id }, data: { failedLoginCount: 5, lockedUntil: new Date(Date.now() + 600_000) } });
    await patch(owner, `${STAFF}/${member.id}`, { status: "ACTIVE", expectedVersion: 2 }).expect(200);
    await request(ctx.app).post("/api/v1/admin/auth/login").send({ email: member.email, password: member.password }).expect(200);
  });

  it("rejects stale versions with VERSION_CONFLICT and changes nothing", async () => {
    const member = await seedStaff(ctx.db, businessId, { roles: ["SALES"] });
    await patch(owner, `${STAFF}/${member.id}`, { name: "First", expectedVersion: 1 }).expect(200);
    const stale = await patch(owner, `${STAFF}/${member.id}`, { name: "Second", expectedVersion: 1 });
    expect(stale.status).toBe(409);
    expect(stale.body).toMatchObject({ code: "VERSION_CONFLICT", details: { currentVersion: 2 } });
    expect((await ctx.db.user.findUniqueOrThrow({ where: { id: member.id } })).name).toBe("First");
  });

  it("forbids changing your own roles or status, and empty patches", async () => {
    const me = await owner.agent.get("/api/v1/admin/me");
    const res = await patch(owner, `${STAFF}/${me.body.user.id}`, { status: "DISABLED", expectedVersion: 1 });
    expect(res.status).toBe(422);
    expect((await patch(owner, `${STAFF}/${me.body.user.id}`, { expectedVersion: 1 })).status).toBe(400);
  });
});

describe("owner safety under concurrency", () => {
  it("two owners disabling each other at the same time: exactly one succeeds", async () => {
    const business = await seedBusiness(ctx.db);
    const a = await seedStaff(ctx.db, business, { roles: ["OWNER"] });
    const b = await seedStaff(ctx.db, business, { roles: ["OWNER"] });
    const [sessionA, sessionB] = await Promise.all([signIn(ctx.app, a.email), signIn(ctx.app, b.email)]);

    const results = await Promise.all([
      patch(sessionA, `${STAFF}/${b.id}`, { status: "DISABLED", expectedVersion: 1 }),
      patch(sessionB, `${STAFF}/${a.id}`, { status: "DISABLED", expectedVersion: 1 }),
    ]);
    const statuses = results.map((res) => res.status).sort();
    expect(statuses[0]).toBe(200);
    expect([401, 403]).toContain(statuses[1]);

    const activeOwners = await ctx.db.user.count({
      where: { status: "ACTIVE", roles: { some: { businessId: business, role: "OWNER" } } },
    });
    expect(activeOwners).toBe(1);
  });
});

describe("password reset and session revocation by owner", () => {
  it("issues a new temporary password, clears lockout and revokes sessions", async () => {
    const member = await seedStaff(ctx.db, businessId, { roles: ["SALES"] });
    const memberSession = await signIn(ctx.app, member.email);
    await ctx.db.user.update({ where: { id: member.id }, data: { failedLoginCount: 5, lockedUntil: new Date(Date.now() + 600_000) } });

    const res = await post(owner, `${STAFF}/${member.id}/reset-password`);
    expect(res.status).toBe(200);
    expect(res.body.staff).toMatchObject({ mustChangePassword: true, lockedUntil: null });
    await memberSession.agent.get("/api/v1/admin/me").expect(401);
    await request(ctx.app).post("/api/v1/admin/auth/login").send({ email: member.email, password: member.password }).expect(401);
    await request(ctx.app)
      .post("/api/v1/admin/auth/login")
      .send({ email: member.email, password: res.body.temporaryPassword })
      .expect(200);
  });

  it("revokes all of a member's sessions", async () => {
    const member = await seedStaff(ctx.db, businessId, { roles: ["SALES"] });
    const s1 = await signIn(ctx.app, member.email);
    await signIn(ctx.app, member.email);
    const res = await post(owner, `${STAFF}/${member.id}/revoke-sessions`);
    expect(res.body.revokedSessions).toBe(2);
    await s1.agent.get("/api/v1/admin/me").expect(401);
  });

  it("refuses self-targeted reset and revoke, and malformed ids", async () => {
    const me = await owner.agent.get("/api/v1/admin/me");
    expect((await post(owner, `${STAFF}/${me.body.user.id}/reset-password`)).status).toBe(422);
    expect((await post(owner, `${STAFF}/${me.body.user.id}/revoke-sessions`)).status).toBe(422);
    expect((await post(owner, `${STAFF}/not-a-uuid/reset-password`)).status).toBe(404);
  });
});
