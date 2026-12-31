-- Catalog brands (increment 1.2, ADR-017 §2.3). Single store: no business_id.

-- CreateTable
CREATE TABLE "brands" (
    "id" UUID NOT NULL DEFAULT uuidv7(),
    "name" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "description" TEXT,
    "is_visible" BOOLEAN NOT NULL DEFAULT true,
    "sort_order" INTEGER NOT NULL DEFAULT 0,
    "version" INTEGER NOT NULL DEFAULT 1,
    "archived_at" TIMESTAMPTZ(6),
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "brands_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "brands_slug_uq" ON "brands"("slug");

-- ───────────── Hand-written constraints (ADR-014) ─────────────

ALTER TABLE "brands"
    ADD CONSTRAINT "brands_name_chk" CHECK ("name" = btrim("name") AND char_length("name") BETWEEN 1 AND 80),
    ADD CONSTRAINT "brands_slug_format_chk" CHECK ("slug" ~ '^[a-z0-9]+(-[a-z0-9]+)*$' AND char_length("slug") <= 80),
    ADD CONSTRAINT "brands_description_length_chk" CHECK ("description" IS NULL OR char_length("description") <= 500),
    ADD CONSTRAINT "brands_sort_order_chk" CHECK ("sort_order" >= 0),
    ADD CONSTRAINT "brands_version_chk" CHECK ("version" >= 1);

-- Names unique case-insensitively, archived included (restore instead of re-creating).
CREATE UNIQUE INDEX "brands_name_uq" ON "brands" (lower("name"));
