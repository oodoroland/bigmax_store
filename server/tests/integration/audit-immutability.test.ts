import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createTestContext, type TestContext } from "../helpers/test-app.js";

let ctx: TestContext;

beforeAll(async () => {
  ctx = await createTestContext();
});
afterAll(async () => {
  await ctx.close();
});

describe("audit_events is append-only at the database level", () => {
  it("rejects UPDATE, DELETE and TRUNCATE even for the application role", async () => {
    const event = await ctx.db.auditEvent.create({
      data: { actorType: "SYSTEM", action: "test.event", outcome: "SUCCESS" },
    });
    await expect(ctx.db.$executeRaw`UPDATE audit_events SET action = 'x' WHERE id = ${event.id}::uuid`).rejects.toThrow(
      /append-only/,
    );
    await expect(ctx.db.$executeRaw`DELETE FROM audit_events WHERE id = ${event.id}::uuid`).rejects.toThrow(/append-only/);
    await expect(ctx.db.$executeRaw`TRUNCATE audit_events`).rejects.toThrow(/append-only/);
    expect(await ctx.db.auditEvent.count({ where: { id: event.id, action: "test.event" } })).toBe(1);
  });

  it("rejects unknown outcomes and actor types", async () => {
    await expect(
      ctx.db.auditEvent.create({ data: { actorType: "SYSTEM", action: "x", outcome: "MAYBE" } }),
    ).rejects.toThrow();
    await expect(
      ctx.db.auditEvent.create({ data: { actorType: "ROBOT", action: "x", outcome: "SUCCESS" } }),
    ).rejects.toThrow();
  });
});
