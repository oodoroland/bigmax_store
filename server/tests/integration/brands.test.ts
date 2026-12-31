import request from "supertest";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { postgresErrorInfo } from "../../src/infrastructure/database-errors.js";
import { MAX_BRANDS } from "../../src/modules/catalog/brand-store.js";
import { createTestContext, type TestContext } from "../helpers/test-app.js";
import { seedStaff, signIn, type SignedIn } from "../helpers/identity.js";

const BRANDS = "/api/v1/admin/catalog/brands";
let ctx: TestContext;
let owner: SignedIn;

// Brands are capped (MAX_BRANDS), names are store-wide and the test database persists, so start
// each run empty. Nothing references brands yet; audit rows keep only ids.
beforeAll(async () => {
  ctx = await createTestContext();
  await ctx.db.$executeRaw`DELETE FROM brands`;
  owner = await signIn(ctx.app, (await seedStaff(ctx.db, { roles: ["OWNER"] })).email);
});
afterAll(async () => {
  await ctx.close();
});

const post = (session: SignedIn, path: string, body: object = {}) =>
  session.agent.post(path).set("X-CSRF-Token", session.csrfToken).send(body);
const patch = (session: SignedIn, path: string, body: object) =>
  session.agent.patch(path).set("X-CSRF-Token", session.csrfToken).send(body);
const del = (session: SignedIn, path: string) => session.agent.delete(path).set("X-CSRF-Token", session.csrfToken);

interface Brand {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  isVisible: boolean;
  sortOrder: number;
  version: number;
  archivedAt: string | null;
}

let counter = 0;
const tag = () => `${Date.now().toString(36)}${++counter}`;
const uniqueName = (label: string) => `${label} ${tag()}`;

async function create(body: object, session = owner): Promise<Brand> {
  const res = await post(session, BRANDS, body);
  if (res.status !== 201) throw new Error(`create failed: ${res.status} ${JSON.stringify(res.body)}`);
  return res.body as Brand;
}

const activeIds = async () => ((await owner.agent.get(BRANDS)).body.items as Brand[]).map((brand) => brand.id);

describe("permissions", () => {
  it("lets any catalog reader list but only catalog writers change", async () => {
    const sales = await signIn(ctx.app, (await seedStaff(ctx.db, { roles: ["SALES"] })).email);
    expect((await sales.agent.get(BRANDS)).status).toBe(200);
    expect((await post(sales, BRANDS, { name: uniqueName("Denied") })).status).toBe(403);

    const catalogStaff = await seedStaff(ctx.db, { roles: ["CATALOG"] });
    const created = await create({ name: uniqueName("By Catalog") }, await signIn(ctx.app, catalogStaff.email));
    const audit = await ctx.db.auditEvent.findFirst({ where: { action: "brand.create", targetId: created.id } });
    expect(audit?.actorId).toBe(catalogStaff.id);
  });

  it("requires a session and the CSRF token", async () => {
    await request(ctx.app).get(BRANDS).expect(401);
    expect((await owner.agent.post(BRANDS).send({ name: uniqueName("No Token") })).status).toBe(403);
  });

  it("returns 404 for unknown or malformed ids", async () => {
    await owner.agent.get(`${BRANDS}/00000000-0000-7000-8000-000000000000`).expect(404);
    await owner.agent.get(`${BRANDS}/not-a-uuid`).expect(404);
  });
});

describe("create", () => {
  it("normalizes input, generates a slug and adds to the end of the list", async () => {
    const t = tag();
    const first = await create({ name: uniqueName("First") });
    const res = await post(owner, BRANDS, { name: `  Beats   by  Dre ${t} `, description: "   " });
    expect(res.status).toBe(201);
    expect(res.body).toMatchObject({
      name: `Beats by Dre ${t}`,
      slug: `beats-by-dre-${t}`,
      description: null,
      isVisible: true,
      version: 1,
      archivedAt: null,
      sortOrder: first.sortOrder + 1,
    });
  });

  it("rejects duplicate names case-insensitively, archived included", async () => {
    const name = uniqueName("Samsung");
    const brand = await create({ name });
    const duplicate = await post(owner, BRANDS, { name: name.toUpperCase() });
    expect(duplicate.status).toBe(409);
    expect(duplicate.body).toMatchObject({ code: "ALREADY_EXISTS", details: [{ path: "name" }] });

    await post(owner, `${BRANDS}/${brand.id}/archive`, { expectedVersion: 1 }).expect(200);
    expect((await post(owner, BRANDS, { name })).status).toBe(409);
  });

  it("picks a free slug when the generated one is taken, and suggests one for an explicit clash", async () => {
    const t = tag();
    const taken = await create({ name: uniqueName("Other"), slug: `apple-${t}` });
    const generated = await create({ name: `Apple ${t}` });
    expect(generated.slug).toBe(`apple-${t}-2`);

    const clash = await post(owner, BRANDS, { name: uniqueName("Clash"), slug: taken.slug });
    expect(clash.status).toBe(409);
    expect(clash.body.details[0]).toMatchObject({ path: "slug", suggestion: `apple-${t}-3` });
  });

  it("gives one success and clean 409s when the same name is created at once", async () => {
    const name = uniqueName("Tecno");
    const results = await Promise.all(Array.from({ length: 5 }, () => post(owner, BRANDS, { name })));
    expect(results.filter((res) => res.status === 201)).toHaveLength(1);
    expect(results.filter((res) => res.status === 409 && res.body.code === "ALREADY_EXISTS")).toHaveLength(4);
  });

  it("asks for a slug when the name cannot produce one", async () => {
    const name = `品牌 ${tag().replace(/[0-9a-z]/g, (c) => "〇一二三四五六七八九"[parseInt(c, 36) % 10] ?? "〇")}`;
    const res = await post(owner, BRANDS, { name });
    expect(res.status).toBe(400);
    expect(res.body.details[0].path).toBe("slug");
  });

  it("rejects unknown fields and bad input", async () => {
    expect((await post(owner, BRANDS, { name: uniqueName("X"), sortOrder: 3 })).status).toBe(400);
    expect((await post(owner, BRANDS, { name: uniqueName("X"), parentId: null })).status).toBe(400);
    expect((await post(owner, BRANDS, { name: "   " })).status).toBe(400);
    expect((await post(owner, BRANDS, { name: "x".repeat(81) })).status).toBe(400);
    expect((await post(owner, BRANDS, { name: uniqueName("X"), slug: "Bad Slug" })).status).toBe(400);
    expect((await post(owner, BRANDS, { name: uniqueName("X"), description: "d".repeat(501) })).status).toBe(400);
  });
});

describe("update", () => {
  it("edits fields, bumps the version, keeps the slug on rename and audits the change", async () => {
    const brand = await create({ name: uniqueName("Infinix") });
    const res = await patch(owner, `${BRANDS}/${brand.id}`, { name: uniqueName("Infinix Mobile"), isVisible: false, expectedVersion: 1 });
    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({ slug: brand.slug, isVisible: false, version: 2 });
    const audit = await ctx.db.auditEvent.findFirst({ where: { action: "brand.update", targetId: brand.id } });
    expect(audit?.metadata).toMatchObject({ previous: { name: brand.name, isVisible: true }, next: { isVisible: false } });
  });

  it("rejects an empty patch, a taken name and a taken slug", async () => {
    const a = await create({ name: uniqueName("Oppo") });
    const b = await create({ name: uniqueName("Vivo") });
    expect((await patch(owner, `${BRANDS}/${b.id}`, { expectedVersion: 1 })).status).toBe(400);
    const name = await patch(owner, `${BRANDS}/${b.id}`, { name: a.name.toLowerCase(), expectedVersion: 1 });
    expect(name.body).toMatchObject({ code: "ALREADY_EXISTS", details: [{ path: "name" }] });
    const slug = await patch(owner, `${BRANDS}/${b.id}`, { slug: a.slug, expectedVersion: 1 });
    expect(slug.body.details[0]).toMatchObject({ path: "slug", suggestion: `${a.slug}-2` });
  });

  it("lets exactly one of two simultaneous edits of the same version win (T28)", async () => {
    const brand = await create({ name: uniqueName("Race") });
    const results = await Promise.all([
      patch(owner, `${BRANDS}/${brand.id}`, { description: "first", expectedVersion: 1 }),
      patch(owner, `${BRANDS}/${brand.id}`, { description: "second", expectedVersion: 1 }),
    ]);
    expect(results.map((res) => res.status).sort()).toEqual([200, 409]);
    const conflict = results.find((res) => res.status === 409);
    expect(conflict?.body).toMatchObject({ code: "VERSION_CONFLICT", details: { currentVersion: 2 } });
  });
});

describe("reorder", () => {
  it("rewrites the order of all active brands and rejects stale lists", async () => {
    await create({ name: uniqueName("Extra") });
    const ids = await activeIds();
    const reversed = [...ids].reverse();
    await post(owner, `${BRANDS}/reorder`, { orderedIds: reversed }).expect(204);
    expect(await activeIds()).toEqual(reversed);

    expect((await post(owner, `${BRANDS}/reorder`, { orderedIds: reversed.slice(1) })).status).toBe(409);
    expect((await post(owner, `${BRANDS}/reorder`, { orderedIds: [reversed[0], reversed[0]] })).status).toBe(400);
  });
});

describe("archive, restore and delete", () => {
  it("archives out of the active list, blocks edits, and restores to the end", async () => {
    const brand = await create({ name: uniqueName("Nokia") });
    const archived = await post(owner, `${BRANDS}/${brand.id}/archive`, { expectedVersion: 1 });
    expect(archived.body).toMatchObject({ version: 2 });
    expect(archived.body.archivedAt).not.toBeNull();
    expect(await activeIds()).not.toContain(brand.id);
    const archivedList = await owner.agent.get(`${BRANDS}?archived=true`);
    expect((archivedList.body.items as Brand[]).map((item) => item.id)).toContain(brand.id);

    expect((await post(owner, `${BRANDS}/${brand.id}/archive`, { expectedVersion: 2 })).status).toBe(409);
    expect((await patch(owner, `${BRANDS}/${brand.id}`, { isVisible: false, expectedVersion: 2 })).status).toBe(409);
    expect((await post(owner, `${BRANDS}/${brand.id}/restore`, { expectedVersion: 1 })).body.code).toBe("VERSION_CONFLICT");

    const last = await create({ name: uniqueName("Newest") });
    const restored = await post(owner, `${BRANDS}/${brand.id}/restore`, { expectedVersion: 2 });
    expect(restored.body).toMatchObject({ archivedAt: null, version: 3, sortOrder: last.sortOrder + 1 });
    expect((await post(owner, `${BRANDS}/${brand.id}/restore`, { expectedVersion: 3 })).status).toBe(409);
  });

  it("deletes with the current version and audits the name", async () => {
    const brand = await create({ name: uniqueName("Typo") });
    expect((await del(owner, `${BRANDS}/${brand.id}?expectedVersion=9`)).status).toBe(409);
    expect((await del(owner, `${BRANDS}/${brand.id}`)).status).toBe(400);
    await del(owner, `${BRANDS}/${brand.id}?expectedVersion=1`).expect(204);
    await owner.agent.get(`${BRANDS}/${brand.id}`).expect(404);
    const audit = await ctx.db.auditEvent.findFirst({ where: { action: "brand.delete", targetId: brand.id } });
    expect(audit?.metadata).toMatchObject({ name: brand.name, slug: brand.slug });
  });
});

describe("database guarantees (bypassing the application)", () => {
  async function rejectedConstraint(work: Promise<unknown>): Promise<string | null> {
    try {
      await work;
    } catch (error) {
      return postgresErrorInfo(error)?.constraint ?? "unknown";
    }
    return null;
  }

  it("enforces unique names, slug format and trimmed names", async () => {
    const brand = await create({ name: uniqueName("Db Brand") });
    const dupName = ctx.db.$executeRaw`
      INSERT INTO brands (name, slug, updated_at) VALUES (${brand.name.toUpperCase()}, ${`db-${tag()}`}, now())`;
    expect(await rejectedConstraint(dupName)).toBe("brands_name_uq");
    const badSlug = ctx.db.$executeRaw`INSERT INTO brands (name, slug, updated_at) VALUES (${uniqueName("Db")}, 'Bad Slug', now())`;
    expect(await rejectedConstraint(badSlug)).toBe("brands_slug_format_chk");
    const untrimmed = ctx.db.$executeRaw`INSERT INTO brands (name, slug, updated_at) VALUES (${` ${uniqueName("Db")}`}, ${`db-${tag()}`}, now())`;
    expect(await rejectedConstraint(untrimmed)).toBe("brands_name_chk");
  });
});

describe("capacity", () => {
  it(`refuses a new brand once ${MAX_BRANDS} exist, archived included, even when racing`, async () => {
    const fill = MAX_BRANDS - (await ctx.db.brand.count()) - 1;
    const prefix = `cap-${tag()}`;
    await ctx.db.$executeRaw`
      INSERT INTO brands (name, slug, sort_order, archived_at, updated_at)
      SELECT ${prefix} || '-' || n, ${prefix} || '-' || n, n, CASE WHEN n % 2 = 0 THEN now() END, now()
      FROM generate_series(1, ${fill}::int) AS n`;
    try {
      // One slot left: of three simultaneous creates, exactly one fits.
      const results = await Promise.all([1, 2, 3].map((n) => post(owner, BRANDS, { name: uniqueName(`Last ${n}`) })));
      expect(results.map((res) => res.status).sort()).toEqual([201, 409, 409]);
      expect(await ctx.db.brand.count()).toBe(MAX_BRANDS);
    } finally {
      await ctx.db.$executeRaw`DELETE FROM brands WHERE slug LIKE ${`${prefix}-%`} OR name LIKE 'Last %'`;
    }
    expect((await post(owner, BRANDS, { name: uniqueName("Fits Again") })).status).toBe(201);
  });
});
