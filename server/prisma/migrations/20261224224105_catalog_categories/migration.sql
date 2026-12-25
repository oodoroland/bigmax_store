-- Catalog categories (increment 1.2, ADR-017 §2.1).
-- Single-store deployment (standard ADR-002): one database per client, so no business_id.

-- CreateTable
CREATE TABLE "categories" (
    "id" UUID NOT NULL DEFAULT uuidv7(),
    "parent_id" UUID,
    "name" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "description" TEXT,
    "is_visible" BOOLEAN NOT NULL DEFAULT true,
    "sort_order" INTEGER NOT NULL DEFAULT 0,
    "version" INTEGER NOT NULL DEFAULT 1,
    "archived_at" TIMESTAMPTZ(6),
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,
    -- Computed by PostgreSQL, never written by the app (see categories_parent_fkey below).
    "is_top" BOOLEAN NOT NULL GENERATED ALWAYS AS ("parent_id" IS NULL) STORED,
    "parent_is_top" BOOLEAN NOT NULL GENERATED ALWAYS AS ("parent_id" IS NOT NULL) STORED,

    CONSTRAINT "categories_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "categories_slug_uq" ON "categories"("slug");

-- CreateIndex
CREATE INDEX "categories_parent_idx" ON "categories"("parent_id");

-- CreateIndex
CREATE UNIQUE INDEX "categories_id_is_top_uq" ON "categories"("id", "is_top");

-- Two levels and no cycles, enforced by the database rather than application code.
-- When parent_id is set, parent_is_top is true, so the FK (parent_id, parent_is_top) → (id, is_top)
-- only accepts a parent that is itself top level. For top-level rows parent_id is NULL and the
-- FK is not checked (MATCH SIMPLE). PostgreSQL therefore rejects, with categories_parent_fkey:
--   - a subcategory under a subcategory (third level)
--   - a category as its own parent, or two categories as each other's parent (cycle)
--   - turning a category that has children into a child (its children's FK would break)
-- FK checks lock the referenced row, so this also holds under concurrent writes.
ALTER TABLE "categories" ADD CONSTRAINT "categories_parent_fkey"
    FOREIGN KEY ("parent_id", "parent_is_top") REFERENCES "categories"("id", "is_top")
    ON DELETE RESTRICT ON UPDATE RESTRICT;

-- ───────────── Hand-written constraints (ADR-014) ─────────────

ALTER TABLE "categories"
    ADD CONSTRAINT "categories_name_chk" CHECK ("name" = btrim("name") AND char_length("name") BETWEEN 1 AND 80),
    ADD CONSTRAINT "categories_slug_format_chk" CHECK ("slug" ~ '^[a-z0-9]+(-[a-z0-9]+)*$' AND char_length("slug") <= 80),
    ADD CONSTRAINT "categories_description_length_chk" CHECK ("description" IS NULL OR char_length("description") <= 500),
    ADD CONSTRAINT "categories_not_own_parent_chk" CHECK ("parent_id" IS NULL OR "parent_id" <> "id"),
    ADD CONSTRAINT "categories_sort_order_chk" CHECK ("sort_order" >= 0),
    ADD CONSTRAINT "categories_version_chk" CHECK ("version" >= 1);

-- Sibling names unique case-insensitively, archived included (restore instead of re-creating).
-- NULLS NOT DISTINCT makes top-level categories (parent_id NULL) siblings of each other.
CREATE UNIQUE INDEX "categories_sibling_name_uq"
    ON "categories" ("parent_id", lower("name")) NULLS NOT DISTINCT;
