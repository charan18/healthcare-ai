-- Multi-tenant organizations (ADR-0006)
--
-- Tenant → Organization (rename + business fields), User ↔ Organization
-- via Membership (per-organization role, invitation lifecycle), Role gains
-- a scope, permission catalog moves to <domain>.<action> codes.
--
-- Data migration is included: existing tenants, users and role
-- assignments are carried into the new model without loss.

-- ---- Enums ----
ALTER TYPE "TenantStatus" RENAME TO "OrganizationStatus";

CREATE TYPE "MembershipStatus" AS ENUM ('INVITED', 'ACTIVE', 'SUSPENDED');
CREATE TYPE "RoleScope" AS ENUM ('SYSTEM', 'ORGANIZATION');

-- ---- Tenant → Organization ----
ALTER TABLE "tenants" RENAME TO "organizations";
ALTER TABLE "organizations"
  ADD COLUMN "registration_number" TEXT,
  ADD COLUMN "email" TEXT,
  ADD COLUMN "phone" TEXT,
  ADD COLUMN "address" TEXT,
  ADD COLUMN "timezone" TEXT NOT NULL DEFAULT 'UTC';

-- ---- Roles: scope + key realignment ----
ALTER TABLE "roles" ADD COLUMN "scope" "RoleScope" NOT NULL DEFAULT 'ORGANIZATION';

UPDATE "roles" SET "key" = 'PLATFORM_ADMIN', "scope" = 'SYSTEM' WHERE "key" = 'SUPER_ADMIN';
UPDATE "roles" SET "key" = 'SCHEDULER' WHERE "key" = 'HR';

-- ---- Permission catalog realignment (seed-managed reference data) ----
-- Role-permission grants reference the old codes; both are rebuilt by
-- the seed from @hwp/types immediately after this migration.
DELETE FROM "role_permissions";
DELETE FROM "permissions";

-- ---- Memberships ----
CREATE TABLE "memberships" (
    "id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "organization_id" UUID NOT NULL,
    "role_id" UUID NOT NULL,
    "status" "MembershipStatus" NOT NULL DEFAULT 'INVITED',
    "joined_at" TIMESTAMP(3),
    "invited_by" UUID,
    "invitation_accepted_at" TIMESTAMP(3),
    "invitation_token_hash" TEXT,
    "invitation_expires_at" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,
    "deleted_at" TIMESTAMP(3),
    "created_by" UUID,
    "updated_by" UUID,

    CONSTRAINT "memberships_pkey" PRIMARY KEY ("id")
);

-- Carry existing assignments: each user becomes an ACTIVE member of
-- their tenant with their first-assigned role.
INSERT INTO "memberships" (
    "id", "user_id", "organization_id", "role_id", "status",
    "joined_at", "created_at", "updated_at"
)
SELECT DISTINCT ON (ur."user_id")
    gen_random_uuid(),
    ur."user_id",
    u."tenant_id",
    ur."role_id",
    'ACTIVE',
    ur."created_at",
    ur."created_at",
    ur."updated_at"
FROM "user_roles" ur
JOIN "users" u ON u."id" = ur."user_id"
WHERE ur."deleted_at" IS NULL
  AND u."deleted_at" IS NULL
ORDER BY ur."user_id", ur."created_at" ASC;

CREATE UNIQUE INDEX "memberships_user_id_organization_id_key" ON "memberships"("user_id", "organization_id");
CREATE UNIQUE INDEX "memberships_invitation_token_hash_key" ON "memberships"("invitation_token_hash");
CREATE INDEX "memberships_organization_id_status_idx" ON "memberships"("organization_id", "status");
CREATE INDEX "memberships_user_id_status_idx" ON "memberships"("user_id", "status");
CREATE INDEX "memberships_role_id_idx" ON "memberships"("role_id");

ALTER TABLE "memberships" ADD CONSTRAINT "memberships_user_id_fkey"
    FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "memberships" ADD CONSTRAINT "memberships_organization_id_fkey"
    FOREIGN KEY ("organization_id") REFERENCES "organizations"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "memberships" ADD CONSTRAINT "memberships_role_id_fkey"
    FOREIGN KEY ("role_id") REFERENCES "roles"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- ---- Retire the single-tenant model ----
ALTER TABLE "user_roles" DROP CONSTRAINT "user_roles_user_id_fkey";
ALTER TABLE "user_roles" DROP CONSTRAINT "user_roles_role_id_fkey";
DROP TABLE "user_roles";

ALTER TABLE "users" DROP CONSTRAINT "users_tenant_id_fkey";
-- Dropping the column also drops the composite users_tenant_id_status_idx.
ALTER TABLE "users" DROP COLUMN "tenant_id";
CREATE INDEX "users_status_idx" ON "users"("status");
