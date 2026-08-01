/** Seed helpers for the in-memory graph — mirrors the production seed. */
import type { RoleKey } from "@hwp/types";

import { nextId } from "./in-memory-prisma";
import type {
  FakeMembership,
  FakeOrganization,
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
