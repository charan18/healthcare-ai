/**
 * Database seed — Multi-Tenant Organization & RBAC baseline (ADR-0006).
 *
 * Idempotent (upsert-only). Seeds:
 *   1. The full permission catalog (from @hwp/types — the same source
 *      of truth the web app uses for role-aware navigation).
 *   2. System roles (with their scope) and permission mappings.
 *      PLATFORM_ADMIN receives every permission — authorization stays
 *      permission-based with no role special-casing in guards.
 *   3. The platform organization (holds SYSTEM-scope memberships).
 *   4. A platform admin account (email from SEED_ADMIN_EMAIL) holding a
 *      PLATFORM_ADMIN membership in the platform organization.
 *   5. A demo hospital with a hospital admin and a scheduler.
 *
 * Accounts carry no credentials — authentication is delegated to the
 * external identity provider. On a user's first Auth0 login, the
 * verified-token email links the identity to the pre-provisioned
 * account automatically (see IdentitySyncService). Create the matching
 * users in your Auth0 tenant with the same email addresses.
 *
 * Run: pnpm --filter=@hwp/api db:seed
 */
import { PrismaClient } from "@prisma/client";

import {
  PERMISSIONS,
  ROLE_KEYS,
  ROLE_PERMISSION_MATRIX,
  ROLE_SCOPE_MAP,
  type PermissionKey,
} from "@hwp/types";

const prisma = new PrismaClient();

async function seedPermissions(): Promise<Map<string, string>> {
  const ids = new Map<string, string>();
  for (const permission of PERMISSIONS) {
    const record = await prisma.permission.upsert({
      where: { key: permission.key },
      update: { description: permission.description },
      create: { key: permission.key, description: permission.description },
    });
    ids.set(permission.key, record.id);
  }
  return ids;
}

async function seedRoles(permissionIds: Map<string, string>): Promise<Map<string, string>> {
  const roleIds = new Map<string, string>();

  for (const roleKey of Object.values(ROLE_KEYS)) {
    const role = await prisma.role.upsert({
      where: { key: roleKey },
      update: { scope: ROLE_SCOPE_MAP[roleKey] },
      create: {
        key: roleKey,
        name: roleKey
          .split("_")
          .map((part) => part.charAt(0) + part.slice(1).toLowerCase())
          .join(" "),
        description: `System role: ${roleKey}`,
        scope: ROLE_SCOPE_MAP[roleKey],
        isSystem: true,
      },
    });
    roleIds.set(roleKey, role.id);

    const granted: readonly PermissionKey[] = ROLE_PERMISSION_MATRIX[roleKey];
    for (const permissionKey of granted) {
      const permissionId = permissionIds.get(permissionKey);
      if (!permissionId) {
        throw new Error(`Permission catalog is missing "${permissionKey}"`);
      }
      await prisma.rolePermission.upsert({
        where: { roleId_permissionId: { roleId: role.id, permissionId } },
        update: {},
        create: { roleId: role.id, permissionId },
      });
    }
  }

  return roleIds;
}

async function ensureMembership(
  userId: string,
  organizationId: string,
  roleId: string,
): Promise<void> {
  const existing = await prisma.membership.findFirst({
    where: { userId, organizationId },
  });
  const membership = existing
    ? await prisma.membership.update({
        where: { id: existing.id },
        data: {
          status: "ACTIVE",
          deletedAt: null,
          joinedAt: existing.joinedAt ?? new Date(),
        },
      })
    : await prisma.membership.create({
        data: { userId, organizationId, status: "ACTIVE", joinedAt: new Date() },
      });
  // Multi-role model (ADR-0007): the role is attached via the join table.
  await prisma.membershipRole.upsert({
    where: { membershipId_roleId: { membershipId: membership.id, roleId } },
    update: {},
    create: { membershipId: membership.id, roleId },
  });
}

/** Every organization owns a settings row (ADR-0007) — idempotent. */
async function ensureSettings(organizationId: string): Promise<void> {
  await prisma.organizationSettings.upsert({
    where: { organizationId },
    update: {},
    create: { organizationId },
  });
}

async function main(): Promise<void> {
  const permissionIds = await seedPermissions();
  const roleIds = await seedRoles(permissionIds);

  const platformOrganization = await prisma.organization.upsert({
    where: { slug: "blue-orbit-platform" },
    update: {},
    create: { name: "Blue Orbit Innovation Labs", slug: "blue-orbit-platform" },
  });
  await ensureSettings(platformOrganization.id);

  const platformAdminEmail = (
    process.env.SEED_ADMIN_EMAIL ?? "admin@blueorbit.local"
  ).toLowerCase();
  const platformAdmin = await prisma.user.upsert({
    where: { email: platformAdminEmail },
    update: {},
    create: {
      email: platformAdminEmail,
      firstName: "Platform",
      lastName: "Admin",
      status: "ACTIVE",
    },
  });
  await ensureMembership(
    platformAdmin.id,
    platformOrganization.id,
    roleIds.get(ROLE_KEYS.PLATFORM_ADMIN) as string,
  );

  const demoHospital = await prisma.organization.upsert({
    where: { slug: "city-general-hospital" },
    update: {},
    create: {
      name: "City General Hospital",
      slug: "city-general-hospital",
      registrationNumber: "CGH-2026-0001",
      email: "info@citygeneral.example",
    },
  });
  await ensureSettings(demoHospital.id);

  const hospitalAdmin = await prisma.user.upsert({
    where: { email: "admin@citygeneral.example" },
    update: {},
    create: {
      email: "admin@citygeneral.example",
      firstName: "Ananya",
      lastName: "Rao",
      status: "ACTIVE",
    },
  });
  await ensureMembership(
    hospitalAdmin.id,
    demoHospital.id,
    roleIds.get(ROLE_KEYS.HOSPITAL_ADMIN) as string,
  );

  const scheduler = await prisma.user.upsert({
    where: { email: "scheduler@citygeneral.example" },
    update: {},
    create: {
      email: "scheduler@citygeneral.example",
      firstName: "Vikram",
      lastName: "Mehta",
      status: "ACTIVE",
    },
  });
  await ensureMembership(scheduler.id, demoHospital.id, roleIds.get(ROLE_KEYS.SCHEDULER) as string);

  console.log("Seed complete. Accounts (link on first Auth0 login by verified email):");
  console.log(`  - ${platformAdminEmail} (PLATFORM_ADMIN, Blue Orbit Innovation Labs)`);
  console.log("  - admin@citygeneral.example (HOSPITAL_ADMIN, City General Hospital)");
  console.log("  - scheduler@citygeneral.example (SCHEDULER, City General Hospital)");
}

main()
  .then(async () => {
    await prisma.$disconnect();
  })
  .catch(async (error) => {
    console.error(error);
    await prisma.$disconnect();
    process.exit(1);
  });
