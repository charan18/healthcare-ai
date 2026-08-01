-- Membership roles, organization settings & audit trail (ADR-0007)
--
--   1. Membership → Role becomes many-to-many via membership_roles
--      (a membership holds at least one role; effective permissions are
--      the union of its roles).
--   2. organization_settings carries operational configuration
--      (timezone moves here from organizations) so later sprints read
--      settings instead of adding columns.
--   3. audit_events is the append-only trail written by the
--      AuditService from domain events.
--
-- Data migration is included: existing membership role assignments and
-- organization timezones are carried into the new tables without loss.

-- ---- Membership ↔ Role many-to-many ----
CREATE TABLE "membership_roles" (
    "id" UUID NOT NULL,
    "membership_id" UUID NOT NULL,
    "role_id" UUID NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "membership_roles_pkey" PRIMARY KEY ("id")
);

-- Carry every existing single-role assignment into the join table.
INSERT INTO "membership_roles" ("id", "membership_id", "role_id", "created_at")
SELECT gen_random_uuid(), m."id", m."role_id", m."created_at"
FROM "memberships" m;

CREATE UNIQUE INDEX "membership_roles_membership_id_role_id_key" ON "membership_roles"("membership_id", "role_id");
CREATE INDEX "membership_roles_role_id_idx" ON "membership_roles"("role_id");

ALTER TABLE "membership_roles"
  ADD CONSTRAINT "membership_roles_membership_id_fkey"
  FOREIGN KEY ("membership_id") REFERENCES "memberships"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "membership_roles"
  ADD CONSTRAINT "membership_roles_role_id_fkey"
  FOREIGN KEY ("role_id") REFERENCES "roles"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- The column (with its index and foreign key) is superseded by the join table.
ALTER TABLE "memberships" DROP COLUMN "role_id";

-- ---- Organization settings ----
CREATE TABLE "organization_settings" (
    "id" UUID NOT NULL,
    "organization_id" UUID NOT NULL,
    "timezone" TEXT NOT NULL DEFAULT 'UTC',
    "currency" TEXT NOT NULL DEFAULT 'USD',
    "week_start" INTEGER NOT NULL DEFAULT 1,
    "shift_approval_required" BOOLEAN NOT NULL DEFAULT false,
    "notification_defaults" JSONB NOT NULL DEFAULT '{}',
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,
    "created_by" UUID,
    "updated_by" UUID,

    CONSTRAINT "organization_settings_pkey" PRIMARY KEY ("id")
);

-- Backfill one settings row per organization, preserving timezones.
INSERT INTO "organization_settings" (
    "id", "organization_id", "timezone", "created_at", "updated_at"
)
SELECT gen_random_uuid(), o."id", o."timezone", o."created_at", o."updated_at"
FROM "organizations" o;

CREATE UNIQUE INDEX "organization_settings_organization_id_key" ON "organization_settings"("organization_id");

ALTER TABLE "organization_settings"
  ADD CONSTRAINT "organization_settings_organization_id_fkey"
  FOREIGN KEY ("organization_id") REFERENCES "organizations"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- Timezone now lives in organization_settings.
ALTER TABLE "organizations" DROP COLUMN "timezone";

-- ---- Append-only audit trail ----
CREATE TABLE "audit_events" (
    "id" UUID NOT NULL,
    "occurred_at" TIMESTAMP(3) NOT NULL,
    "actor_id" UUID,
    "organization_id" UUID,
    "action" TEXT NOT NULL,
    "target_type" TEXT NOT NULL,
    "target_id" UUID NOT NULL,
    "metadata" JSONB NOT NULL DEFAULT '{}',
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "audit_events_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "audit_events_organization_id_created_at_idx" ON "audit_events"("organization_id", "created_at");
CREATE INDEX "audit_events_actor_id_idx" ON "audit_events"("actor_id");
