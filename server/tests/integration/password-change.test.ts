import { afterAll, beforeAll, describe, expect, it } from "vitest";
import request from "supertest";
import { createTestContext, type TestContext } from "../helpers/test-app.js";
import { seedBusiness, seedStaff, signIn, TEST_PASSWORD } from "../helpers/identity.js";

const PASSWORD = "/api/v1/admin/me/password";
const NEW_PASSWORD = "a-brand-new-long-password";
let ctx: TestContext;
let businessId: string;

beforeAll(async () => {
  ctx = await createTestContext();
  businessId = await seedBusiness(ctx.db);
});
afterAll(async () => {
  await ctx.close();
});

describe("temporary password gate", () => {
  it("blocks protected routes until the password is changed, but allows own account routes", async () => {
    const staff = await seedStaff(ctx.db, businessId, { roles: ["OWNER"], mustChangePassword: true });
    const session = await signIn(ctx.app, staff.email);

    const blocked = await session.agent.get("/api/v1/admin/staff");
    expect(blocked.status).toBe(403);
    expect(blocked.body.code).toBe("PASSWORD_CHANGE_REQUIRED");
    const me = await session.agent.get("/api/v1/admin/me");
    expect(me.body.user.mustChangePassword).toBe(true);

    const changed = await session.agent
      .post(PASSWORD)
      .set("X-CSRF-Token", session.csrfToken)
      .send({ currentPassword: TEST_PASSWORD, newPassword: NEW_PASSWORD });
    expect(changed.status).toBe(200);
    expect(changed.body.user.mustChangePassword).toBe(false);
    await session.agent.get("/api/v1/admin/staff").expect(200);
  });
});

describe("change password", () => {
  it("validates current password, policy and reuse without ending the session", async () => {
    const session = await signIn(ctx.app, (await seedStaff(ctx.db, businessId)).email);
    const send = (body: object) => session.agent.post(PASSWORD).set("X-CSRF-Token", session.csrfToken).send(body);

    const wrong = await send({ currentPassword: "not-my-password", newPassword: NEW_PASSWORD });
    expect(wrong.status).toBe(400);
    expect(wrong.body.details).toEqual([{ path: "currentPassword", message: "Current password is incorrect." }]);

    expect((await send({ currentPassword: TEST_PASSWORD, newPassword: "short" })).status).toBe(400);
    const reused = await send({ currentPassword: TEST_PASSWORD, newPassword: TEST_PASSWORD });
    expect(reused.body.details[0].path).toBe("newPassword");

    await session.agent.get("/api/v1/admin/me").expect(200);
  });

  it("rotates the session and revokes every other session", async () => {
    const staff = await seedStaff(ctx.db, businessId);
    const other = await signIn(ctx.app, staff.email);
    const session = await signIn(ctx.app, staff.email);

    const res = await session.agent
      .post(PASSWORD)
      .set("X-CSRF-Token", session.csrfToken)
      .send({ currentPassword: TEST_PASSWORD, newPassword: NEW_PASSWORD });
    expect(res.status).toBe(200);
    expect(res.body.csrfToken).not.toBe(session.csrfToken);

    await request(ctx.app).get("/api/v1/admin/me").set("Cookie", session.cookie).expect(401);
    await other.agent.get("/api/v1/admin/me").expect(401);
    await session.agent.get("/api/v1/admin/me").expect(200); // agent now holds the rotated cookie

    await request(ctx.app).post("/api/v1/admin/auth/login").send({ email: staff.email, password: TEST_PASSWORD }).expect(401);
    await request(ctx.app).post("/api/v1/admin/auth/login").send({ email: staff.email, password: NEW_PASSWORD }).expect(200);
    const audit = await ctx.db.auditEvent.count({ where: { actorId: staff.id, action: "auth.password_change", outcome: "SUCCESS" } });
    expect(audit).toBe(1);
  });
});
