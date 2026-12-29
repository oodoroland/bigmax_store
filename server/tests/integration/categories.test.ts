import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { isForeignKeyViolation, postgresErrorInfo } from "../../src/infrastructure/database-errors.js";
import { MAX_CATEGORIES } from "../../src/modules/catalog/category-tree.js";
import { createTestContext, type TestContext } from "../helpers/test-app.js";
import { seedStaff, signIn, type SignedIn } from "../helpers/identity.js";

const CATEGORIES = "/api/v1/admin/catalog/categories";
let ctx: TestContext;
let owner: SignedIn;

// Categories are capped (MAX_CATEGORIES) and the test database persists, so start each run empty.
// Nothing else references categories yet; audit rows keep only ids.
async function deleteAllCategories(): Promise<void> {
  await ctx.db.$executeRaw`DELETE FROM categories WHERE parent_id IS NOT NULL`;
  await ctx.db.$executeRaw`DELETE FROM categories`;
}

beforeAll(async () => {
  ctx = await createTestContext();
  await deleteAllCategories();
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

interface Category {
  id: string;
  parentId: string | null;
  name: string;
  slug: string;
  sortOrder: number;
  version: number;
  childCount: number;
  archivedAt: string | null;
}

// The test database persists and slugs/top-level names are store-wide: every name is unique per run.
let counter = 0;
const tag = () => `${Date.now().toString(36)}${++counter}`;
const uniqueName = (label: string) => `${label} ${tag()}`;

async function create(body: object, session = owner): Promise<Category> {
  const res = await post(session, CATEGORIES, body);
  if (res.status !== 201) throw new Error(`create failed: ${res.status} ${JSON.stringify(res.body)}`);
  return res.body as Category;
}

describe("permissions", () => {
  it("lets any catalog reader list but only catalog writers change", async () => {
    const sales = await signIn(ctx.app, (await seedStaff(ctx.db, { roles: ["SALES"] })).email);
    expect((await sales.agent.get(CATEGORIES)).status).toBe(200);
    const denied = await post(sales, CATEGORIES, { name: uniqueName("Denied") });
    expect(denied.status).toBe(403);

    const catalogStaff = await seedStaff(ctx.db, { roles: ["CATALOG"] });
    const catalog = await signIn(ctx.app, catalogStaff.email);
    const created = await create({ name: uniqueName("By Catalog") }, catalog);
    const audit = await ctx.db.auditEvent.findFirst({ where: { action: "category.create", targetId: created.id } });
    expect(audit?.actorId).toBe(catalogStaff.id);
  });

  it("returns 404 for unknown or malformed ids", async () => {
    await owner.agent.get(`${CATEGORIES}/00000000-0000-7000-8000-000000000000`).expect(404);
    await owner.agent.get(`${CATEGORIES}/not-a-uuid`).expect(404);
  });
});

describe("create", () => {
  it("normalizes input and generates a slug", async () => {
    const t = tag();
    const res = await post(owner, CATEGORIES, { name: `  Phone   Cases &  Covers ${t} `, description: "   " });
    expect(res.status).toBe(201);
    expect(res.body).toMatchObject({
      name: `Phone Cases & Covers ${t}`,
      slug: `phone-cases-and-covers-${t}`,
      description: null,
      parentId: null,
      isVisible: true,
      version: 1,
      archivedAt: null,
    });
  });

  it("picks a free slug when the generated one is taken", async () => {
    const parent = await create({ name: uniqueName("Tablets") });
    const t = tag();
    const first = await create({ name: `Screen Guards ${t}` });
    const second = await create({ name: `Screen Guards ${t}`, parentId: parent.id });
    expect(first.slug).toBe(`screen-guards-${t}`);
    expect(second.slug).toBe(`screen-guards-${t}-2`);
  });

  it("rejects an explicit slug in use with a suggestion", async () => {
    const existing = await create({ name: uniqueName("Chargers") });
    const res = await post(owner, CATEGORIES, { name: uniqueName("Power"), slug: existing.slug });
    expect(res.status).toBe(409);
    expect(res.body.details[0]).toMatchObject({ path: "slug", suggestion: `${existing.slug}-2` });
  });

  it("rejects duplicate sibling names case-insensitively but allows them under other parents", async () => {
    const name = uniqueName("Audio");
    await create({ name });
    const duplicate = await post(owner, CATEGORIES, { name: name.toUpperCase() });
    expect(duplicate.status).toBe(409);
    expect(duplicate.body.details[0].path).toBe("name");

    const parent = await create({ name: uniqueName("Accessories") });
    await create({ name, parentId: parent.id });
  });

  it("asks for a slug when the name cannot produce one", async () => {
    // No ASCII letters or digits, still unique per run: digits written as CJK numerals.
    const name = `手机 ${tag().replace(/[0-9a-z]/g, (c) => "〇一二三四五六七八九"[parseInt(c, 36) % 10] ?? "〇")}`;
    const res = await post(owner, CATEGORIES, { name });
    expect(res.status).toBe(400);
    expect(res.body.details[0].path).toBe("slug");
  });

  it("allows at most two levels and only active parents", async () => {
    const top = await create({ name: uniqueName("Top") });
    const child = await create({ name: uniqueName("Child"), parentId: top.id });
    const tooDeep = await post(owner, CATEGORIES, { name: uniqueName("Grandchild"), parentId: child.id });
    expect(tooDeep.status).toBe(400);
    expect(tooDeep.body.details[0].path).toBe("parentId");

    const archived = await create({ name: uniqueName("Old") });
    await post(owner, `${CATEGORIES}/${archived.id}/archive`, { expectedVersion: 1 }).expect(200);
    expect((await post(owner, CATEGORIES, { name: uniqueName("Under Old"), parentId: archived.id })).status).toBe(400);
  });

  it("rejects unknown fields and bad input", async () => {
    expect((await post(owner, CATEGORIES, { name: uniqueName("X"), sortOrder: 3 })).status).toBe(400);
    expect((await post(owner, CATEGORIES, { name: "" })).status).toBe(400);
    expect((await post(owner, CATEGORIES, { name: "x".repeat(81) })).status).toBe(400);
    expect((await post(owner, CATEGORIES, { name: uniqueName("X"), slug: "Bad Slug" })).status).toBe(400);
  });
});

describe("update and move", () => {
  it("edits fields, bumps the version, keeps the slug on rename and audits the change", async () => {
    const category = await create({ name: uniqueName("Wearables") });
    const res = await patch(owner, `${CATEGORIES}/${category.id}`, {
      name: uniqueName("Smartwatches"),
      isVisible: false,
      expectedVersion: 1,
    });
    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({ slug: category.slug, isVisible: false, version: 2 });
    const audit = await ctx.db.auditEvent.findFirst({ where: { action: "category.update", targetId: category.id } });
    expect(audit?.metadata).toMatchObject({ previous: { name: category.name }, next: { isVisible: false } });
  });

  it("rejects stale versions", async () => {
    const category = await create({ name: uniqueName("Stale") });
    await patch(owner, `${CATEGORIES}/${category.id}`, { isVisible: false, expectedVersion: 1 }).expect(200);
    const stale = await patch(owner, `${CATEGORIES}/${category.id}`, { isVisible: true, expectedVersion: 1 });
    expect(stale.status).toBe(409);
    expect(stale.body).toMatchObject({ code: "VERSION_CONFLICT", details: { currentVersion: 2 } });
  });

  it("moves a subcategory to the end of its new parent and refuses to nest a parent", async () => {
    const a = await create({ name: uniqueName("Parent A") });
    const b = await create({ name: uniqueName("Parent B") });
    const existing = await create({ name: uniqueName("In B"), parentId: b.id });
    const moving = await create({ name: uniqueName("Moving"), parentId: a.id });

    const moved = await patch(owner, `${CATEGORIES}/${moving.id}`, { parentId: b.id, expectedVersion: 1 });
    expect(moved.body).toMatchObject({ parentId: b.id, sortOrder: existing.sortOrder + 1 });

    const nest = await patch(owner, `${CATEGORIES}/${b.id}`, { parentId: a.id, expectedVersion: b.version });
    expect(nest.status).toBe(400);
    const self = await patch(owner, `${CATEGORIES}/${a.id}`, { parentId: a.id, expectedVersion: a.version });
    expect(self.status).toBe(400);

    const toTop = await patch(owner, `${CATEGORIES}/${moving.id}`, { parentId: null, expectedVersion: 2 });
    expect(toTop.body.parentId).toBeNull();
  });

  it("never builds a third level under concurrent moves", async () => {
    // Ten pairs; in each, X moves under Y while Y moves under X, all at once. Without the tree
    // lock both checks of a pair can pass before either write commits, nesting three levels.
    const pairs = await Promise.all(
      Array.from({ length: 10 }, async () => [await create({ name: uniqueName("X") }), await create({ name: uniqueName("Y") })] as const),
    );
    const results = await Promise.all(
      pairs.flatMap(([x, y]) => [
        patch(owner, `${CATEGORIES}/${x.id}`, { parentId: y.id, expectedVersion: 1 }),
        patch(owner, `${CATEGORIES}/${y.id}`, { parentId: x.id, expectedVersion: 1 }),
      ]),
    );
    expect(results.every((res) => res.status === 200 || res.status === 400)).toBe(true);
    const ids = pairs.flatMap(([x, y]) => [x.id, y.id]);
    const rows = await ctx.db.category.findMany({ where: { id: { in: ids } }, select: { id: true, parentId: true } });
    const parentOf = new Map(rows.map((row) => [row.id, row.parentId]));
    for (const [x, y] of pairs) {
      expect([parentOf.get(x.id), parentOf.get(y.id)].filter((parent) => parent !== null)).toHaveLength(1);
    }
  });
});

describe("reorder", () => {
  it("rewrites the sibling order and rejects stale lists", async () => {
    const parent = await create({ name: uniqueName("Ordered") });
    const one = await create({ name: "One", parentId: parent.id });
    const two = await create({ name: "Two", parentId: parent.id });
    const three = await create({ name: "Three", parentId: parent.id });

    const orderedIds = [three.id, one.id, two.id];
    await post(owner, `${CATEGORIES}/reorder`, { parentId: parent.id, orderedIds }).expect(204);
    const list = await owner.agent.get(CATEGORIES);
    const children = (list.body.items as Category[]).filter((item) => item.parentId === parent.id);
    expect(children.map((item) => item.id)).toEqual(orderedIds);

    const stale = await post(owner, `${CATEGORIES}/reorder`, { parentId: parent.id, orderedIds: [one.id, two.id] });
    expect(stale.status).toBe(409);
  });
});

describe("archive, restore and delete", () => {
  it("archives bottom-up and restores top-down", async () => {
    const parent = await create({ name: uniqueName("Seasonal") });
    const child = await create({ name: uniqueName("Gifts"), parentId: parent.id });

    expect((await post(owner, `${CATEGORIES}/${parent.id}/archive`, { expectedVersion: 1 })).status).toBe(409);
    await post(owner, `${CATEGORIES}/${child.id}/archive`, { expectedVersion: 1 }).expect(200);
    const archivedParent = await post(owner, `${CATEGORIES}/${parent.id}/archive`, { expectedVersion: 1 });
    expect(archivedParent.body.archivedAt).not.toBeNull();

    const archived = await owner.agent.get(`${CATEGORIES}?archived=true`);
    expect((archived.body.items as Category[]).map((item) => item.id)).toEqual(expect.arrayContaining([parent.id, child.id]));
    const active = await owner.agent.get(CATEGORIES);
    expect((active.body.items as Category[]).map((item) => item.id)).not.toContain(parent.id);

    expect((await post(owner, `${CATEGORIES}/${child.id}/restore`, { expectedVersion: 2 })).status).toBe(409);
    expect((await patch(owner, `${CATEGORIES}/${parent.id}`, { isVisible: false, expectedVersion: 2 })).status).toBe(409);
    await post(owner, `${CATEGORIES}/${parent.id}/restore`, { expectedVersion: 2 }).expect(200);
    const restored = await post(owner, `${CATEGORIES}/${child.id}/restore`, { expectedVersion: 2 });
    expect(restored.body).toMatchObject({ archivedAt: null, version: 3 });
  });

  it("deletes only unused categories", async () => {
    const parent = await create({ name: uniqueName("Mistake") });
    const child = await create({ name: uniqueName("Typo"), parentId: parent.id });
    expect((await del(owner, `${CATEGORIES}/${parent.id}?expectedVersion=1`)).status).toBe(409);
    expect((await del(owner, `${CATEGORIES}/${child.id}?expectedVersion=9`)).status).toBe(409);
    await del(owner, `${CATEGORIES}/${child.id}?expectedVersion=1`).expect(204);
    await del(owner, `${CATEGORIES}/${parent.id}?expectedVersion=1`).expect(204);
    await owner.agent.get(`${CATEGORIES}/${parent.id}`).expect(404);
    const audit = await ctx.db.auditEvent.findFirst({ where: { action: "category.delete", targetId: parent.id } });
    expect(audit?.metadata).toMatchObject({ name: parent.name });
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

  async function rejection(work: Promise<unknown>): Promise<unknown> {
    try {
      await work;
    } catch (error) {
      return error;
    }
    throw new Error("expected the database to reject the write");
  }

  it("rejects a third level, a self-parent, a cycle and nesting a parent", async () => {
    const top = await create({ name: uniqueName("Db Top") });
    const other = await create({ name: uniqueName("Db Other") });
    const child = await create({ name: uniqueName("Db Child"), parentId: top.id });

    const selfParent = ctx.db.$executeRaw`UPDATE categories SET parent_id = id WHERE id = ${other.id}::uuid`;
    expect(await rejectedConstraint(selfParent)).toMatch(/^categories_(parent_fkey|not_own_parent_chk)$/);

    const cycle = ctx.db.$executeRaw`
      UPDATE categories
      SET parent_id = CASE WHEN id = ${top.id}::uuid THEN ${other.id}::uuid ELSE ${top.id}::uuid END
      WHERE id IN (${top.id}::uuid, ${other.id}::uuid)`;
    expect(await rejectedConstraint(cycle)).toBe("categories_parent_fkey");

    // Missing parent row: foreign_key_violation (23503).
    const thirdLevelError = await rejection(ctx.db.$executeRaw`
      INSERT INTO categories (name, slug, parent_id, updated_at)
      VALUES (${uniqueName("Db Grandchild")}, ${`db-grandchild-${tag()}`}, ${child.id}::uuid, now())`);
    expect(postgresErrorInfo(thirdLevelError)?.sqlState).toBe("23503");
    expect(isForeignKeyViolation(thirdLevelError, "categories_parent_fkey")).toBe(true);

    // A still-referenced row under ON UPDATE/DELETE RESTRICT: restrict_violation (23001) on PostgreSQL 18.
    const nestParent = await rejection(ctx.db.$executeRaw`UPDATE categories SET parent_id = ${other.id}::uuid WHERE id = ${top.id}::uuid`);
    expect(postgresErrorInfo(nestParent)).toMatchObject({ sqlState: "23001", constraint: "categories_parent_fkey" });
    expect(isForeignKeyViolation(nestParent, "categories_parent_fkey")).toBe(true);

    const deleteParent = await rejection(ctx.db.$executeRaw`DELETE FROM categories WHERE id = ${top.id}::uuid`);
    expect(postgresErrorInfo(deleteParent)).toMatchObject({ sqlState: "23001", constraint: "categories_parent_fkey" });
    expect(isForeignKeyViolation(deleteParent, "categories_parent_fkey")).toBe(true);

    const unchanged = await ctx.db.category.findMany({ where: { id: { in: [top.id, other.id] } } });
    expect(unchanged.every((row) => row.parentId === null)).toBe(true);
  });
});

describe("capacity", () => {
  it(`refuses a new category once ${MAX_CATEGORIES} exist, archived included`, async () => {
    const existing = await ctx.db.category.count();
    const fill = MAX_CATEGORIES - existing;
    const prefix = `cap-${tag()}`;
    await ctx.db.$executeRaw`
      INSERT INTO categories (name, slug, sort_order, archived_at, updated_at)
      SELECT ${prefix} || '-' || n, ${prefix} || '-' || n, n, CASE WHEN n % 2 = 0 THEN now() END, now()
      FROM generate_series(1, ${fill}::int) AS n`;
    try {
      const res = await post(owner, CATEGORIES, { name: uniqueName("One Too Many") });
      expect(res.status).toBe(409);
      expect(res.body.code).toBe("STATE_CONFLICT");
    } finally {
      await ctx.db.$executeRaw`DELETE FROM categories WHERE slug LIKE ${`${prefix}-%`}`;
    }
    expect((await post(owner, CATEGORIES, { name: uniqueName("Fits Again") })).status).toBe(201);
  });
});
