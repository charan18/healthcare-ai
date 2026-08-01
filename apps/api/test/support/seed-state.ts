/** Seed helpers for the in-memory graph — mirrors the production seed. */
import type { RoleKey } from "@hwp/types";

import { nextId } from "./in-memory-prisma";
import type {
  FakeAvailability,
  FakeCredential,
  FakeHealthcareProfessional,
  FakeMembership,
  FakeOrganization,
  FakeProfession,
  FakeProfessionConfiguration,
  FakeProfessionalRegistration,
  FakeRegistrationAuthority,
  FakeSkill,
  FakeSpecialty,
  FakeUser,
  InMemoryPrisma,
} from "./in-memory-prisma";

export function addOrganization(
  prisma: InMemoryPrisma,
  overrides: Partial<FakeOrganization> & { name: string; slug: string },
): FakeOrganization {
  const organization: FakeOrganization = {
    id: overrides.id ?? nextId(),
    registrationNumber: null,
    email: null,
    phone: null,
    address: null,
    status: "ACTIVE",
    createdAt: new Date("2026-01-01T00:00:00Z"),
    updatedAt: new Date("2026-01-01T00:00:00Z"),
    deletedAt: null,
    ...overrides,
  };
  prisma.state.organizations.push(organization);
  // Every organization owns a settings row (ADR-0007) — as in production.
  prisma.createSettingsRow(organization.id);
  return organization;
}

export function addUser(
  prisma: InMemoryPrisma,
  overrides: Partial<FakeUser> & { email: string },
): FakeUser {
  const user: FakeUser = {
    id: overrides.id ?? nextId(),
    auth0UserId: null,
    firstName: "Test",
    lastName: "User",
    phone: null,
    avatarUrl: null,
    status: "ACTIVE",
    lastLoginAt: null,
    createdAt: new Date("2026-01-01T00:00:00Z"),
    updatedAt: new Date("2026-01-01T00:00:00Z"),
    deletedAt: null,
    ...overrides,
    email: overrides.email.toLowerCase(),
  };
  prisma.state.users.push(user);
  return user;
}

// ── Workforce seed helpers ───────────────────────────────────────────────────

export function addProfession(
  prisma: InMemoryPrisma,
  overrides: Partial<FakeProfession> & { key: string; name: string },
  config: Partial<FakeProfessionConfiguration> = {},
): FakeProfession {
  const profession: FakeProfession = {
    id: overrides.id ?? nextId(),
    description: null,
    isActive: true,
    createdAt: new Date("2026-01-01T00:00:00Z"),
    updatedAt: new Date("2026-01-01T00:00:00Z"),
    deletedAt: null,
    createdBy: null,
    updatedBy: null,
    ...overrides,
  };
  prisma.state.professions.push(profession);
  prisma.state.professionConfigurations.push({
    professionId: profession.id,
    requiresRegistration: config.requiresRegistration ?? true,
    requiresVerification: config.requiresVerification ?? true,
    defaultShiftDuration: config.defaultShiftDuration ?? 480,
    createdAt: new Date("2026-01-01T00:00:00Z"),
    updatedAt: new Date("2026-01-01T00:00:00Z"),
    createdBy: null,
    updatedBy: null,
  });
  return profession;
}

export function addSpecialty(
  prisma: InMemoryPrisma,
  overrides: Partial<FakeSpecialty> & { key: string; name: string },
): FakeSpecialty {
  const specialty: FakeSpecialty = {
    id: overrides.id ?? nextId(),
    description: null,
    isActive: true,
    createdAt: new Date("2026-01-01T00:00:00Z"),
    updatedAt: new Date("2026-01-01T00:00:00Z"),
    deletedAt: null,
    createdBy: null,
    updatedBy: null,
    ...overrides,
  };
  prisma.state.specialties.push(specialty);
  return specialty;
}

export function addRegistrationAuthority(
  prisma: InMemoryPrisma,
  overrides: Partial<FakeRegistrationAuthority> & { key: string; name: string },
): FakeRegistrationAuthority {
  const authority: FakeRegistrationAuthority = {
    id: overrides.id ?? nextId(),
    countryCode: null,
    description: null,
    isActive: true,
    createdAt: new Date("2026-01-01T00:00:00Z"),
    updatedAt: new Date("2026-01-01T00:00:00Z"),
    deletedAt: null,
    createdBy: null,
    updatedBy: null,
    ...overrides,
  };
  prisma.state.registrationAuthorities.push(authority);
  return authority;
}

export function addCredential(
  prisma: InMemoryPrisma,
  overrides: Partial<FakeCredential> & { key: string; name: string },
): FakeCredential {
  const credential: FakeCredential = {
    id: overrides.id ?? nextId(),
    description: null,
    category: null,
    isActive: true,
    createdAt: new Date("2026-01-01T00:00:00Z"),
    updatedAt: new Date("2026-01-01T00:00:00Z"),
    deletedAt: null,
    createdBy: null,
    updatedBy: null,
    ...overrides,
  };
  prisma.state.credentials.push(credential);
  return credential;
}

export function addSkill(
  prisma: InMemoryPrisma,
  overrides: Partial<FakeSkill> & { key: string; name: string },
): FakeSkill {
  const skill: FakeSkill = {
    id: overrides.id ?? nextId(),
    description: null,
    category: null,
    isActive: true,
    createdAt: new Date("2026-01-01T00:00:00Z"),
    updatedAt: new Date("2026-01-01T00:00:00Z"),
    deletedAt: null,
    createdBy: null,
    updatedBy: null,
    ...overrides,
  };
  prisma.state.skills.push(skill);
  return skill;
}

export function addHealthcareProfessional(
  prisma: InMemoryPrisma,
  overrides: Partial<FakeHealthcareProfessional> & {
    userId: string;
    organizationId: string;
    professionId: string;
  },
): FakeHealthcareProfessional {
  const hp: FakeHealthcareProfessional = {
    id: overrides.id ?? nextId(),
    specialtyId: null,
    employmentType: "FULL_TIME",
    experienceYears: 0,
    bio: null,
    profilePhoto: null,
    verificationStatus: "DRAFT",
    status: "ACTIVE",
    createdAt: new Date("2026-01-01T00:00:00Z"),
    updatedAt: new Date("2026-01-01T00:00:00Z"),
    deletedAt: null,
    createdBy: null,
    updatedBy: null,
    ...overrides,
  };
  prisma.state.healthcareProfessionals.push(hp);
  return hp;
}

export function addProfessionalRegistration(
  prisma: InMemoryPrisma,
  overrides: Partial<FakeProfessionalRegistration> & {
    professionalId: string;
    authorityId: string;
    registrationNumber: string;
  },
): FakeProfessionalRegistration {
  const reg: FakeProfessionalRegistration = {
    id: overrides.id ?? nextId(),
    issueDate: new Date("2025-01-01T00:00:00Z"),
    expiryDate: null,
    verificationStatus: "DRAFT",
    verifiedAt: null,
    verifiedBy: null,
    createdAt: new Date("2026-01-01T00:00:00Z"),
    updatedAt: new Date("2026-01-01T00:00:00Z"),
    deletedAt: null,
    createdBy: null,
    updatedBy: null,
    ...overrides,
  };
  prisma.state.professionalRegistrations.push(reg);
  return reg;
}

export function addAvailability(
  prisma: InMemoryPrisma,
  overrides: Partial<FakeAvailability> & {
    professionalId: string;
    status: string;
  },
): FakeAvailability {
  const avail: FakeAvailability = {
    id: overrides.id ?? nextId(),
    preferredShift: null,
    preferredDays: [],
    maximumWeeklyHours: null,
    minimumNoticeHours: null,
    notes: null,
    updatedAt: new Date("2026-01-01T00:00:00Z"),
    updatedBy: null,
    ...overrides,
  };
  prisma.state.availabilities.push(avail);
  return avail;
}

export function addMembership(
  prisma: InMemoryPrisma,
  user: FakeUser,
  organization: FakeOrganization,
  roleKeys: RoleKey | RoleKey[],
  overrides: Partial<FakeMembership> = {},
): FakeMembership {
  const keys = Array.isArray(roleKeys) ? roleKeys : [roleKeys];
  const roles = keys.map((key) => {
    const role = prisma.state.roles.find((entry) => entry.key === key);
    if (!role) {
      throw new Error(`Unknown role ${key}`);
    }
    return role;
  });
  const membership: FakeMembership = {
    id: nextId(),
    userId: user.id,
    organizationId: organization.id,
    status: "ACTIVE",
    joinedAt: new Date("2026-01-01T00:00:00Z"),
    invitedBy: null,
    invitationAcceptedAt: new Date("2026-01-01T00:00:00Z"),
    invitationTokenHash: null,
    invitationExpiresAt: null,
    createdAt: new Date("2026-01-01T00:00:00Z"),
    updatedAt: new Date("2026-01-01T00:00:00Z"),
    deletedAt: null,
    ...overrides,
  };
  prisma.state.memberships.push(membership);
  for (const role of roles) {
    prisma.state.membershipRoles.push({
      id: nextId(),
      membershipId: membership.id,
      roleId: role.id,
      createdAt: new Date("2026-01-01T00:00:00Z"),
    });
  }
  return membership;
}
