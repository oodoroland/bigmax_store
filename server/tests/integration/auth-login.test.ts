import { afterAll, beforeAll, describe, expect, it } from "vitest";
import request from "supertest";
import { createTestContext, type TestContext } from "../helpers/test-app.js";
import { cookieAttributes, seedBusiness, seedStaff, signIn, TEST_PASSWORD } from "../helpers/identity.js";

const LOGIN = "/api/v1/admin/auth/login";
let ctx: TestContext;
let businessId: string;

beforeAll(async () => {
  ctx = await createTestContext();
  businessId = await seedBusiness(ctx.db);
});
afterAll(async () => {
  await ctx.close();
});

describe("login success", () => {
  it("issues an HttpOnly SameSite=Strict session cookie, CSRF token and permissions", async () => {
    const staff = await seedStaff(ctx.db, businessId, { roles: ["SALES"] });
    const res = await request(ctx.app).post(LOGIN).send({ email: staff.email, password: TEST_PASSWORD });

    expect(res.status).toBe(200);
    const cookie = cookieAttributes(res);
    expect(cookie).toMatch(/^bmx_session=[A-Za-z0-9_-]{43}/);
    expect(cookie).toMatch(/HttpOnly/i);
    expect(cookie).toMatch(/SameSite=Strict/i);
    expect(cookie).toMatch(/Path=\//);
    expect(cookie).not.toMatch(/Max-Age|Expires/i);
    expect(res.headers["cache-control"]).toBe("no-store");
    expect(res.body.user).toEqual({
      id: staff.id,
      email: staff.email,
      name: "Test Staff",
      roles: ["SALES"],
      permissions: ["catalog.read", "orders.create_manual"],
      mustChangePassword: false,
    });
    expect(res.body.csrfToken).toEqual(expect.any(String));
    expect(res.body.session.idleTimeoutMinutes).toBe(30);
    expect(JSON.stringify(res.body)).not.toMatch(/argon2|passwordHash/);

    const audit = await ctx.db.auditEvent.findFirst({ where: { actorId: staff.id, action: "auth.login", outcome: "SUCCESS" } });
    expect(audit).not.toBeNull();
    const user = await ctx.db.user.findUniqueOrThrow({ where: { id: staff.id } });
    expect(user.lastLoginAt).not.toBeNull();
  });

  it("treats email case and surrounding whitespace as the same account", async () => {
    const staff = await seedStaff(ctx.db, businessId);
    const res = await request(ctx.app).post(LOGIN).send({ email: `  ${staff.email.toUpperCase()} `, password: TEST_PASSWORD });
    expect(res.status).toBe(200);
  });

  it("stores only a hash of the session token", async () => {
    const staff = await seedStaff(ctx.db, businessId);
    const res = await request(ctx.app).post(LOGIN).send({ email: staff.email, password: TEST_PASSWORD });
    const token = cookieAttributes(res).split(";")[0]?.split("=")[1] ?? "";
    const rows = await ctx.db.$queryRaw<{ hashed: number; plain: number }[]>`
      SELECT count(*) FILTER (WHERE token_hash = sha256(convert_to(${token}, 'UTF8')))::int AS hashed,
             count(*) FILTER (WHERE token_hash = convert_to(${token}, 'UTF8'))::int AS plain
      FROM sessions WHERE user_id = ${staff.id}::uuid`;
    expect(rows[0]).toEqual({ hashed: 1, plain: 0 });
  });
});

describe("login failures reveal nothing about the account", () => {
  const expectGenericFailure = (res: request.Response) => {
    expect(res.status).toBe(401);
    expect(res.body.code).toBe("INVALID_CREDENTIALS");
    expect(res.body.message).toBe("Invalid email or password.");
    expect(res.headers["set-cookie"]).toBeUndefined();
  };

  it("returns the same response for unknown email, wrong password, disabled and role-less accounts", async () => {
    const active = await seedStaff(ctx.db, businessId);
    const disabled = await seedStaff(ctx.db, businessId, { status: "DISABLED" });
    const roleless = await seedStaff(ctx.db, businessId, { roles: [] });

    expectGenericFailure(await request(ctx.app).post(LOGIN).send({ email: "nobody@test.bigmax", password: TEST_PASSWORD }));
    expectGenericFailure(await request(ctx.app).post(LOGIN).send({ email: active.email, password: "wrong-password-1" }));
    expectGenericFailure(await request(ctx.app).post(LOGIN).send({ email: disabled.email, password: TEST_PASSWORD }));
    expectGenericFailure(await request(ctx.app).post(LOGIN).send({ email: roleless.email, password: TEST_PASSWORD }));

    const reasons = await ctx.db.auditEvent.findMany({
      where: { action: "auth.login", outcome: "FAILED", actorId: { in: [active.id, disabled.id, roleless.id] } },
      select: { reason: true },
    });
    expect(reasons.map((row) => row.reason).sort()).toEqual(["ACCOUNT_DISABLED", "NO_ROLES", "WRONG_PASSWORD"]);
  });

  it("rejects oversized passwords before hashing and unknown fields", async () => {
    const tooLong = await request(ctx.app).post(LOGIN).send({ email: "a@test.bigmax", password: "x".repeat(129) });
    expect(tooLong.status).toBe(400);
    const extra = await request(ctx.app).post(LOGIN).send({ email: "a@test.bigmax", password: "x", roles: ["OWNER"] });
    expect(extra.status).toBe(400);
    expect(extra.body.code).toBe("VALIDATION_FAILED");
  });
});

describe("account lockout", () => {
  it("locks after 5 failures, rejects the correct password while locked, and unlocks after expiry", async () => {
    const staff = await seedStaff(ctx.db, businessId);
    for (let attempt = 0; attempt < 5; attempt += 1) {
      await request(ctx.app).post(LOGIN).send({ email: staff.email, password: "wrong-password-1" }).expect(401);
    }
    const locked = await ctx.db.user.findUniqueOrThrow({ where: { id: staff.id } });
    expect(locked.failedLoginCount).toBe(5);
    expect(locked.lockedUntil).not.toBeNull();

    await request(ctx.app).post(LOGIN).send({ email: staff.email, password: TEST_PASSWORD }).expect(401);

    await ctx.db.$executeRaw`UPDATE users SET locked_until = now() - interval '1 second' WHERE id = ${staff.id}::uuid`;
    await request(ctx.app).post(LOGIN).send({ email: staff.email, password: TEST_PASSWORD }).expect(200);
    const reset = await ctx.db.user.findUniqueOrThrow({ where: { id: staff.id } });
    expect(reset.failedLoginCount).toBe(0);
    expect(reset.lockedUntil).toBeNull();
  });

  it("counts concurrent wrong guesses atomically", async () => {
    const staff = await seedStaff(ctx.db, businessId);
    await Promise.all(
      Array.from({ length: 8 }, () => request(ctx.app).post(LOGIN).send({ email: staff.email, password: "wrong-password-1" })),
    );
    const user = await ctx.db.user.findUniqueOrThrow({ where: { id: staff.id } });
    expect(user.failedLoginCount).toBe(8);
    expect(user.lockedUntil).not.toBeNull();
  });
});

describe("session lifecycle at login", () => {
  it("revokes a pre-existing session cookie on login (session fixation)", async () => {
    const staff = await seedStaff(ctx.db, businessId);
    const first = await signIn(ctx.app, staff.email);
    const second = await first.agent.post(LOGIN).send({ email: staff.email, password: TEST_PASSWORD });
    expect(second.status).toBe(200);

    const old = await ctx.db.session.findUniqueOrThrow({ where: { id: first.sessionId } });
    expect(old.revokedReason).toBe("REPLACED_BY_LOGIN");
    await request(ctx.app).get("/api/v1/admin/me").set("Cookie", first.cookie).expect(401);
  });

  it("keeps at most MAX_SESSIONS_PER_USER live sessions, revoking the oldest", async () => {
    const staff = await seedStaff(ctx.db, businessId);
    const sessions = [];
    for (let index = 0; index < 6; index += 1) sessions.push(await signIn(ctx.app, staff.email));

    const live = await ctx.db.session.count({ where: { userId: staff.id, revokedAt: null } });
    expect(live).toBe(5);
    await request(ctx.app).get("/api/v1/admin/me").set("Cookie", sessions[0]!.cookie).expect(401);
    await request(ctx.app).get("/api/v1/admin/me").set("Cookie", sessions[5]!.cookie).expect(200);
  });
});
