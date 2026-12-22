import { randomUUID } from "node:crypto";
import type { Express } from "express";
import request from "supertest";
import type { StaffRole, UserStatus } from "../../src/generated/prisma/client.js";
import type { Database } from "../../src/infrastructure/database.js";
import { hashPassword } from "../../src/modules/identity/passwords.js";

export const TEST_PASSWORD = "correct-horse-battery-staple";

export async function seedBusiness(db: Database): Promise<string> {
  const business = await db.business.create({ data: { name: `Test ${randomUUID().slice(0, 8)}`, timezone: "Africa/Monrovia" } });
  return business.id;
}

export interface SeededStaff {
  id: string;
  email: string;
  password: string;
}

let cachedHash: Promise<string> | undefined;

export async function seedStaff(
  db: Database,
  businessId: string,
  options: { roles?: StaffRole[]; status?: UserStatus; mustChangePassword?: boolean; password?: string } = {},
): Promise<SeededStaff> {
  const password = options.password ?? TEST_PASSWORD;
  const passwordHash = options.password ? await hashPassword(password) : await (cachedHash ??= hashPassword(TEST_PASSWORD));
  const email = `staff-${randomUUID()}@test.bigmax`;
  const user = await db.user.create({
    data: {
      email,
      name: "Test Staff",
      passwordHash,
      status: options.status ?? "ACTIVE",
      mustChangePassword: options.mustChangePassword ?? false,
      roles: { create: (options.roles ?? ["OWNER"]).map((role) => ({ role, businessId })) },
    },
  });
  return { id: user.id, email, password };
}

export interface SignedIn {
  agent: ReturnType<typeof request.agent>;
  csrfToken: string;
  sessionId: string;
  cookie: string;
}

/** Logs in with a cookie-preserving agent. */
export async function signIn(app: Express, email: string, password = TEST_PASSWORD): Promise<SignedIn> {
  const agent = request.agent(app);
  const res = await agent.post("/api/v1/admin/auth/login").send({ email, password });
  if (res.status !== 200) throw new Error(`login failed: ${res.status} ${JSON.stringify(res.body)}`);
  const setCookie = ([] as string[]).concat(res.headers["set-cookie"] ?? []);
  const cookie = setCookie[0]?.split(";")[0] ?? "";
  const sessions = await agent.get("/api/v1/admin/me/sessions");
  const current = (sessions.body.items as { id: string; current: boolean }[]).find((item) => item.current);
  return { agent, csrfToken: res.body.csrfToken as string, sessionId: current?.id ?? "", cookie };
}

export function cookieAttributes(res: request.Response): string {
  return ([] as string[]).concat(res.headers["set-cookie"] ?? []).join("; ");
}
