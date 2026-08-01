import {
  ConflictException,
  ForbiddenException,
  GoneException,
  NotFoundException,
  UnprocessableEntityException,
} from "@nestjs/common";
import type { ConfigService } from "@nestjs/config";
import { MembershipStatus } from "@prisma/client";

import { DOMAIN_EVENTS } from "../../common/events/domain-events";
import { MembershipsService } from "./memberships.service";

const ORG_ID = "org-1";

function memberRecord(overrides: Record<string, unknown> = {}) {
  return {
    id: "membership-1",
    userId: "user-2",
    organizationId: ORG_ID,
    status: MembershipStatus.ACTIVE,
    invitedBy: null,
    joinedAt: new Date("2026-01-01T00:00:00Z"),
    invitationAcceptedAt: new Date("2026-01-01T00:00:00Z"),
    invitationExpiresAt: new Date(Date.now() + 60_000),
    createdAt: new Date("2026-01-01T00:00:00Z"),
    user: {
      email: "member@example.com",
      firstName: "Mira",
      lastName: "Shah",
      avatarUrl: null,
    },
    organization: { name: "City General", slug: "city-general" },
    roles: [{ role: { key: "HEALTHCARE_PROFESSIONAL" } }],
    ...overrides,
  };
}

function build(
  overrides: {
    memberships?: Record<string, unknown>;
    users?: Record<string, unknown>;
  } = {},
) {
  const membershipsRepository = {
    findOrganizationRoleByKey: jest
      .fn()
      .mockImplementation(async (key: string) =>
        key === "PLATFORM_ADMIN"
          ? null
          : { id: `role-${key.toLowerCase()}`, key, scope: "ORGANIZATION" },
      ),
    findAnyByUserAndOrganization: jest.fn().mockResolvedValue(null),
    findByInvitationTokenHash: jest.fn().mockResolvedValue(null),
    findManyInOrganization: jest.fn().mockResolvedValue([1, [memberRecord()]]),
    findByIdInOrganization: jest.fn().mockResolvedValue(memberRecord()),
    countActiveMembershipsWithRole: jest.fn().mockResolvedValue(2),
    create: jest.fn().mockResolvedValue({ id: "membership-new" }),
    replaceRoles: jest.fn().mockResolvedValue(undefined),
    update: jest.fn().mockResolvedValue({ id: "membership-1" }),
    softRemove: jest.fn().mockResolvedValue(undefined),
    ...overrides.memberships,
  };
  const usersRepository = {
    findByEmail: jest.fn().mockResolvedValue(null),
    createInvited: jest
      .fn()
      .mockResolvedValue({ id: "user-invited", email: "new@example.com" }),
    activate: jest.fn().mockResolvedValue(undefined),
    ...overrides.users,
  };
  const prisma = {
    $transaction: jest.fn(async (callback: (tx: unknown) => unknown) =>
      callback({ __tx: true }),
    ),
  };
  const config = {
    get: (key: string) =>
      key === "WEB_BASE_URL" ? "https://app.example.com" : 72,
  } as unknown as ConfigService;
  const events = { publish: jest.fn().mockResolvedValue(undefined) };

  const service = new MembershipsService(
    membershipsRepository as never,
    usersRepository as never,
    prisma as never,
    config as never,
    events as never,
  );
  return { service, membershipsRepository, usersRepository, events };
}

describe("MembershipsService.invite", () => {
  it("creates an invited account + membership and returns the token once", async () => {
    const { service, usersRepository, membershipsRepository, events } = build();
    const result = await service.invite(
      ORG_ID,
      { email: "New@Example.com", role: "HEALTHCARE_PROFESSIONAL" },
      "admin-1",
    );

    expect(usersRepository.createInvited).toHaveBeenCalledWith(
      { email: "new@example.com", firstName: "new" },
      expect.anything(),
    );
    expect(membershipsRepository.create).toHaveBeenCalledWith(
      expect.objectContaining({
        userId: "user-invited",
        organizationId: ORG_ID,
        roleIds: ["role-healthcare_professional"],
        status: MembershipStatus.INVITED,
        invitedBy: "admin-1",
        invitationTokenHash: expect.stringMatching(/^[0-9a-f]{64}$/),
      }),
      expect.anything(),
    );
    expect(result.email).toBe("new@example.com");
    expect(result.token).toMatch(/^[0-9a-f]{64}$/);
    expect(result.acceptUrl).toBe(
      `https://app.example.com/accept-invitation?token=${result.token}`,
    );
    expect(events.publish).toHaveBeenCalledWith(
      expect.objectContaining({
        name: DOMAIN_EVENTS.MEMBER_INVITED,
        actorId: "admin-1",
        organizationId: ORG_ID,
        targetId: "membership-new",
      }),
    );
  });

  it("rejects inviting an existing active member", async () => {
    const { service } = build({
      users: {
        findByEmail: jest
          .fn()
          .mockResolvedValue({ id: "user-2", email: "member@example.com" }),
      },
      memberships: {
        findAnyByUserAndOrganization: jest.fn().mockResolvedValue({
          id: "m",
          deletedAt: null,
          status: MembershipStatus.ACTIVE,
        }),
      },
    });
    await expect(
      service.invite(
        ORG_ID,
        { email: "member@example.com", role: "READ_ONLY" },
        "admin-1",
      ),
    ).rejects.toBeInstanceOf(ConflictException);
  });

  it("rotates the token and resets the roles when re-inviting a pending invitee", async () => {
    const { service, membershipsRepository } = build({
      users: {
        findByEmail: jest
          .fn()
          .mockResolvedValue({ id: "user-2", email: "member@example.com" }),
      },
      memberships: {
        findAnyByUserAndOrganization: jest.fn().mockResolvedValue({
          id: "m-1",
          deletedAt: null,
          status: MembershipStatus.INVITED,
        }),
        update: jest.fn().mockResolvedValue({ id: "m-1" }),
      },
    });
    const result = await service.invite(
      ORG_ID,
      { email: "member@example.com", role: "READ_ONLY" },
      "admin-1",
    );

    expect(membershipsRepository.update).toHaveBeenCalledWith(
      "m-1",
      expect.objectContaining({ status: MembershipStatus.INVITED }),
      expect.anything(),
    );
    expect(membershipsRepository.replaceRoles).toHaveBeenCalledWith(
      "m-1",
      ["role-read_only"],
      expect.anything(),
    );
    expect(result.membershipId).toBe("m-1");
  });

  it("rejects a system-scope role assignment", async () => {
    const { service } = build();
    await expect(
      service.invite(
        ORG_ID,
        { email: "x@example.com", role: "PLATFORM_ADMIN" },
        "admin-1",
      ),
    ).rejects.toBeInstanceOf(UnprocessableEntityException);
  });
});

describe("MembershipsService.preview / accept", () => {
  const pendingInvitation = () =>
    memberRecord({
      status: MembershipStatus.INVITED,
      invitationAcceptedAt: null,
      joinedAt: null,
      invitationExpiresAt: new Date(Date.now() + 60_000),
    });

  it("previews a pending invitation", async () => {
    const { service, membershipsRepository } = build({
      memberships: {
        findByInvitationTokenHash: jest
          .fn()
          .mockResolvedValue(pendingInvitation()),
      },
    });
    const preview = await service.preview("a".repeat(64));
    expect(preview.organizationName).toBe("City General");
    expect(preview.role).toBe("HEALTHCARE_PROFESSIONAL");
    expect(preview.email).toBe("member@example.com");
    expect(
      membershipsRepository.findByInvitationTokenHash,
    ).toHaveBeenCalledWith(expect.stringMatching(/^[0-9a-f]{64}$/));
  });

  it("returns a uniform 404 for unknown tokens", async () => {
    const { service } = build();
    await expect(service.preview("b".repeat(64))).rejects.toBeInstanceOf(
      NotFoundException,
    );
  });

  it("rejects an already-used invitation", async () => {
    const { service } = build({
      memberships: {
        findByInvitationTokenHash: jest.fn().mockResolvedValue(memberRecord()),
      },
    });
    await expect(service.preview("c".repeat(64))).rejects.toBeInstanceOf(
      ConflictException,
    );
  });

  it("rejects an expired invitation", async () => {
    const { service } = build({
      memberships: {
        findByInvitationTokenHash: jest
          .fn()
          .mockResolvedValue(pendingInvitationExpired()),
      },
    });
    await expect(service.preview("d".repeat(64))).rejects.toBeInstanceOf(
      GoneException,
    );
  });

  function pendingInvitationExpired() {
    return memberRecord({
      status: MembershipStatus.INVITED,
      invitationAcceptedAt: null,
      joinedAt: null,
      invitationExpiresAt: new Date(Date.now() - 60_000),
    });
  }

  it("accepts an invitation: activates membership + account", async () => {
    const { service, membershipsRepository, usersRepository, events } = build({
      memberships: {
        findByInvitationTokenHash: jest
          .fn()
          .mockResolvedValue(pendingInvitation()),
      },
    });
    const result = await service.accept("user-2", "Member@Example.com", {
      token: "e".repeat(64),
    });

    expect(membershipsRepository.update).toHaveBeenCalledWith(
      "membership-1",
      expect.objectContaining({
        status: MembershipStatus.ACTIVE,
        invitationTokenHash: null,
        invitationExpiresAt: null,
      }),
      expect.anything(),
    );
    expect(usersRepository.activate).toHaveBeenCalledWith(
      "user-2",
      expect.anything(),
    );
    expect(result).toEqual({
      membershipId: "membership-1",
      organizationId: ORG_ID,
      organizationName: "City General",
      role: "HEALTHCARE_PROFESSIONAL",
    });
    expect(events.publish).toHaveBeenCalledWith(
      expect.objectContaining({
        name: DOMAIN_EVENTS.MEMBER_INVITATION_ACCEPTED,
      }),
    );
  });

  it("refuses acceptance by a different email address", async () => {
    const { service } = build({
      memberships: {
        findByInvitationTokenHash: jest
          .fn()
          .mockResolvedValue(pendingInvitation()),
      },
    });
    await expect(
      service.accept("user-9", "other@example.com", { token: "f".repeat(64) }),
    ).rejects.toBeInstanceOf(ForbiddenException);
  });
});

describe("MembershipsService administration", () => {
  it("lists members of the organization with their roles", async () => {
    const { service } = build();
    const result = await service.list(ORG_ID, { page: 1, pageSize: 20 });
    expect(result.total).toBe(1);
    expect(result.items[0]).toMatchObject({
      membershipId: "membership-1",
      email: "member@example.com",
      roles: ["HEALTHCARE_PROFESSIONAL"],
    });
  });

  it("replaces the complete role set of a membership", async () => {
    const { service, membershipsRepository, events } = build();
    const result = await service.setRoles(
      ORG_ID,
      "membership-1",
      { roles: ["SCHEDULER", "DEPARTMENT_MANAGER"] },
      "admin-1",
    );

    expect(membershipsRepository.replaceRoles).toHaveBeenCalledWith(
      "membership-1",
      ["role-scheduler", "role-department_manager"],
      expect.anything(),
    );
    expect(events.publish).toHaveBeenCalledWith(
      expect.objectContaining({
        name: DOMAIN_EVENTS.MEMBER_ROLES_CHANGED,
        metadata: expect.objectContaining({
          added: ["DEPARTMENT_MANAGER", "SCHEDULER"],
          removed: ["HEALTHCARE_PROFESSIONAL"],
        }),
      }),
    );
    expect(result.roles).toEqual(["HEALTHCARE_PROFESSIONAL"]);
  });

  it("blocks changing your own roles", async () => {
    const { service } = build({
      memberships: {
        findByIdInOrganization: jest
          .fn()
          .mockResolvedValue(memberRecord({ userId: "admin-1" })),
      },
    });
    await expect(
      service.setRoles(
        ORG_ID,
        "membership-1",
        { roles: ["READ_ONLY"] },
        "admin-1",
      ),
    ).rejects.toBeInstanceOf(ForbiddenException);
  });

  it("rejects a SYSTEM-scope role anywhere in the set", async () => {
    const { service } = build();
    await expect(
      service.setRoles(
        ORG_ID,
        "membership-1",
        { roles: ["READ_ONLY", "PLATFORM_ADMIN"] },
        "admin-1",
      ),
    ).rejects.toBeInstanceOf(UnprocessableEntityException);
  });

  it("protects the last administrator from losing the admin role", async () => {
    const { service } = build({
      memberships: {
        findByIdInOrganization: jest
          .fn()
          .mockResolvedValue(
            memberRecord({ roles: [{ role: { key: "HOSPITAL_ADMIN" } }] }),
          ),
        countActiveMembershipsWithRole: jest.fn().mockResolvedValue(1),
      },
    });
    await expect(
      service.setRoles(
        ORG_ID,
        "membership-1",
        { roles: ["SCHEDULER"] },
        "admin-1",
      ),
    ).rejects.toBeInstanceOf(ConflictException);
  });

  it("allows the last administrator to keep the admin role alongside others", async () => {
    const { service, membershipsRepository } = build({
      memberships: {
        findByIdInOrganization: jest
          .fn()
          .mockResolvedValue(
            memberRecord({ roles: [{ role: { key: "HOSPITAL_ADMIN" } }] }),
          ),
        countActiveMembershipsWithRole: jest.fn().mockResolvedValue(1),
      },
    });
    await service.setRoles(
      ORG_ID,
      "membership-1",
      { roles: ["HOSPITAL_ADMIN", "SCHEDULER"] },
      "admin-1",
    );
    expect(membershipsRepository.replaceRoles).toHaveBeenCalledWith(
      "membership-1",
      ["role-hospital_admin", "role-scheduler"],
      expect.anything(),
    );
  });

  it("suspends an active membership and publishes the event", async () => {
    const { service, membershipsRepository, events } = build();
    await service.deactivate(ORG_ID, "membership-1", "admin-1");
    expect(membershipsRepository.update).toHaveBeenCalledWith("membership-1", {
      status: MembershipStatus.SUSPENDED,
      updatedBy: "admin-1",
    });
    expect(events.publish).toHaveBeenCalledWith(
      expect.objectContaining({ name: DOMAIN_EVENTS.MEMBER_DEACTIVATED }),
    );
  });

  it("rejects suspending a non-active membership", async () => {
    const { service } = build({
      memberships: {
        findByIdInOrganization: jest
          .fn()
          .mockResolvedValue(
            memberRecord({ status: MembershipStatus.INVITED }),
          ),
      },
    });
    await expect(
      service.deactivate(ORG_ID, "membership-1", "admin-1"),
    ).rejects.toBeInstanceOf(ConflictException);
  });

  it("reactivates a suspended membership", async () => {
    const { service, membershipsRepository, events } = build({
      memberships: {
        findByIdInOrganization: jest
          .fn()
          .mockResolvedValue(
            memberRecord({ status: MembershipStatus.SUSPENDED }),
          ),
      },
    });
    await service.reactivate(ORG_ID, "membership-1", "admin-1");
    expect(membershipsRepository.update).toHaveBeenCalledWith("membership-1", {
      status: MembershipStatus.ACTIVE,
      updatedBy: "admin-1",
    });
    expect(events.publish).toHaveBeenCalledWith(
      expect.objectContaining({ name: DOMAIN_EVENTS.MEMBER_REACTIVATED }),
    );
  });

  it("removes a membership (soft delete) and publishes the event", async () => {
    const { service, membershipsRepository, events } = build();
    await service.remove(ORG_ID, "membership-1", "admin-1");
    expect(membershipsRepository.softRemove).toHaveBeenCalledWith(
      "membership-1",
      "admin-1",
    );
    expect(events.publish).toHaveBeenCalledWith(
      expect.objectContaining({ name: DOMAIN_EVENTS.MEMBER_REMOVED }),
    );
  });

  it("protects the last active hospital administrator", async () => {
    const { service } = build({
      memberships: {
        findByIdInOrganization: jest
          .fn()
          .mockResolvedValue(
            memberRecord({ roles: [{ role: { key: "HOSPITAL_ADMIN" } }] }),
          ),
        countActiveMembershipsWithRole: jest.fn().mockResolvedValue(1),
      },
    });
    await expect(
      service.remove(ORG_ID, "membership-1", "admin-1"),
    ).rejects.toBeInstanceOf(ConflictException);
  });

  it("blocks removing your own membership", async () => {
    const { service } = build({
      memberships: {
        findByIdInOrganization: jest
          .fn()
          .mockResolvedValue(memberRecord({ userId: "admin-1" })),
      },
    });
    await expect(
      service.remove(ORG_ID, "membership-1", "admin-1"),
    ).rejects.toBeInstanceOf(ForbiddenException);
  });

  it("throws NotFound for a membership outside the organization", async () => {
    const { service } = build({
      memberships: {
        findByIdInOrganization: jest.fn().mockResolvedValue(null),
      },
    });
    await expect(
      service.setRoles(
        ORG_ID,
        "membership-9",
        { roles: ["READ_ONLY"] },
        "admin-1",
      ),
    ).rejects.toBeInstanceOf(NotFoundException);
  });
});
