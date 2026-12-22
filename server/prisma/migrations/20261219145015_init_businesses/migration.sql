-- CreateTable
CREATE TABLE "businesses" (
    "id" UUID NOT NULL DEFAULT uuidv7(),
    "name" TEXT NOT NULL,
    "timezone" TEXT NOT NULL,
    "policy_version" INTEGER NOT NULL DEFAULT 1,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "businesses_pkey" PRIMARY KEY ("id")
);

-- Hand-written constraints (Prisma schema cannot express CHECK). See docs/adrs/014.
ALTER TABLE "businesses"
    ADD CONSTRAINT "businesses_name_length_chk" CHECK (char_length(btrim("name")) BETWEEN 1 AND 200),
    ADD CONSTRAINT "businesses_timezone_length_chk" CHECK (char_length("timezone") BETWEEN 1 AND 64),
    ADD CONSTRAINT "businesses_policy_version_chk" CHECK ("policy_version" >= 1);
