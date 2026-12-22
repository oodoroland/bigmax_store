-- CreateEnum
CREATE TYPE "user_status" AS ENUM ('ACTIVE', 'DISABLED');

-- CreateEnum
CREATE TYPE "staff_role" AS ENUM ('OWNER', 'SALES', 'INVENTORY', 'FINANCE', 'FULFILLMENT', 'CATALOG');

-- CreateTable
CREATE TABLE "users" (
    "id" UUID NOT NULL DEFAULT uuidv7(),
    "email" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "password_hash" TEXT NOT NULL,
    "status" "user_status" NOT NULL DEFAULT 'ACTIVE',
    "must_change_password" BOOLEAN NOT NULL DEFAULT false,
    "failed_login_count" INTEGER NOT NULL DEFAULT 0,
    "locked_until" TIMESTAMPTZ(6),
    "password_changed_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "last_login_at" TIMESTAMPTZ(6),
    "version" INTEGER NOT NULL DEFAULT 1,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "users_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "staff_roles" (
    "business_id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "role" "staff_role" NOT NULL,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "staff_roles_pkey" PRIMARY KEY ("business_id","user_id","role")
);

-- CreateTable
CREATE TABLE "sessions" (
    "id" UUID NOT NULL DEFAULT uuidv7(),
    "token_hash" BYTEA NOT NULL,
    "user_id" UUID NOT NULL,
    "business_id" UUID NOT NULL,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "last_seen_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "absolute_expires_at" TIMESTAMPTZ(6) NOT NULL,
    "revoked_at" TIMESTAMPTZ(6),
    "revoked_reason" TEXT,
    "ip_address" INET,
    "user_agent" TEXT,

    CONSTRAINT "sessions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "audit_events" (
    "id" UUID NOT NULL DEFAULT uuidv7(),
    "business_id" UUID,
    "actor_type" TEXT NOT NULL,
    "actor_id" UUID,
    "action" TEXT NOT NULL,
    "target_type" TEXT,
    "target_id" TEXT,
    "outcome" TEXT NOT NULL,
    "reason" TEXT,
    "metadata" JSONB,
    "request_id" TEXT,
    "ip_address" INET,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "audit_events_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "users_email_uq" ON "users"("email");

-- CreateIndex
CREATE INDEX "staff_roles_user_idx" ON "staff_roles"("user_id");

-- CreateIndex
CREATE UNIQUE INDEX "sessions_token_hash_uq" ON "sessions"("token_hash");

-- CreateIndex
CREATE INDEX "sessions_user_created_idx" ON "sessions"("user_id", "created_at");

-- CreateIndex
CREATE INDEX "audit_events_business_created_idx" ON "audit_events"("business_id", "created_at");

-- CreateIndex
CREATE INDEX "audit_events_target_idx" ON "audit_events"("target_type", "target_id");

-- CreateIndex
CREATE INDEX "audit_events_actor_created_idx" ON "audit_events"("actor_id", "created_at");

-- AddForeignKey
ALTER TABLE "staff_roles" ADD CONSTRAINT "staff_roles_business_id_fkey" FOREIGN KEY ("business_id") REFERENCES "businesses"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "staff_roles" ADD CONSTRAINT "staff_roles_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "sessions" ADD CONSTRAINT "sessions_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "sessions" ADD CONSTRAINT "sessions_business_id_fkey" FOREIGN KEY ("business_id") REFERENCES "businesses"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- ───────────── Hand-written constraints (see docs/adrs/014) ─────────────

ALTER TABLE "users"
    ADD CONSTRAINT "users_email_normalized_chk" CHECK ("email" = lower(btrim("email"))),
    ADD CONSTRAINT "users_email_format_chk" CHECK (char_length("email") BETWEEN 3 AND 254 AND position('@' IN "email") > 1),
    ADD CONSTRAINT "users_name_length_chk" CHECK (char_length(btrim("name")) BETWEEN 1 AND 120),
    ADD CONSTRAINT "users_password_hash_format_chk" CHECK ("password_hash" LIKE '$argon2id$%'),
    ADD CONSTRAINT "users_failed_login_count_chk" CHECK ("failed_login_count" >= 0),
    ADD CONSTRAINT "users_version_chk" CHECK ("version" >= 1);

ALTER TABLE "sessions"
    ADD CONSTRAINT "sessions_token_hash_length_chk" CHECK (octet_length("token_hash") = 32),
    ADD CONSTRAINT "sessions_expiry_chk" CHECK ("absolute_expires_at" > "created_at"),
    ADD CONSTRAINT "sessions_revocation_chk" CHECK (("revoked_at" IS NULL) = ("revoked_reason" IS NULL)),
    ADD CONSTRAINT "sessions_user_agent_length_chk" CHECK ("user_agent" IS NULL OR char_length("user_agent") <= 512);

-- Active-session lookups per user (session cap, revoke-all) skip revoked history.
CREATE INDEX "sessions_user_active_idx" ON "sessions" ("user_id", "created_at") WHERE "revoked_at" IS NULL;

ALTER TABLE "audit_events"
    ADD CONSTRAINT "audit_events_actor_type_chk" CHECK ("actor_type" IN ('STAFF', 'CUSTOMER', 'SYSTEM', 'ANONYMOUS')),
    ADD CONSTRAINT "audit_events_outcome_chk" CHECK ("outcome" IN ('SUCCESS', 'DENIED', 'FAILED')),
    ADD CONSTRAINT "audit_events_action_length_chk" CHECK (char_length("action") BETWEEN 1 AND 100);

-- Audit trail is append-only, even for the application's own database role (§10).
CREATE FUNCTION "audit_events_block_mutation"() RETURNS trigger
    LANGUAGE plpgsql AS $$
BEGIN
    RAISE EXCEPTION 'audit_events is append-only' USING ERRCODE = 'insufficient_privilege';
END;
$$;

CREATE TRIGGER "audit_events_no_update_delete"
    BEFORE UPDATE OR DELETE ON "audit_events"
    FOR EACH ROW EXECUTE FUNCTION "audit_events_block_mutation"();

CREATE TRIGGER "audit_events_no_truncate"
    BEFORE TRUNCATE ON "audit_events"
    FOR EACH STATEMENT EXECUTE FUNCTION "audit_events_block_mutation"();
