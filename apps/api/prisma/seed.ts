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

async function seedRoles(
  permissionIds: Map<string, string>,
): Promise<Map<string, string>> {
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
        data: {
          userId,
          organizationId,
          status: "ACTIVE",
          joinedAt: new Date(),
        },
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

  // ── Workforce catalog ────────────────────────────────────────────────────
  const professionIds = await seedProfessions();
  await seedProfessionConfigurations(professionIds);
  const specialtyIds = await seedSpecialties();
  const credentialIds = await seedCredentials();
  const skillIds = await seedSkills();
  await seedRegistrationAuthorities();
  await seedDefaultCredentialLinks(professionIds, credentialIds);
  await seedDefaultSkillLinks(professionIds, skillIds);
  // ─────────────────────────────────────────────────────────────────────────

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
  await ensureMembership(
    scheduler.id,
    demoHospital.id,
    roleIds.get(ROLE_KEYS.SCHEDULER) as string,
  );

  // ── Demo professionals ───────────────────────────────────────────────────
  await seedDemoProfessional(
    demoHospital.id,
    professionIds,
    specialtyIds,
    roleIds,
  );

  console.log(
    "Seed complete. Accounts (link on first Auth0 login by verified email):",
  );
  console.log(
    `  - ${platformAdminEmail} (PLATFORM_ADMIN, Blue Orbit Innovation Labs)`,
  );
  console.log(
    "  - admin@citygeneral.example (HOSPITAL_ADMIN, City General Hospital)",
  );
  console.log(
    "  - scheduler@citygeneral.example (SCHEDULER, City General Hospital)",
  );
  console.log(
    "  - nurse@citygeneral.example (HEALTHCARE_PROFESSIONAL, City General Hospital)",
  );
  console.log(
    "  - doctor@citygeneral.example (HEALTHCARE_PROFESSIONAL, City General Hospital)",
  );
}

// ─── Workforce catalog seed helpers ────────────────────────────────────────

async function seedProfessions(): Promise<Map<string, string>> {
  const ids = new Map<string, string>();

  const professions = [
    { key: "doctor", name: "Doctor" },
    { key: "nurse", name: "Nurse" },
    { key: "physiotherapist", name: "Physiotherapist" },
    { key: "radiographer", name: "Radiographer" },
    { key: "healthcare_assistant", name: "Healthcare Assistant" },
    { key: "pharmacist", name: "Pharmacist" },
    { key: "laboratory_technician", name: "Laboratory Technician" },
  ];

  for (const p of professions) {
    const record = await prisma.profession.upsert({
      where: { key: p.key },
      update: { name: p.name },
      create: { key: p.key, name: p.name },
    });
    ids.set(p.key, record.id);
  }
  return ids;
}

async function seedProfessionConfigurations(
  professionIds: Map<string, string>,
): Promise<void> {
  const configs: Array<{
    key: string;
    requiresRegistration: boolean;
    requiresVerification: boolean;
    defaultShiftDuration: number;
  }> = [
    {
      key: "doctor",
      requiresRegistration: true,
      requiresVerification: true,
      defaultShiftDuration: 480,
    },
    {
      key: "nurse",
      requiresRegistration: true,
      requiresVerification: true,
      defaultShiftDuration: 480,
    },
    {
      key: "physiotherapist",
      requiresRegistration: true,
      requiresVerification: true,
      defaultShiftDuration: 480,
    },
    {
      key: "radiographer",
      requiresRegistration: true,
      requiresVerification: true,
      defaultShiftDuration: 480,
    },
    {
      key: "healthcare_assistant",
      requiresRegistration: false,
      requiresVerification: false,
      defaultShiftDuration: 480,
    },
    {
      key: "pharmacist",
      requiresRegistration: true,
      requiresVerification: true,
      defaultShiftDuration: 480,
    },
    {
      key: "laboratory_technician",
      requiresRegistration: true,
      requiresVerification: false,
      defaultShiftDuration: 480,
    },
  ];

  for (const c of configs) {
    const professionId = professionIds.get(c.key);
    if (!professionId) continue;
    await prisma.professionConfiguration.upsert({
      where: { professionId },
      update: {
        requiresRegistration: c.requiresRegistration,
        requiresVerification: c.requiresVerification,
        defaultShiftDuration: c.defaultShiftDuration,
      },
      create: {
        professionId,
        requiresRegistration: c.requiresRegistration,
        requiresVerification: c.requiresVerification,
        defaultShiftDuration: c.defaultShiftDuration,
      },
    });
  }
}

async function seedSpecialties(): Promise<Map<string, string>> {
  const ids = new Map<string, string>();
  const specialties = [
    { key: "emergency_medicine", name: "Emergency Medicine" },
    { key: "general_medicine", name: "General Medicine" },
    { key: "cardiology", name: "Cardiology" },
    { key: "orthopaedics", name: "Orthopaedics" },
    { key: "icu", name: "Intensive Care Unit" },
    { key: "nicu", name: "Neonatal ICU" },
    { key: "picu", name: "Paediatric ICU" },
    { key: "operating_theatre", name: "Operating Theatre" },
    { key: "general_ward", name: "General Ward" },
    { key: "surgery", name: "Surgery" },
    { key: "paediatrics", name: "Paediatrics" },
  ];
  for (const s of specialties) {
    const record = await prisma.specialty.upsert({
      where: { key: s.key },
      update: { name: s.name },
      create: { key: s.key, name: s.name },
    });
    ids.set(s.key, record.id);
  }
  return ids;
}

async function seedCredentials(): Promise<Map<string, string>> {
  const ids = new Map<string, string>();
  const credentials = [
    { key: "mbbs", name: "MBBS", category: "degree" },
    { key: "md", name: "MD", category: "degree" },
    { key: "ms", name: "MS", category: "degree" },
    { key: "dm", name: "DM", category: "degree" },
    { key: "mch", name: "MCh", category: "degree" },
    { key: "bsc_nursing", name: "BSc Nursing", category: "degree" },
    { key: "gnm", name: "GNM", category: "diploma" },
    { key: "acls", name: "ACLS", category: "certification" },
    { key: "bls", name: "BLS", category: "certification" },
    { key: "atls", name: "ATLS", category: "certification" },
    { key: "pals", name: "PALS", category: "certification" },
  ];
  for (const c of credentials) {
    const record = await prisma.credential.upsert({
      where: { key: c.key },
      update: { name: c.name, category: c.category },
      create: { key: c.key, name: c.name, category: c.category },
    });
    ids.set(c.key, record.id);
  }
  return ids;
}

async function seedSkills(): Promise<Map<string, string>> {
  const ids = new Map<string, string>();
  const skills = [
    {
      key: "ventilator_management",
      name: "Ventilator Management",
      category: "critical_care",
    },
    { key: "trauma_care", name: "Trauma Care", category: "emergency" },
    {
      key: "emergency_triage",
      name: "Emergency Triage",
      category: "emergency",
    },
    { key: "ot_assistance", name: "OT Assistance", category: "surgical" },
    { key: "dialysis", name: "Dialysis", category: "renal" },
    {
      key: "nicu_experience",
      name: "NICU Experience",
      category: "critical_care",
    },
    {
      key: "ecg_interpretation",
      name: "ECG Interpretation",
      category: "cardiology",
    },
    {
      key: "blood_collection",
      name: "Blood Collection",
      category: "phlebotomy",
    },
    { key: "iv_cannulation", name: "IV Cannulation", category: "clinical" },
    { key: "critical_care", name: "Critical Care", category: "critical_care" },
  ];
  for (const s of skills) {
    const record = await prisma.skill.upsert({
      where: { key: s.key },
      update: { name: s.name, category: s.category },
      create: { key: s.key, name: s.name, category: s.category },
    });
    ids.set(s.key, record.id);
  }
  return ids;
}

async function seedRegistrationAuthorities(): Promise<Map<string, string>> {
  const ids = new Map<string, string>();
  const authorities = [
    { key: "gmc", name: "General Medical Council", countryCode: "GB" },
    { key: "nmc", name: "Nursing and Midwifery Council", countryCode: "GB" },
    {
      key: "karnataka_medical_council",
      name: "Karnataka Medical Council",
      countryCode: "IN",
    },
    {
      key: "karnataka_nursing_council",
      name: "Karnataka Nursing Council",
      countryCode: "IN",
    },
  ];
  for (const a of authorities) {
    const record = await prisma.registrationAuthority.upsert({
      where: { key: a.key },
      update: { name: a.name, countryCode: a.countryCode },
      create: { key: a.key, name: a.name, countryCode: a.countryCode },
    });
    ids.set(a.key, record.id);
  }
  return ids;
}

async function seedDefaultCredentialLinks(
  professionIds: Map<string, string>,
  credentialIds: Map<string, string>,
): Promise<void> {
  const links: Array<{ professionKey: string; credentialKeys: string[] }> = [
    {
      professionKey: "doctor",
      credentialKeys: ["mbbs", "acls", "bls", "atls"],
    },
    {
      professionKey: "nurse",
      credentialKeys: ["bsc_nursing", "gnm", "bls", "acls"],
    },
    { professionKey: "physiotherapist", credentialKeys: ["bls"] },
  ];

  for (const link of links) {
    const professionId = professionIds.get(link.professionKey);
    if (!professionId) continue;
    for (const credentialKey of link.credentialKeys) {
      const credentialId = credentialIds.get(credentialKey);
      if (!credentialId) continue;
      await prisma.professionDefaultCredential.upsert({
        where: { professionId_credentialId: { professionId, credentialId } },
        update: {},
        create: { professionId, credentialId },
      });
    }
  }
}

async function seedDefaultSkillLinks(
  professionIds: Map<string, string>,
  skillIds: Map<string, string>,
): Promise<void> {
  const links: Array<{ professionKey: string; skillKeys: string[] }> = [
    {
      professionKey: "doctor",
      skillKeys: [
        "emergency_triage",
        "trauma_care",
        "ecg_interpretation",
        "critical_care",
      ],
    },
    {
      professionKey: "nurse",
      skillKeys: [
        "iv_cannulation",
        "blood_collection",
        "emergency_triage",
        "ventilator_management",
      ],
    },
    {
      professionKey: "healthcare_assistant",
      skillKeys: ["blood_collection", "iv_cannulation"],
    },
    {
      professionKey: "laboratory_technician",
      skillKeys: ["blood_collection"],
    },
  ];

  for (const link of links) {
    const professionId = professionIds.get(link.professionKey);
    if (!professionId) continue;
    for (const skillKey of link.skillKeys) {
      const skillId = skillIds.get(skillKey);
      if (!skillId) continue;
      await prisma.professionDefaultSkill.upsert({
        where: { professionId_skillId: { professionId, skillId } },
        update: {},
        create: { professionId, skillId },
      });
    }
  }
}

async function seedDemoProfessional(
  demoHospitalId: string,
  professionIds: Map<string, string>,
  specialtyIds: Map<string, string>,
  roleIds: Map<string, string>,
): Promise<void> {
  const nurseEmail = "nurse@citygeneral.example";
  const nurseUser = await prisma.user.upsert({
    where: { email: nurseEmail },
    update: {},
    create: {
      email: nurseEmail,
      firstName: "Priya",
      lastName: "Nair",
      status: "ACTIVE",
    },
  });

  await ensureMembership(
    nurseUser.id,
    demoHospitalId,
    roleIds.get(ROLE_KEYS.HEALTHCARE_PROFESSIONAL) as string,
  );

  const doctorEmail = "doctor@citygeneral.example";
  const doctorUser = await prisma.user.upsert({
    where: { email: doctorEmail },
    update: {},
    create: {
      email: doctorEmail,
      firstName: "Rahul",
      lastName: "Sharma",
      status: "ACTIVE",
    },
  });

  await ensureMembership(
    doctorUser.id,
    demoHospitalId,
    roleIds.get(ROLE_KEYS.HEALTHCARE_PROFESSIONAL) as string,
  );

  const nurseProfessionId = professionIds.get("nurse");
  const doctorProfessionId = professionIds.get("doctor");
  const icuSpecialtyId = specialtyIds.get("icu");
  const emergencySpecialtyId = specialtyIds.get("emergency_medicine");

  if (nurseProfessionId) {
    const existing = await prisma.healthcareProfessional.findFirst({
      where: { userId: nurseUser.id, organizationId: demoHospitalId },
    });
    if (!existing) {
      await prisma.healthcareProfessional.create({
        data: {
          userId: nurseUser.id,
          organizationId: demoHospitalId,
          professionId: nurseProfessionId,
          specialtyId: icuSpecialtyId ?? null,
          employmentType: "FULL_TIME",
          experienceYears: 5,
          bio: "Experienced ICU nurse with 5 years of critical care experience.",
        },
      });
    }
  }

  if (doctorProfessionId) {
    const existing = await prisma.healthcareProfessional.findFirst({
      where: { userId: doctorUser.id, organizationId: demoHospitalId },
    });
    if (!existing) {
      await prisma.healthcareProfessional.create({
        data: {
          userId: doctorUser.id,
          organizationId: demoHospitalId,
          professionId: doctorProfessionId,
          specialtyId: emergencySpecialtyId ?? null,
          employmentType: "FULL_TIME",
          experienceYears: 8,
          bio: "Emergency medicine physician with ACLS and ATLS certification.",
        },
      });
    }
  }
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
