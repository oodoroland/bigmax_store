-- Single-store deployment (engineering standard ADR-002): each client runs its own deployment and
-- database, so rows no longer carry a business_id and the businesses table goes away.
-- Every existing row belongs to the one business, so no information is lost.

-- staff_roles: a user's roles, keyed by (user_id, role). The PK's leading user_id column replaces
-- the separate user index.
ALTER TABLE "staff_roles" DROP CONSTRAINT "staff_roles_business_id_fkey";
ALTER TABLE "staff_roles" DROP CONSTRAINT "staff_roles_pkey";
ALTER TABLE "staff_roles" DROP COLUMN "business_id";
ALTER TABLE "staff_roles" ADD CONSTRAINT "staff_roles_pkey" PRIMARY KEY ("user_id", "role");
DROP INDEX "staff_roles_user_idx";

-- sessions
ALTER TABLE "sessions" DROP CONSTRAINT "sessions_business_id_fkey";
ALTER TABLE "sessions" DROP COLUMN "business_id";

-- audit_events: a schema change, not a row change, so the append-only trigger is unaffected.
-- The time index keeps the audit list (newest first) fast without the business prefix.
DROP INDEX "audit_events_business_created_idx";
ALTER TABLE "audit_events" DROP COLUMN "business_id";
CREATE INDEX "audit_events_created_idx" ON "audit_events" ("created_at");

DROP TABLE "businesses";
