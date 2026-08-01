/**
 * In-memory Prisma fake for e2e tests (ADR-0006/ADR-0007 model).
 *
 * Emulates the exact query shapes the repositories issue — where
 * clauses, nested creates, pagination, ordering — over an in-memory
 * graph of organizations, settings, users, memberships, membership
 * roles, roles, permissions and audit events. The full relation graph
 * is always attached; repositories pick what their include selects, so
 * extra fields are harmless.
 */
import { createHash } from "node:crypto";

import {
  PERMISSIONS,
  ROLE_KEYS,
  ROLE_PERMISSION_MATRIX,
  ROLE_SCOPE_MAP,
  type RoleKey,
} from "@hwp/types";

export type FakeRole = {
  id: string;
  key: string;
  name: string;
  description: string | null;
  scope: string;
  isSystem: boolean;
  deletedAt: Date | null;
  rolePermissions: {
    deletedAt: Date | null;
    permission: { key: string; deletedAt: Date | null };
  }[];
};

export type FakeOrganization = {
  id: string;
  name: string;
  slug: string;
  registrationNumber: string | null;
  email: string | null;
  phone: string | null;
  address: string | null;
  status: string;
  createdAt: Date;
  updatedAt: Date;
  deletedAt: Date | null;
};

export type FakeOrganizationSettings = {
  id: string;
  organizationId: string;
  timezone: string;
  currency: string;
  weekStart: number;
  shiftApprovalRequired: boolean;
  notificationDefaults: Record<string, unknown>;
  createdAt: Date;
  updatedAt: Date;
  createdBy: string | null;
  updatedBy: string | null;
};

export type FakeUser = {
  id: string;
  auth0UserId: string | null;
  email: string;
  firstName: string;
  lastName: string;
  phone: string | null;
  avatarUrl: string | null;
  status: string;
  lastLoginAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
  deletedAt: Date | null;
};

export type FakeMembership = {
  id: string;
  userId: string;
  organizationId: string;
  status: string;
  joinedAt: Date | null;
  invitedBy: string | null;
  invitationAcceptedAt: Date | null;
  invitationTokenHash: string | null;
  invitationExpiresAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
  deletedAt: Date | null;
};

export type FakeMembershipRole = {
  id: string;
  membershipId: string;
  roleId: string;
  createdAt: Date;
};

export type FakeAuditEvent = {
  id: string;
  occurredAt: Date;
  actorId: string | null;
  organizationId: string | null;
  action: string;
  targetType: string;
  targetId: string;
  metadata: Record<string, unknown>;
  createdAt: Date;
};

// ── Workforce (Sprint 4) ─────────────────────────────────────────────────────

export type FakeProfession = {
  id: string;
  key: string;
  name: string;
  description: string | null;
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
  deletedAt: Date | null;
  createdBy: string | null;
  updatedBy: string | null;
};

export type FakeProfessionConfiguration = {
  professionId: string;
  requiresRegistration: boolean;
  requiresVerification: boolean;
  defaultShiftDuration: number;
  createdAt: Date;
  updatedAt: Date;
  createdBy: string | null;
  updatedBy: string | null;
};

export type FakeProfessionDefaultCredential = {
  professionId: string;
  credentialId: string;
};

export type FakeProfessionDefaultSkill = {
  professionId: string;
  skillId: string;
};

export type FakeSpecialty = {
  id: string;
  key: string;
  name: string;
  description: string | null;
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
  deletedAt: Date | null;
  createdBy: string | null;
  updatedBy: string | null;
};

export type FakeRegistrationAuthority = {
  id: string;
  key: string;
  name: string;
  countryCode: string | null;
  description: string | null;
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
  deletedAt: Date | null;
  createdBy: string | null;
  updatedBy: string | null;
};

export type FakeCredential = {
  id: string;
  key: string;
  name: string;
  description: string | null;
  category: string | null;
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
  deletedAt: Date | null;
  createdBy: string | null;
  updatedBy: string | null;
};

export type FakeSkill = {
  id: string;
  key: string;
  name: string;
  description: string | null;
  category: string | null;
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
  deletedAt: Date | null;
  createdBy: string | null;
  updatedBy: string | null;
};

export type FakeHealthcareProfessional = {
  id: string;
  userId: string;
  organizationId: string;
  professionId: string;
  specialtyId: string | null;
  employmentType: string;
  experienceYears: number;
  bio: string | null;
  profilePhoto: string | null;
  verificationStatus: string;
  status: string;
  createdAt: Date;
  updatedAt: Date;
  deletedAt: Date | null;
  createdBy: string | null;
  updatedBy: string | null;
};

export type FakeProfessionalRegistration = {
  id: string;
  professionalId: string;
  authorityId: string;
  registrationNumber: string;
  issueDate: Date;
  expiryDate: Date | null;
  verificationStatus: string;
  verifiedAt: Date | null;
  verifiedBy: string | null;
  createdAt: Date;
  updatedAt: Date;
  deletedAt: Date | null;
  createdBy: string | null;
  updatedBy: string | null;
};

export type FakeProfessionalCredential = {
  id: string;
  professionalId: string;
  credentialId: string;
  issuedAt: Date | null;
  expiresAt: Date | null;
  verificationStatus: string;
  createdAt: Date;
  updatedAt: Date;
  deletedAt: Date | null;
  createdBy: string | null;
  updatedBy: string | null;
};

export type FakeProfessionalSkill = {
  id: string;
  professionalId: string;
  skillId: string;
  createdAt: Date;
  deletedAt: Date | null;
  createdBy: string | null;
};

export type FakeDocument = {
  id: string;
  professionalId: string;
  organizationId: string;
  documentType: string;
  name: string;
  storageKey: string;
  mimeType: string;
  sizeBytes: number;
  verificationStatus: string;
  createdAt: Date;
  updatedAt: Date;
  deletedAt: Date | null;
  createdBy: string | null;
  updatedBy: string | null;
};

export type FakeAvailability = {
  id: string;
  professionalId: string;
  status: string;
  preferredShift: string | null;
  preferredDays: number[];
  maximumWeeklyHours: number | null;
  minimumNoticeHours: number | null;
  notes: string | null;
  updatedAt: Date;
  updatedBy: string | null;
};

export function hashInvitationToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

let sequence = 0;
/** UUID-shaped ids — routes validate params with ParseUUIDPipe. */
export function nextId(): string {
  sequence += 1;
  return `f0000000-0000-4000-8000-${sequence.toString().padStart(12, "0")}`;
}

export function buildInMemoryPrisma() {
  const roles: FakeRole[] = Object.values(ROLE_KEYS).map((key: RoleKey) => ({
    id: `role-${key.toLowerCase()}`,
    key,
    name: key,
    description: null,
    scope: ROLE_SCOPE_MAP[key],
    isSystem: true,
    deletedAt: null,
    rolePermissions: ROLE_PERMISSION_MATRIX[key].map((permissionKey) => ({
      deletedAt: null,
      permission: { key: permissionKey, deletedAt: null },
    })),
  }));
  const organizations: FakeOrganization[] = [];
  const organizationSettings: FakeOrganizationSettings[] = [];
  const users: FakeUser[] = [];
  const memberships: FakeMembership[] = [];
  const membershipRoles: FakeMembershipRole[] = [];
  const auditEvents: FakeAuditEvent[] = [];

  // Workforce state
  const professions: FakeProfession[] = [];
  const professionConfigurations: FakeProfessionConfiguration[] = [];
  const professionDefaultCredentials: FakeProfessionDefaultCredential[] = [];
  const professionDefaultSkills: FakeProfessionDefaultSkill[] = [];
  const specialties: FakeSpecialty[] = [];
  const registrationAuthorities: FakeRegistrationAuthority[] = [];
  const credentials: FakeCredential[] = [];
  const skills: FakeSkill[] = [];
  const healthcareProfessionals: FakeHealthcareProfessional[] = [];
  const professionalRegistrations: FakeProfessionalRegistration[] = [];
  const professionalCredentials: FakeProfessionalCredential[] = [];
  const professionalSkills: FakeProfessionalSkill[] = [];
  const documents: FakeDocument[] = [];
  const availabilities: FakeAvailability[] = [];

  const createSettingsRow = (
    organizationId: string,
    createdBy: string | null = null,
  ): FakeOrganizationSettings => {
    const settings: FakeOrganizationSettings = {
      id: nextId(),
      organizationId,
      timezone: "UTC",
      currency: "USD",
      weekStart: 1,
      shiftApprovalRequired: false,
      notificationDefaults: {},
      createdAt: new Date(),
      updatedAt: new Date(),
      createdBy,
      updatedBy: createdBy,
    };
    organizationSettings.push(settings);
    return settings;
  };

  const attach = {
    role: (role: FakeRole) => role,
    organization: (organization: FakeOrganization) => organization,
    user: (user: FakeUser) => user,
    membership: (membership: FakeMembership) => ({
      ...membership,
      user: users.find((user) => user.id === membership.userId),
      organization: organizations.find(
        (organization) => organization.id === membership.organizationId,
      ),
      roles: membershipRoles
        .filter((entry) => entry.membershipId === membership.id)
        .map((entry) => ({
          ...entry,
          role: roles.find((role) => role.id === entry.roleId),
        })),
    }),
  };

  // ── Workforce attachment helpers ────────────────────────────────────────────

  const attachProfession = (p: FakeProfession) => ({
    ...p,
    configuration:
      professionConfigurations.find((c) => c.professionId === p.id) ?? null,
    defaultCredentials: professionDefaultCredentials
      .filter((dc) => dc.professionId === p.id)
      .map((dc) => ({
        ...dc,
        credential: credentials.find((c) => c.id === dc.credentialId) ?? null,
      })),
    defaultSkills: professionDefaultSkills
      .filter((ds) => ds.professionId === p.id)
      .map((ds) => ({
        ...ds,
        skill: skills.find((s) => s.id === ds.skillId) ?? null,
      })),
  });

  const attachProfessional = (hp: FakeHealthcareProfessional) => {
    const u = users.find((user) => user.id === hp.userId);
    return {
      ...hp,
      profession: professions.find((p) => p.id === hp.professionId) ?? null,
      specialty: specialties.find((s) => s.id === hp.specialtyId) ?? null,
      user: u
        ? {
            email: u.email,
            firstName: u.firstName,
            lastName: u.lastName,
            avatarUrl: u.avatarUrl,
          }
        : { email: "", firstName: "", lastName: "", avatarUrl: null },
      registrations: professionalRegistrations
        .filter((r) => r.professionalId === hp.id && r.deletedAt === null)
        .map((r) => ({
          ...r,
          authority:
            registrationAuthorities.find((a) => a.id === r.authorityId) ?? null,
        })),
      credentials: professionalCredentials
        .filter((c) => c.professionalId === hp.id && c.deletedAt === null)
        .map((c) => ({
          ...c,
          credential:
            credentials.find((cred) => cred.id === c.credentialId) ?? null,
        })),
      skills: professionalSkills
        .filter((s) => s.professionalId === hp.id && s.deletedAt === null)
        .map((s) => ({
          ...s,
          skill: skills.find((sk) => sk.id === s.skillId) ?? null,
        })),
      documents: documents.filter(
        (d) => d.professionalId === hp.id && d.deletedAt === null,
      ),
      availability:
        availabilities.find((a) => a.professionalId === hp.id) ?? null,
      _count: {
        credentials: professionalCredentials.filter(
          (c) => c.professionalId === hp.id && c.deletedAt === null,
        ).length,
        skills: professionalSkills.filter(
          (s) => s.professionalId === hp.id && s.deletedAt === null,
        ).length,
        registrations: professionalRegistrations.filter(
          (r) => r.professionalId === hp.id && r.deletedAt === null,
        ).length,
      },
    };
  };

  const professionalMatches = (
    hp: FakeHealthcareProfessional,
    where: Record<string, unknown>,
  ): boolean => {
    if (where["deletedAt"] === null && hp.deletedAt !== null) return false;
    if (where["id"] !== undefined && hp.id !== where["id"]) return false;
    if (where["userId"] !== undefined && hp.userId !== where["userId"])
      return false;
    if (
      where["organizationId"] !== undefined &&
      hp.organizationId !== where["organizationId"]
    ) {
      return false;
    }
    if (
      where["professionId"] !== undefined &&
      hp.professionId !== where["professionId"]
    ) {
      return false;
    }
    if (
      where["specialtyId"] !== undefined &&
      hp.specialtyId !== where["specialtyId"]
    )
      return false;
    if (
      where["employmentType"] !== undefined &&
      hp.employmentType !== where["employmentType"]
    ) {
      return false;
    }
    if (
      where["verificationStatus"] !== undefined &&
      hp.verificationStatus !== where["verificationStatus"]
    ) {
      return false;
    }
    if (where["status"] !== undefined && hp.status !== where["status"])
      return false;
    return true;
  };

  // ── Workforce CRUD implementations ──────────────────────────────────────────

  const professionCreate = jest.fn(
    async ({ data }: { data: Record<string, unknown> }) => {
      const profession: FakeProfession = {
        id: nextId(),
        key: data["key"] as string,
        name: data["name"] as string,
        description: (data["description"] as string | null) ?? null,
        isActive: true,
        createdAt: new Date(),
        updatedAt: new Date(),
        deletedAt: null,
        createdBy: (data["createdBy"] as string | null) ?? null,
        updatedBy: (data["updatedBy"] as string | null) ?? null,
      };
      professions.push(profession);
      return profession;
    },
  );

  const professionConfigurationUpsert = jest.fn(
    async ({
      where,
      update,
      create,
    }: {
      where: Record<string, unknown>;
      update: Record<string, unknown>;
      create: Record<string, unknown>;
    }) => {
      const existing = professionConfigurations.find(
        (c) => c.professionId === where["professionId"],
      );
      if (existing) {
        Object.assign(existing, update, { updatedAt: new Date() });
        return existing;
      }
      const config: FakeProfessionConfiguration = {
        professionId: create["professionId"] as string,
        requiresRegistration: create["requiresRegistration"] as boolean,
        requiresVerification: create["requiresVerification"] as boolean,
        defaultShiftDuration: create["defaultShiftDuration"] as number,
        createdAt: new Date(),
        updatedAt: new Date(),
        createdBy: (create["createdBy"] as string | null) ?? null,
        updatedBy: (create["updatedBy"] as string | null) ?? null,
      };
      professionConfigurations.push(config);
      return config;
    },
  );

  const professionDefaultCredentialDeleteMany = jest.fn(
    async ({ where }: { where: { professionId: string } }) => {
      let count = 0;
      for (let i = professionDefaultCredentials.length - 1; i >= 0; i -= 1) {
        if (
          professionDefaultCredentials[i]?.professionId === where.professionId
        ) {
          professionDefaultCredentials.splice(i, 1);
          count += 1;
        }
      }
      return { count };
    },
  );

  const professionDefaultCredentialCreateMany = jest.fn(
    async ({
      data,
    }: {
      data: { professionId: string; credentialId: string }[];
    }) => {
      for (const row of data) {
        professionDefaultCredentials.push({
          professionId: row.professionId,
          credentialId: row.credentialId,
        });
      }
      return { count: data.length };
    },
  );

  const professionDefaultSkillDeleteMany = jest.fn(
    async ({ where }: { where: { professionId: string } }) => {
      let count = 0;
      for (let i = professionDefaultSkills.length - 1; i >= 0; i -= 1) {
        if (professionDefaultSkills[i]?.professionId === where.professionId) {
          professionDefaultSkills.splice(i, 1);
          count += 1;
        }
      }
      return { count };
    },
  );

  const professionDefaultSkillCreateMany = jest.fn(
    async ({ data }: { data: { professionId: string; skillId: string }[] }) => {
      for (const row of data) {
        professionDefaultSkills.push({
          professionId: row.professionId,
          skillId: row.skillId,
        });
      }
      return { count: data.length };
    },
  );

  const healthcareProfessionalCreate = jest.fn(
    async ({ data }: { data: Record<string, unknown> }) => {
      const hp: FakeHealthcareProfessional = {
        id: nextId(),
        userId: data["userId"] as string,
        organizationId: data["organizationId"] as string,
        professionId: data["professionId"] as string,
        specialtyId: (data["specialtyId"] as string | null) ?? null,
        employmentType: data["employmentType"] as string,
        experienceYears: (data["experienceYears"] as number) ?? 0,
        bio: (data["bio"] as string | null) ?? null,
        profilePhoto: (data["profilePhoto"] as string | null) ?? null,
        verificationStatus: "DRAFT",
        status: "ACTIVE",
        createdAt: new Date(),
        updatedAt: new Date(),
        deletedAt: null,
        createdBy: (data["createdBy"] as string | null) ?? null,
        updatedBy: (data["updatedBy"] as string | null) ?? null,
      };
      healthcareProfessionals.push(hp);
      return hp;
    },
  );

  const healthcareProfessionalUpdate = jest.fn(
    async ({
      where,
      data,
    }: {
      where: { id: string };
      data: Record<string, unknown>;
    }) => {
      const hp = healthcareProfessionals.find((entry) => entry.id === where.id);
      if (!hp) throw new Error("healthcare professional not found");
      Object.assign(hp, data, { updatedAt: new Date() });
      return hp;
    },
  );

  const healthcareProfessionalFindFirst = jest.fn(
    async ({ where }: { where: Record<string, unknown> }) => {
      const hp = healthcareProfessionals.find((entry) =>
        professionalMatches(entry, where),
      );
      return hp ? attachProfessional(hp) : null;
    },
  );

  const healthcareProfessionalFindMany = jest.fn(
    async ({
      where,
      skip = 0,
      take = 20,
    }: {
      where: Record<string, unknown>;
      skip?: number;
      take?: number;
      orderBy?: unknown;
      include?: unknown;
    }) => {
      const rows = healthcareProfessionals
        .filter((hp) => professionalMatches(hp, where))
        .slice(skip, skip + take);
      return rows.map(attachProfessional);
    },
  );

  const healthcareProfessionalCount = jest.fn(
    async ({ where }: { where: Record<string, unknown> }) =>
      healthcareProfessionals.filter((hp) => professionalMatches(hp, where))
        .length,
  );

  const professionalRegistrationCreate = jest.fn(
    async ({ data }: { data: Record<string, unknown> }) => {
      const reg: FakeProfessionalRegistration = {
        id: nextId(),
        professionalId: data["professionalId"] as string,
        authorityId: data["authorityId"] as string,
        registrationNumber: data["registrationNumber"] as string,
        issueDate: data["issueDate"] as Date,
        expiryDate: (data["expiryDate"] as Date | null) ?? null,
        verificationStatus: "DRAFT",
        verifiedAt: null,
        verifiedBy: null,
        createdAt: new Date(),
        updatedAt: new Date(),
        deletedAt: null,
        createdBy: (data["createdBy"] as string | null) ?? null,
        updatedBy: (data["updatedBy"] as string | null) ?? null,
      };
      // Unique constraint on authorityId + registrationNumber
      const dup = professionalRegistrations.find(
        (r) =>
          r.authorityId === reg.authorityId &&
          r.registrationNumber === reg.registrationNumber &&
          r.deletedAt === null,
      );
      if (dup) {
        const error = new Error("Unique constraint failed") as Error & {
          code: string;
        };
        error.code = "P2002";
        throw error;
      }
      professionalRegistrations.push(reg);
      return {
        ...reg,
        authority:
          registrationAuthorities.find((a) => a.id === reg.authorityId) ?? null,
      };
    },
  );

  const professionalRegistrationFindFirst = jest.fn(
    async ({ where }: { where: Record<string, unknown> }) => {
      const reg = professionalRegistrations.find((r) => {
        if (where["deletedAt"] === null && r.deletedAt !== null) return false;
        if (where["id"] !== undefined && r.id !== where["id"]) return false;
        if (
          where["professionalId"] !== undefined &&
          r.professionalId !== where["professionalId"]
        ) {
          return false;
        }
        if (
          where["authorityId"] !== undefined &&
          r.authorityId !== where["authorityId"]
        ) {
          return false;
        }
        if (
          where["registrationNumber"] !== undefined &&
          r.registrationNumber !== where["registrationNumber"]
        ) {
          return false;
        }
        // excludeId: { id: { not: excludeId } }
        const idConstraint = where["id"] as
          { not?: string } | string | undefined;
        if (
          typeof idConstraint === "object" &&
          idConstraint !== null &&
          "not" in idConstraint
        ) {
          if (r.id === idConstraint.not) return false;
        }
        return true;
      });
      if (!reg) return null;
      return {
        ...reg,
        authority:
          registrationAuthorities.find((a) => a.id === reg.authorityId) ?? null,
      };
    },
  );

  const professionalRegistrationUpdate = jest.fn(
    async ({
      where,
      data,
    }: {
      where: { id: string };
      data: Record<string, unknown>;
    }) => {
      const reg = professionalRegistrations.find((r) => r.id === where.id);
      if (!reg) throw new Error("registration not found");
      Object.assign(reg, data, { updatedAt: new Date() });
      return {
        ...reg,
        authority:
          registrationAuthorities.find((a) => a.id === reg.authorityId) ?? null,
      };
    },
  );

  const availabilityUpsert = jest.fn(
    async ({
      where,
      update,
      create,
    }: {
      where: { professionalId: string };
      update: Record<string, unknown>;
      create: Record<string, unknown>;
    }) => {
      const existing = availabilities.find(
        (a) => a.professionalId === where.professionalId,
      );
      if (existing) {
        Object.assign(existing, update, { updatedAt: new Date() });
        return existing;
      }
      const avail: FakeAvailability = {
        id: nextId(),
        professionalId: create["professionalId"] as string,
        status: create["status"] as string,
        preferredShift: (create["preferredShift"] as string | null) ?? null,
        preferredDays: (create["preferredDays"] as number[]) ?? [],
        maximumWeeklyHours:
          (create["maximumWeeklyHours"] as number | null) ?? null,
        minimumNoticeHours:
          (create["minimumNoticeHours"] as number | null) ?? null,
        notes: (create["notes"] as string | null) ?? null,
        updatedAt: new Date(),
        updatedBy: (create["updatedBy"] as string | null) ?? null,
      };
      availabilities.push(avail);
      return avail;
    },
  );

  const availabilityFindUnique = jest.fn(
    async ({ where }: { where: { professionalId: string } }) =>
      availabilities.find((a) => a.professionalId === where.professionalId) ??
      null,
  );

  const matchesSearch = (value: string | null, search: string): boolean =>
    value !== null && value.toLowerCase().includes(search.toLowerCase());

  const userMatches = (
    user: FakeUser,
    where: Record<string, unknown>,
  ): boolean => {
    if (where["deletedAt"] === null && user.deletedAt !== null) return false;
    if (where["email"] !== undefined && user.email !== where["email"])
      return false;
    if (
      where["auth0UserId"] !== undefined &&
      user.auth0UserId !== where["auth0UserId"]
    ) {
      return false;
    }
    if (where["id"] !== undefined && user.id !== where["id"]) return false;
    if (where["status"] !== undefined && user.status !== where["status"])
      return false;
    const membershipConstraint = where["memberships"] as
      { some: { organizationId: string; deletedAt: Date | null } } | undefined;
    if (membershipConstraint) {
      const some = membershipConstraint.some;
      const has = memberships.some(
        (membership) =>
          membership.userId === user.id &&
          membership.organizationId === some.organizationId &&
          membership.deletedAt === some.deletedAt,
      );
      if (!has) return false;
    }
    const or = where["OR"] as { email?: { contains: string } }[] | undefined;
    if (or) {
      const search = (or[0]?.email?.contains ?? "").toLowerCase();
      const hit =
        matchesSearch(user.email, search) ||
        matchesSearch(user.firstName, search) ||
        matchesSearch(user.lastName, search);
      if (!hit) return false;
    }
    return true;
  };

  const membershipMatches = (
    membership: FakeMembership,
    where: Record<string, unknown>,
  ): boolean => {
    if (where["deletedAt"] === null && membership.deletedAt !== null)
      return false;
    if (where["id"] !== undefined && membership.id !== where["id"])
      return false;
    if (where["userId"] !== undefined && membership.userId !== where["userId"])
      return false;
    if (
      where["organizationId"] !== undefined &&
      membership.organizationId !== where["organizationId"]
    ) {
      return false;
    }
    if (
      where["invitationTokenHash"] !== undefined &&
      membership.invitationTokenHash !== where["invitationTokenHash"]
    ) {
      return false;
    }
    const status = where["status"] as string | { in: string[] } | undefined;
    if (status !== undefined) {
      if (typeof status === "string" && membership.status !== status)
        return false;
      if (typeof status === "object" && !status.in.includes(membership.status))
        return false;
    }
    const rolesConstraint = where["roles"] as
      { some: { role: { key: string } } } | undefined;
    if (rolesConstraint) {
      const expectedKey = rolesConstraint.some.role.key;
      const has = membershipRoles.some(
        (entry) =>
          entry.membershipId === membership.id &&
          roles.find((role) => role.id === entry.roleId)?.key === expectedKey,
      );
      if (!has) return false;
    }
    const or = where["OR"] as
      { user: { email?: { contains: string } } }[] | undefined;
    if (or) {
      const user = users.find((entry) => entry.id === membership.userId);
      const search = (or[0]?.user.email?.contains ?? "").toLowerCase();
      const hit =
        user !== undefined &&
        (matchesSearch(user.email, search) ||
          matchesSearch(user.firstName, search) ||
          matchesSearch(user.lastName, search));
      if (!hit) return false;
    }
    return true;
  };

  const userFindFirst = jest.fn(
    async ({ where }: { where: Record<string, unknown> }) => {
      const user = users.find((entry) => userMatches(entry, where));
      if (!user) return null;
      return {
        ...user,
        memberships: memberships
          .filter(
            (membership) =>
              membership.userId === user.id &&
              membership.deletedAt === null &&
              (where["memberships"] === undefined ||
                membership.organizationId ===
                  (where["memberships"] as { some: { organizationId: string } })
                    .some.organizationId),
          )
          .map(attach.membership),
      };
    },
  );

  const userCreate = jest.fn(
    async ({ data }: { data: Record<string, unknown> }) => {
      if (
        users.some(
          (user) => user.email === (data["email"] as string).toLowerCase(),
        )
      ) {
        const error = new Error("Unique constraint failed") as Error & {
          code: string;
        };
        error.code = "P2002";
        throw error;
      }
      const user: FakeUser = {
        id: nextId(),
        auth0UserId: (data["auth0UserId"] as string) ?? null,
        email: (data["email"] as string).toLowerCase(),
        firstName: (data["firstName"] as string) ?? "",
        lastName: (data["lastName"] as string) ?? "",
        phone: (data["phone"] as string | null) ?? null,
        avatarUrl: (data["avatarUrl"] as string | null) ?? null,
        status: (data["status"] as string) ?? "ACTIVE",
        lastLoginAt: null,
        createdAt: new Date(),
        updatedAt: new Date(),
        deletedAt: null,
      };
      users.push(user);
      return user;
    },
  );

  const membershipRoleCreate = jest.fn(
    async ({ data }: { data: Record<string, unknown> }) => {
      const entry: FakeMembershipRole = {
        id: nextId(),
        membershipId: data["membershipId"] as string,
        roleId: data["roleId"] as string,
        createdAt: new Date(),
      };
      membershipRoles.push(entry);
      return entry;
    },
  );

  const membershipRoleCreateMany = jest.fn(
    async ({ data }: { data: { membershipId: string; roleId: string }[] }) => {
      for (const row of data) {
        membershipRoles.push({
          id: nextId(),
          membershipId: row.membershipId,
          roleId: row.roleId,
          createdAt: new Date(),
        });
      }
      return { count: data.length };
    },
  );

  const membershipRoleDeleteMany = jest.fn(
    async ({ where }: { where: { membershipId: string } }) => {
      let count = 0;
      for (let index = membershipRoles.length - 1; index >= 0; index -= 1) {
        if (membershipRoles[index]?.membershipId === where.membershipId) {
          membershipRoles.splice(index, 1);
          count += 1;
        }
      }
      return { count };
    },
  );

  const membershipCreate = jest.fn(
    async ({ data }: { data: Record<string, unknown> }) => {
      const membership: FakeMembership = {
        id: nextId(),
        userId: data["userId"] as string,
        organizationId: data["organizationId"] as string,
        status: (data["status"] as string) ?? "INVITED",
        joinedAt: (data["joinedAt"] as Date | null) ?? null,
        invitedBy: (data["invitedBy"] as string | null) ?? null,
        invitationAcceptedAt: null,
        invitationTokenHash:
          (data["invitationTokenHash"] as string | null) ?? null,
        invitationExpiresAt:
          (data["invitationExpiresAt"] as Date | null) ?? null,
        createdAt: new Date(),
        updatedAt: new Date(),
        deletedAt: null,
      };
      memberships.push(membership);
      // Nested role create: `roles: { create: [{ roleId }, …] }`.
      const nestedRoles = (
        data["roles"] as { create?: { roleId: string }[] } | undefined
      )?.create;
      for (const nested of nestedRoles ?? []) {
        membershipRoles.push({
          id: nextId(),
          membershipId: membership.id,
          roleId: nested.roleId,
          createdAt: new Date(),
        });
      }
      return membership;
    },
  );

  const organizationCreate = jest.fn(
    async ({ data }: { data: Record<string, unknown> }) => {
      if (
        organizations.some((organization) => organization.slug === data["slug"])
      ) {
        const error = new Error("Unique constraint failed") as Error & {
          code: string;
        };
        error.code = "P2002";
        throw error;
      }
      const organization: FakeOrganization = {
        id: nextId(),
        name: data["name"] as string,
        slug: data["slug"] as string,
        registrationNumber:
          (data["registrationNumber"] as string | null) ?? null,
        email: (data["email"] as string | null) ?? null,
        phone: (data["phone"] as string | null) ?? null,
        address: (data["address"] as string | null) ?? null,
        status: "ACTIVE",
        createdAt: new Date(),
        updatedAt: new Date(),
        deletedAt: null,
      };
      organizations.push(organization);
      return organization;
    },
  );

  const organizationSettingsCreate = jest.fn(
    async ({ data }: { data: Record<string, unknown> }) =>
      createSettingsRow(
        data["organizationId"] as string,
        (data["createdBy"] as string | null) ?? null,
      ),
  );

  const userUpdateMany = jest.fn(
    async ({
      where,
      data,
    }: {
      where: Record<string, unknown>;
      data: Record<string, unknown>;
    }) => {
      let count = 0;
      for (const user of users) {
        if (userMatches(user, where)) {
          Object.assign(user, data);
          count += 1;
        }
      }
      return { count };
    },
  );

  const membershipUpdate = jest.fn(
    async ({
      where,
      data,
    }: {
      where: { id: string };
      data: Record<string, unknown>;
    }) => {
      const membership = memberships.find((entry) => entry.id === where.id);
      if (!membership) throw new Error("not found");
      Object.assign(membership, data, { updatedAt: new Date() });
      return membership;
    },
  );

  const auditEventCreate = jest.fn(
    async ({ data }: { data: Record<string, unknown> }) => {
      const event: FakeAuditEvent = {
        id: nextId(),
        occurredAt: (data["occurredAt"] as Date) ?? new Date(),
        actorId: (data["actorId"] as string | null) ?? null,
        organizationId: (data["organizationId"] as string | null) ?? null,
        action: data["action"] as string,
        targetType: data["targetType"] as string,
        targetId: data["targetId"] as string,
        metadata: (data["metadata"] as Record<string, unknown>) ?? {},
        createdAt: new Date(),
      };
      auditEvents.push(event);
      return event;
    },
  );

  const tx = {
    user: {
      create: userCreate,
      updateMany: userUpdateMany,
      findFirst: userFindFirst,
    },
    membership: { create: membershipCreate, update: membershipUpdate },
    membershipRole: {
      create: membershipRoleCreate,
      createMany: membershipRoleCreateMany,
      deleteMany: membershipRoleDeleteMany,
    },
    organization: { create: organizationCreate },
    organizationSettings: { create: organizationSettingsCreate },
    auditEvent: { create: auditEventCreate },
    // Workforce
    profession: {
      create: professionCreate,
      update: jest.fn(
        async ({
          where,
          data,
        }: {
          where: { id: string };
          data: Record<string, unknown>;
        }) => {
          const p = professions.find((entry) => entry.id === where.id);
          if (!p) throw new Error("not found");
          Object.assign(p, data, { updatedAt: new Date() });
          return p;
        },
      ),
    },
    professionConfiguration: { upsert: professionConfigurationUpsert },
    professionDefaultCredential: {
      deleteMany: professionDefaultCredentialDeleteMany,
      createMany: professionDefaultCredentialCreateMany,
    },
    professionDefaultSkill: {
      deleteMany: professionDefaultSkillDeleteMany,
      createMany: professionDefaultSkillCreateMany,
    },
    specialty: {
      create: jest.fn(async ({ data }: { data: Record<string, unknown> }) => {
        const s: FakeSpecialty = {
          id: nextId(),
          key: data["key"] as string,
          name: data["name"] as string,
          description: (data["description"] as string | null) ?? null,
          isActive: true,
          createdAt: new Date(),
          updatedAt: new Date(),
          deletedAt: null,
          createdBy: (data["createdBy"] as string | null) ?? null,
          updatedBy: null,
        };
        specialties.push(s);
        return s;
      }),
    },
    registrationAuthority: {
      create: jest.fn(async ({ data }: { data: Record<string, unknown> }) => {
        const a: FakeRegistrationAuthority = {
          id: nextId(),
          key: data["key"] as string,
          name: data["name"] as string,
          countryCode: (data["countryCode"] as string | null) ?? null,
          description: (data["description"] as string | null) ?? null,
          isActive: true,
          createdAt: new Date(),
          updatedAt: new Date(),
          deletedAt: null,
          createdBy: (data["createdBy"] as string | null) ?? null,
          updatedBy: null,
        };
        registrationAuthorities.push(a);
        return a;
      }),
    },
    credential: {
      create: jest.fn(async ({ data }: { data: Record<string, unknown> }) => {
        const c: FakeCredential = {
          id: nextId(),
          key: data["key"] as string,
          name: data["name"] as string,
          description: (data["description"] as string | null) ?? null,
          category: (data["category"] as string | null) ?? null,
          isActive: true,
          createdAt: new Date(),
          updatedAt: new Date(),
          deletedAt: null,
          createdBy: (data["createdBy"] as string | null) ?? null,
          updatedBy: null,
        };
        credentials.push(c);
        return c;
      }),
    },
    skill: {
      create: jest.fn(async ({ data }: { data: Record<string, unknown> }) => {
        const s: FakeSkill = {
          id: nextId(),
          key: data["key"] as string,
          name: data["name"] as string,
          description: (data["description"] as string | null) ?? null,
          category: (data["category"] as string | null) ?? null,
          isActive: true,
          createdAt: new Date(),
          updatedAt: new Date(),
          deletedAt: null,
          createdBy: (data["createdBy"] as string | null) ?? null,
          updatedBy: null,
        };
        skills.push(s);
        return s;
      }),
    },
    healthcareProfessional: {
      create: healthcareProfessionalCreate,
      update: healthcareProfessionalUpdate,
    },
    professionalRegistration: {
      create: professionalRegistrationCreate,
      update: professionalRegistrationUpdate,
    },
    professionalCredential: {
      create: jest.fn(async ({ data }: { data: Record<string, unknown> }) => {
        const pc: FakeProfessionalCredential = {
          id: nextId(),
          professionalId: data["professionalId"] as string,
          credentialId: data["credentialId"] as string,
          issuedAt: (data["issuedAt"] as Date | null) ?? null,
          expiresAt: (data["expiresAt"] as Date | null) ?? null,
          verificationStatus: "DRAFT",
          createdAt: new Date(),
          updatedAt: new Date(),
          deletedAt: null,
          createdBy: (data["createdBy"] as string | null) ?? null,
          updatedBy: null,
        };
        professionalCredentials.push(pc);
        return {
          ...pc,
          credential: credentials.find((c) => c.id === pc.credentialId) ?? null,
        };
      }),
      update: jest.fn(
        async ({
          where,
          data,
        }: {
          where: { id: string };
          data: Record<string, unknown>;
        }) => {
          const pc = professionalCredentials.find((c) => c.id === where.id);
          if (!pc) throw new Error("not found");
          Object.assign(pc, data, { updatedAt: new Date() });
          return {
            ...pc,
            credential:
              credentials.find((c) => c.id === pc.credentialId) ?? null,
          };
        },
      ),
    },
    professionalSkill: {
      create: jest.fn(async ({ data }: { data: Record<string, unknown> }) => {
        const ps: FakeProfessionalSkill = {
          id: nextId(),
          professionalId: data["professionalId"] as string,
          skillId: data["skillId"] as string,
          createdAt: new Date(),
          deletedAt: null,
          createdBy: (data["createdBy"] as string | null) ?? null,
        };
        professionalSkills.push(ps);
        return {
          ...ps,
          skill: skills.find((s) => s.id === ps.skillId) ?? null,
        };
      }),
      update: jest.fn(
        async ({
          where,
          data,
        }: {
          where: { id: string };
          data: Record<string, unknown>;
        }) => {
          const ps = professionalSkills.find((s) => s.id === where.id);
          if (!ps) throw new Error("not found");
          Object.assign(ps, data);
          return {
            ...ps,
            skill: skills.find((s) => s.id === ps.skillId) ?? null,
          };
        },
      ),
    },
    document: {
      create: jest.fn(async ({ data }: { data: Record<string, unknown> }) => {
        const d: FakeDocument = {
          id: nextId(),
          professionalId: data["professionalId"] as string,
          organizationId: data["organizationId"] as string,
          documentType: data["documentType"] as string,
          name: data["name"] as string,
          storageKey: data["storageKey"] as string,
          mimeType: data["mimeType"] as string,
          sizeBytes: data["sizeBytes"] as number,
          verificationStatus: "DRAFT",
          createdAt: new Date(),
          updatedAt: new Date(),
          deletedAt: null,
          createdBy: (data["createdBy"] as string | null) ?? null,
          updatedBy: null,
        };
        documents.push(d);
        return d;
      }),
      update: jest.fn(
        async ({
          where,
          data,
        }: {
          where: { id: string };
          data: Record<string, unknown>;
        }) => {
          const d = documents.find((doc) => doc.id === where.id);
          if (!d) throw new Error("not found");
          Object.assign(d, data, { updatedAt: new Date() });
          return d;
        },
      ),
    },
    availability: { upsert: availabilityUpsert },
  };

  const fake = {
    state: {
      roles,
      organizations,
      organizationSettings,
      users,
      memberships,
      membershipRoles,
      auditEvents,
      // Workforce
      professions,
      professionConfigurations,
      professionDefaultCredentials,
      professionDefaultSkills,
      specialties,
      registrationAuthorities,
      credentials,
      skills,
      healthcareProfessionals,
      professionalRegistrations,
      professionalCredentials,
      professionalSkills,
      documents,
      availabilities,
    },
    attach,
    createSettingsRow,
    user: {
      findFirst: userFindFirst,
      findMany: jest.fn(
        async ({
          where,
          skip = 0,
          take = 20,
        }: {
          where: Record<string, unknown>;
          skip?: number;
          take?: number;
          orderBy?: unknown;
        }) =>
          users
            .filter((user) => userMatches(user, where))
            .slice(skip, skip + take)
            .map((user) => ({
              ...user,
              memberships: memberships
                .filter(
                  (membership) =>
                    membership.userId === user.id &&
                    membership.deletedAt === null &&
                    membership.organizationId ===
                      (
                        where["memberships"] as {
                          some: { organizationId: string };
                        }
                      ).some.organizationId,
                )
                .map(attach.membership),
            })),
      ),
      count: jest.fn(
        async ({ where }: { where: Record<string, unknown> }) =>
          users.filter((user) => userMatches(user, where)).length,
      ),
      create: userCreate,
      update: jest.fn(
        async ({
          where,
          data,
        }: {
          where: { id: string };
          data: Record<string, unknown>;
        }) => {
          const user = users.find((entry) => entry.id === where.id);
          if (!user) throw new Error("not found");
          Object.assign(user, data, { updatedAt: new Date() });
          return {
            ...user,
            memberships: memberships
              .filter(
                (membership) =>
                  membership.userId === user.id &&
                  membership.deletedAt === null,
              )
              .map(attach.membership),
          };
        },
      ),
      updateMany: userUpdateMany,
    },
    membership: {
      findFirst: jest.fn(
        async ({ where }: { where: Record<string, unknown> }) => {
          const membership = memberships.find((entry) =>
            membershipMatches(entry, where),
          );
          return membership ? attach.membership(membership) : null;
        },
      ),
      findMany: jest.fn(
        async ({
          where,
          skip,
          take,
          orderBy,
        }: {
          where: Record<string, unknown>;
          skip?: number;
          take?: number;
          orderBy?: unknown;
        }) => {
          let rows = memberships.filter((membership) =>
            membershipMatches(membership, where),
          );
          const orderings = Array.isArray(orderBy) ? orderBy : [orderBy];
          if (
            orderings.some(
              (ordering) =>
                typeof ordering === "object" &&
                ordering !== null &&
                "joinedAt" in (ordering as Record<string, unknown>),
            )
          ) {
            rows = [...rows].sort(
              (a, b) =>
                (a.joinedAt?.getTime() ?? 0) - (b.joinedAt?.getTime() ?? 0),
            );
          }
          if (skip !== undefined || take !== undefined) {
            rows = rows.slice(skip ?? 0, (skip ?? 0) + (take ?? 20));
          }
          return rows.map(attach.membership);
        },
      ),
      count: jest.fn(
        async ({ where }: { where: Record<string, unknown> }) =>
          memberships.filter((membership) =>
            membershipMatches(membership, where),
          ).length,
      ),
      create: membershipCreate,
      update: membershipUpdate,
    },
    membershipRole: {
      create: membershipRoleCreate,
      createMany: membershipRoleCreateMany,
      deleteMany: membershipRoleDeleteMany,
    },
    organization: {
      findFirst: jest.fn(
        async ({ where }: { where: Record<string, unknown> }) => {
          return (
            organizations.find((organization) => {
              if (
                where["deletedAt"] === null &&
                organization.deletedAt !== null
              )
                return false;
              if (where["id"] !== undefined && organization.id !== where["id"])
                return false;
              if (
                where["slug"] !== undefined &&
                organization.slug !== where["slug"]
              )
                return false;
              if (
                where["status"] !== undefined &&
                organization.status !== where["status"]
              ) {
                return false;
              }
              return true;
            }) ?? null
          );
        },
      ),
      findMany: jest.fn(
        async ({
          where,
          skip = 0,
          take = 20,
        }: {
          where: Record<string, unknown>;
          skip?: number;
          take?: number;
        }) => {
          const or = where["OR"] as
            { name?: { contains: string } }[] | undefined;
          return organizations
            .filter((organization) => {
              if (
                where["deletedAt"] === null &&
                organization.deletedAt !== null
              )
                return false;
              if (or) {
                const search = (or[0]?.name?.contains ?? "").toLowerCase();
                return (
                  matchesSearch(organization.name, search) ||
                  matchesSearch(organization.slug, search) ||
                  matchesSearch(organization.registrationNumber, search)
                );
              }
              return true;
            })
            .slice(skip, skip + take);
        },
      ),
      count: jest.fn(
        async ({ where }: { where: Record<string, unknown> }) =>
          organizations.filter(
            (organization) =>
              !(where["deletedAt"] === null && organization.deletedAt !== null),
          ).length,
      ),
      create: organizationCreate,
      update: jest.fn(
        async ({
          where,
          data,
        }: {
          where: { id: string };
          data: Record<string, unknown>;
        }) => {
          const organization = organizations.find(
            (entry) => entry.id === where.id,
          );
          if (!organization) throw new Error("not found");
          Object.assign(organization, data, { updatedAt: new Date() });
          return organization;
        },
      ),
    },
    organizationSettings: {
      findFirst: jest.fn(
        async ({ where }: { where: { organizationId: string } }) => {
          return (
            organizationSettings.find(
              (settings) => settings.organizationId === where.organizationId,
            ) ?? null
          );
        },
      ),
      create: organizationSettingsCreate,
      update: jest.fn(
        async ({
          where,
          data,
        }: {
          where: { organizationId: string };
          data: Record<string, unknown>;
        }) => {
          const settings = organizationSettings.find(
            (entry) => entry.organizationId === where.organizationId,
          );
          if (!settings) throw new Error("not found");
          Object.assign(settings, data, { updatedAt: new Date() });
          return settings;
        },
      ),
    },
    auditEvent: {
      create: auditEventCreate,
    },
    // Workforce models
    profession: {
      findFirst: jest.fn(
        async ({ where }: { where: Record<string, unknown> }) => {
          const p = professions.find((entry) => {
            if (where["deletedAt"] === null && entry.deletedAt !== null)
              return false;
            if (where["id"] !== undefined && entry.id !== where["id"])
              return false;
            if (where["key"] !== undefined && entry.key !== where["key"])
              return false;
            return true;
          });
          return p ? attachProfession(p) : null;
        },
      ),
      findMany: jest.fn(async ({ where }: { where: Record<string, unknown> }) =>
        professions
          .filter((p) => {
            if (where["deletedAt"] === null && p.deletedAt !== null)
              return false;
            return true;
          })
          .map(attachProfession),
      ),
      create: professionCreate,
      update: jest.fn(
        async ({
          where,
          data,
        }: {
          where: { id: string };
          data: Record<string, unknown>;
        }) => {
          const p = professions.find((entry) => entry.id === where.id);
          if (!p) throw new Error("not found");
          Object.assign(p, data, { updatedAt: new Date() });
          return p;
        },
      ),
    },
    professionConfiguration: {
      upsert: professionConfigurationUpsert,
    },
    professionDefaultCredential: {
      deleteMany: professionDefaultCredentialDeleteMany,
      createMany: professionDefaultCredentialCreateMany,
    },
    professionDefaultSkill: {
      deleteMany: professionDefaultSkillDeleteMany,
      createMany: professionDefaultSkillCreateMany,
    },
    specialty: {
      findFirst: jest.fn(
        async ({ where }: { where: Record<string, unknown> }) => {
          return (
            specialties.find((s) => {
              if (where["deletedAt"] === null && s.deletedAt !== null)
                return false;
              if (where["id"] !== undefined && s.id !== where["id"])
                return false;
              if (where["key"] !== undefined && s.key !== where["key"])
                return false;
              return true;
            }) ?? null
          );
        },
      ),
      findMany: jest.fn(async ({ where }: { where: Record<string, unknown> }) =>
        specialties.filter(
          (s) => !(where["deletedAt"] === null && s.deletedAt !== null),
        ),
      ),
      create: jest.fn(async ({ data }: { data: Record<string, unknown> }) => {
        const s: FakeSpecialty = {
          id: nextId(),
          key: data["key"] as string,
          name: data["name"] as string,
          description: (data["description"] as string | null) ?? null,
          isActive: true,
          createdAt: new Date(),
          updatedAt: new Date(),
          deletedAt: null,
          createdBy: (data["createdBy"] as string | null) ?? null,
          updatedBy: null,
        };
        specialties.push(s);
        return s;
      }),
      update: jest.fn(
        async ({
          where,
          data,
        }: {
          where: { id: string };
          data: Record<string, unknown>;
        }) => {
          const s = specialties.find((entry) => entry.id === where.id);
          if (!s) throw new Error("not found");
          Object.assign(s, data, { updatedAt: new Date() });
          return s;
        },
      ),
    },
    registrationAuthority: {
      findFirst: jest.fn(
        async ({ where }: { where: Record<string, unknown> }) => {
          return (
            registrationAuthorities.find((a) => {
              if (where["deletedAt"] === null && a.deletedAt !== null)
                return false;
              if (where["id"] !== undefined && a.id !== where["id"])
                return false;
              if (where["key"] !== undefined && a.key !== where["key"])
                return false;
              return true;
            }) ?? null
          );
        },
      ),
      findMany: jest.fn(async ({ where }: { where: Record<string, unknown> }) =>
        registrationAuthorities.filter(
          (a) => !(where["deletedAt"] === null && a.deletedAt !== null),
        ),
      ),
      create: jest.fn(async ({ data }: { data: Record<string, unknown> }) => {
        const a: FakeRegistrationAuthority = {
          id: nextId(),
          key: data["key"] as string,
          name: data["name"] as string,
          countryCode: (data["countryCode"] as string | null) ?? null,
          description: (data["description"] as string | null) ?? null,
          isActive: true,
          createdAt: new Date(),
          updatedAt: new Date(),
          deletedAt: null,
          createdBy: (data["createdBy"] as string | null) ?? null,
          updatedBy: null,
        };
        registrationAuthorities.push(a);
        return a;
      }),
      update: jest.fn(
        async ({
          where,
          data,
        }: {
          where: { id: string };
          data: Record<string, unknown>;
        }) => {
          const a = registrationAuthorities.find(
            (entry) => entry.id === where.id,
          );
          if (!a) throw new Error("not found");
          Object.assign(a, data, { updatedAt: new Date() });
          return a;
        },
      ),
    },
    credential: {
      findFirst: jest.fn(
        async ({ where }: { where: Record<string, unknown> }) => {
          return (
            credentials.find((c) => {
              if (where["deletedAt"] === null && c.deletedAt !== null)
                return false;
              if (where["id"] !== undefined && c.id !== where["id"])
                return false;
              if (where["key"] !== undefined && c.key !== where["key"])
                return false;
              return true;
            }) ?? null
          );
        },
      ),
      findMany: jest.fn(async ({ where }: { where: Record<string, unknown> }) =>
        credentials.filter((c) => {
          if (where["deletedAt"] === null && c.deletedAt !== null) return false;
          const ids = (where["id"] as { in?: string[] } | undefined)?.in;
          if (ids !== undefined && !ids.includes(c.id)) return false;
          return true;
        }),
      ),
      create: jest.fn(async ({ data }: { data: Record<string, unknown> }) => {
        const c: FakeCredential = {
          id: nextId(),
          key: data["key"] as string,
          name: data["name"] as string,
          description: (data["description"] as string | null) ?? null,
          category: (data["category"] as string | null) ?? null,
          isActive: true,
          createdAt: new Date(),
          updatedAt: new Date(),
          deletedAt: null,
          createdBy: (data["createdBy"] as string | null) ?? null,
          updatedBy: null,
        };
        credentials.push(c);
        return c;
      }),
      update: jest.fn(
        async ({
          where,
          data,
        }: {
          where: { id: string };
          data: Record<string, unknown>;
        }) => {
          const c = credentials.find((entry) => entry.id === where.id);
          if (!c) throw new Error("not found");
          Object.assign(c, data, { updatedAt: new Date() });
          return c;
        },
      ),
    },
    skill: {
      findFirst: jest.fn(
        async ({ where }: { where: Record<string, unknown> }) => {
          return (
            skills.find((s) => {
              if (where["deletedAt"] === null && s.deletedAt !== null)
                return false;
              if (where["id"] !== undefined && s.id !== where["id"])
                return false;
              if (where["key"] !== undefined && s.key !== where["key"])
                return false;
              return true;
            }) ?? null
          );
        },
      ),
      findMany: jest.fn(async ({ where }: { where: Record<string, unknown> }) =>
        skills.filter(
          (s) => !(where["deletedAt"] === null && s.deletedAt !== null),
        ),
      ),
      create: jest.fn(async ({ data }: { data: Record<string, unknown> }) => {
        const s: FakeSkill = {
          id: nextId(),
          key: data["key"] as string,
          name: data["name"] as string,
          description: (data["description"] as string | null) ?? null,
          category: (data["category"] as string | null) ?? null,
          isActive: true,
          createdAt: new Date(),
          updatedAt: new Date(),
          deletedAt: null,
          createdBy: (data["createdBy"] as string | null) ?? null,
          updatedBy: null,
        };
        skills.push(s);
        return s;
      }),
      update: jest.fn(
        async ({
          where,
          data,
        }: {
          where: { id: string };
          data: Record<string, unknown>;
        }) => {
          const s = skills.find((entry) => entry.id === where.id);
          if (!s) throw new Error("not found");
          Object.assign(s, data, { updatedAt: new Date() });
          return s;
        },
      ),
    },
    healthcareProfessional: {
      findFirst: healthcareProfessionalFindFirst,
      findMany: healthcareProfessionalFindMany,
      count: healthcareProfessionalCount,
      create: healthcareProfessionalCreate,
      update: healthcareProfessionalUpdate,
    },
    professionalRegistration: {
      findFirst: professionalRegistrationFindFirst,
      findMany: jest.fn(async ({ where }: { where: Record<string, unknown> }) =>
        professionalRegistrations
          .filter((r) => {
            if (where["deletedAt"] === null && r.deletedAt !== null)
              return false;
            if (
              where["professionalId"] !== undefined &&
              r.professionalId !== where["professionalId"]
            ) {
              return false;
            }
            return true;
          })
          .map((r) => ({
            ...r,
            authority:
              registrationAuthorities.find((a) => a.id === r.authorityId) ??
              null,
          })),
      ),
      create: professionalRegistrationCreate,
      update: professionalRegistrationUpdate,
    },
    professionalCredential: {
      findFirst: jest.fn(
        async ({ where }: { where: Record<string, unknown> }) => {
          const pc = professionalCredentials.find((c) => {
            if (where["deletedAt"] === null && c.deletedAt !== null)
              return false;
            if (where["id"] !== undefined && c.id !== where["id"]) return false;
            if (
              where["professionalId"] !== undefined &&
              c.professionalId !== where["professionalId"]
            )
              return false;
            if (
              where["credentialId"] !== undefined &&
              c.credentialId !== where["credentialId"]
            )
              return false;
            return true;
          });
          return pc
            ? {
                ...pc,
                credential:
                  credentials.find((c) => c.id === pc.credentialId) ?? null,
              }
            : null;
        },
      ),
      findMany: jest.fn(async ({ where }: { where: Record<string, unknown> }) =>
        professionalCredentials
          .filter((c) => {
            if (where["deletedAt"] === null && c.deletedAt !== null)
              return false;
            if (
              where["professionalId"] !== undefined &&
              c.professionalId !== where["professionalId"]
            )
              return false;
            return true;
          })
          .map((c) => ({
            ...c,
            credential:
              credentials.find((cred) => cred.id === c.credentialId) ?? null,
          })),
      ),
      create: tx.professionalCredential.create,
      update: tx.professionalCredential.update,
    },
    professionalSkill: {
      findFirst: jest.fn(
        async ({ where }: { where: Record<string, unknown> }) => {
          const ps = professionalSkills.find((s) => {
            if (where["deletedAt"] === null && s.deletedAt !== null)
              return false;
            if (where["id"] !== undefined && s.id !== where["id"]) return false;
            if (
              where["professionalId"] !== undefined &&
              s.professionalId !== where["professionalId"]
            )
              return false;
            if (
              where["skillId"] !== undefined &&
              s.skillId !== where["skillId"]
            )
              return false;
            return true;
          });
          return ps
            ? { ...ps, skill: skills.find((s) => s.id === ps.skillId) ?? null }
            : null;
        },
      ),
      findMany: jest.fn(async ({ where }: { where: Record<string, unknown> }) =>
        professionalSkills
          .filter((s) => {
            if (where["deletedAt"] === null && s.deletedAt !== null)
              return false;
            if (
              where["professionalId"] !== undefined &&
              s.professionalId !== where["professionalId"]
            )
              return false;
            return true;
          })
          .map((s) => ({
            ...s,
            skill: skills.find((sk) => sk.id === s.skillId) ?? null,
          })),
      ),
      create: tx.professionalSkill.create,
      update: tx.professionalSkill.update,
    },
    document: {
      findFirst: jest.fn(
        async ({ where }: { where: Record<string, unknown> }) =>
          documents.find((d) => {
            if (where["deletedAt"] === null && d.deletedAt !== null)
              return false;
            if (where["id"] !== undefined && d.id !== where["id"]) return false;
            if (
              where["professionalId"] !== undefined &&
              d.professionalId !== where["professionalId"]
            )
              return false;
            if (
              where["organizationId"] !== undefined &&
              d.organizationId !== where["organizationId"]
            )
              return false;
            return true;
          }) ?? null,
      ),
      findMany: jest.fn(async ({ where }: { where: Record<string, unknown> }) =>
        documents.filter((d) => {
          if (where["deletedAt"] === null && d.deletedAt !== null) return false;
          if (
            where["professionalId"] !== undefined &&
            d.professionalId !== where["professionalId"]
          )
            return false;
          if (
            where["organizationId"] !== undefined &&
            d.organizationId !== where["organizationId"]
          )
            return false;
          return true;
        }),
      ),
      create: tx.document.create,
      update: tx.document.update,
    },
    availability: {
      upsert: availabilityUpsert,
      findUnique: availabilityFindUnique,
    },
    role: {
      findFirst: jest.fn(
        async ({ where }: { where: Record<string, unknown> }) => {
          return (
            roles.find((role) => {
              if (where["deletedAt"] === null && role.deletedAt !== null)
                return false;
              if (where["key"] !== undefined && role.key !== where["key"])
                return false;
              if (where["id"] !== undefined && role.id !== where["id"])
                return false;
              if (where["scope"] !== undefined && role.scope !== where["scope"])
                return false;
              return true;
            }) ?? null
          );
        },
      ),
      findMany: jest.fn(async () =>
        roles.filter((role) => role.deletedAt === null),
      ),
    },
    rolePermission: {
      findMany: jest.fn(async ({ where }: { where: { roleId?: string } }) => {
        const role = roles.find((entry) => entry.id === where.roleId);
        return (role?.rolePermissions ?? []).map((rp) => ({
          permission: rp.permission,
        }));
      }),
    },
    permission: {
      findMany: jest.fn(async () =>
        PERMISSIONS.map((permission) => ({
          key: permission.key,
          description: permission.description,
        })),
      ),
    },
    $transaction: jest.fn(
      async (
        arg: Promise<unknown>[] | ((txClient: unknown) => Promise<unknown>),
      ) => {
        if (Array.isArray(arg)) {
          return Promise.all(arg);
        }
        return arg(tx);
      },
    ),
  };
  return fake;
}

export type InMemoryPrisma = ReturnType<typeof buildInMemoryPrisma>;
