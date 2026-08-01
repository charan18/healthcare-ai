import { ForbiddenException, NotFoundException } from "@nestjs/common";
import type { CurrentOrganization } from "@hwp/types";

import { UsersService } from "./users.service";

const CONTEXT: CurrentOrganization = {
  organizationId: "org-1",
  organizationSlug: "city-general",
  organizationName: "City General",
  membershipId: "membership-1",
  roles: ["HOSPITAL_ADMIN"],
  permissions: ["user.read", "user.update"],
  hasSystemAccess: false,
};

function membershipRow(overrides: Record<string, unknown> = {}) {
  return {
    id: "membership-1",
    organizationId: "org-1",
    status: "ACTIVE",
    joinedAt: new Date("2026-01-01T00:00:00Z"),
    organization: { name: "City General", slug: "city-general" },
    roles: [
      {
        role: {
          key: "HOSPITAL_ADMIN",
          rolePermissions: [
            {
              deletedAt: null,
              permission: { key: "user.read", deletedAt: null },
            },
            {
              deletedAt: null,
              permission: { key: "user.update", deletedAt: null },
            },
          ],
        },
      },
    ],
    ...overrides,
  };
}

function userRow(overrides: Record<string, unknown> = {}) {
  return {
    id: "user-1",
    email: "nurse@example.com",
    firstName: "Nina",
    lastName: "Kaur",
    phone: null,
    avatarUrl: "https://cdn.example.com/avatar.png",
    auth0UserId: "auth0|internal-reference",
    status: "ACTIVE",
    lastLoginAt: null,
    createdAt: new Date("2026-01-01T00:00:00Z"),
    updatedAt: new Date("2026-01-01T00:00:00Z"),
    memberships: [membershipRow()],
    ...overrides,
  };
}

function build(repositoryOverrides: Record<string, unknown> = {}) {
  const usersRepository = {
    findById: jest.fn().mockResolvedValue(userRow()),
    findByIdInOrganization: jest.fn().mockResolvedValue(userRow()),
    findManyInOrganization: jest
      .fn()
      .mockResolvedValue({ items: [userRow()], total: 1 }),
    update: jest.fn().mockResolvedValue(userRow({ firstName: "Updated" })),
    ...repositoryOverrides,
  };
  const service = new UsersService(usersRepository as never);
  return { service, usersRepository };
}

describe("UsersService", () => {
  it("getMe returns the profile with memberships and context-scoped permissions", async () => {
    const { service } = build();
    const me = await service.getMe("user-1", CONTEXT);

    expect(me.email).toBe("nurse@example.com");
    expect(me.memberships).toEqual([
      {
        membershipId: "membership-1",
        organizationId: "org-1",
        organizationName: "City General",
        organizationSlug: "city-general",
        roles: ["HOSPITAL_ADMIN"],
        status: "ACTIVE",
        joinedAt: "2026-01-01T00:00:00.000Z",
      },
    ]);
    expect(me.roles).toEqual(["HOSPITAL_ADMIN"]);
    expect(me.permissions).toEqual(["user.read", "user.update"]);
    expect(me).not.toHaveProperty("auth0UserId");
    expect(me).not.toHaveProperty("passwordHash");
  });

  it("getMe works without an organization context (no roles or permissions)", async () => {
    const { service } = build();
    const me = await service.getMe("user-1", null);

    expect(me.roles).toEqual([]);
    expect(me.permissions).toEqual([]);
    expect(me.memberships).toHaveLength(1);
  });

  it("getMe throws NotFound for a missing user", async () => {
    const { service } = build({ findById: jest.fn().mockResolvedValue(null) });
    await expect(service.getMe("missing", null)).rejects.toBeInstanceOf(
      NotFoundException,
    );
  });

  it("listUsers is scoped to the resolved organization", async () => {
    const { service, usersRepository } = build();
    const result = await service.listUsers("org-1", { page: 1, pageSize: 20 });

    expect(usersRepository.findManyInOrganization).toHaveBeenCalledWith(
      "org-1",
      expect.objectContaining({ page: 1, pageSize: 20 }),
    );
    expect(result.total).toBe(1);
    expect(result.items[0]).not.toHaveProperty("auth0UserId");
    expect(result.items[0]?.permissions).toEqual(["user.read", "user.update"]);
  });

  it("getUser throws NotFound for a user outside the organization", async () => {
    const { service } = build({
      findByIdInOrganization: jest.fn().mockResolvedValue(null),
    });
    await expect(service.getUser("org-1", "other-user")).rejects.toBeInstanceOf(
      NotFoundException,
    );
  });

  it("blocks changing your own status (self-lockout protection)", async () => {
    const { service } = build();
    await expect(
      service.updateUser("org-1", "user-1", { status: "SUSPENDED" }, "user-1"),
    ).rejects.toBeInstanceOf(ForbiddenException);
  });

  it("allows an admin to update another user's profile", async () => {
    const { service, usersRepository } = build();
    const updated = await service.updateUser(
      "org-1",
      "user-2",
      { firstName: "Updated" },
      "user-1",
    );

    expect(usersRepository.findByIdInOrganization).toHaveBeenCalledWith(
      "org-1",
      "user-2",
    );
    expect(usersRepository.update).toHaveBeenCalledWith(
      "user-2",
      { firstName: "Updated" },
      "user-1",
    );
    expect(updated.firstName).toBe("Updated");
  });

  it("updateUser throws NotFound for a user outside the organization", async () => {
    const { service } = build({
      findByIdInOrganization: jest.fn().mockResolvedValue(null),
    });
    await expect(
      service.updateUser("org-1", "user-2", { firstName: "X" }, "user-1"),
    ).rejects.toBeInstanceOf(NotFoundException);
  });
});
