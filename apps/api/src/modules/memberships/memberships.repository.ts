import { Injectable } from "@nestjs/common";
import { MembershipStatus, Prisma, RoleScope } from "@prisma/client";

import type { RoleKey } from "@hwp/types";

import { PrismaService } from "../../infrastructure/prisma/prisma.service";

const roleWithPermissions = {
  role: { include: { rolePermissions: { include: { permission: true } } } },
} satisfies Prisma.MembershipRoleInclude;

const contextInclude = {
  organization: true,
  roles: { include: roleWithPermissions },
} satisfies Prisma.MembershipInclude;

const memberInclude = {
  user: true,
  organization: true,
  roles: { include: { role: true } },
} satisfies Prisma.MembershipInclude;

/** Membership with organization + all role permissions (context resolution). */
export type MembershipRecord = Prisma.MembershipGetPayload<{
  include: typeof contextInclude;
}>;

/** Membership with the user profile + roles attached (member administration). */
export type MemberRecord = Prisma.MembershipGetPayload<{
  include: typeof memberInclude;
}>;

@Injectable()
export class MembershipsRepository {
  constructor(private readonly prisma: PrismaService) {}

  /**
   * All non-deleted, non-invited memberships for a user with
   * organization + roles loaded, ordered by join date — used by the
   * organization context guard. INVITED memberships grant no access
   * until accepted.
   */
  async findForUser(userId: string): Promise<MembershipRecord[]> {
    return this.prisma.membership.findMany({
      where: {
        userId,
        deletedAt: null,
        status: { in: [MembershipStatus.ACTIVE, MembershipStatus.SUSPENDED] },
      },
      include: contextInclude,
      orderBy: { joinedAt: "asc" },
    });
  }

  async findByIdInOrganization(
    organizationId: string,
    membershipId: string,
  ): Promise<MemberRecord | null> {
    return this.prisma.membership.findFirst({
      where: { id: membershipId, organizationId, deletedAt: null },
      include: memberInclude,
    });
  }

  /** Any membership row for the pair — including soft-deleted (re-invite). */
  async findAnyByUserAndOrganization(userId: string, organizationId: string) {
    return this.prisma.membership.findFirst({
      where: { userId, organizationId },
    });
  }

  async findByInvitationTokenHash(
    tokenHash: string,
  ): Promise<MemberRecord | null> {
    return this.prisma.membership.findFirst({
      where: { invitationTokenHash: tokenHash, deletedAt: null },
      include: memberInclude,
    });
  }

  async findManyInOrganization(
    organizationId: string,
    params: {
      status?: MembershipStatus;
      search?: string;
      skip: number;
      take: number;
    },
  ): Promise<[number, MemberRecord[]]> {
    const where: Prisma.MembershipWhereInput = {
      organizationId,
      deletedAt: null,
      ...(params.status !== undefined ? { status: params.status } : {}),
      ...(params.search !== undefined
        ? {
            OR: [
              {
                user: {
                  email: { contains: params.search, mode: "insensitive" },
                },
              },
              {
                user: {
                  firstName: { contains: params.search, mode: "insensitive" },
                },
              },
              {
                user: {
                  lastName: { contains: params.search, mode: "insensitive" },
                },
              },
            ],
          }
        : {}),
    };
    return this.prisma.$transaction([
      this.prisma.membership.count({ where }),
      this.prisma.membership.findMany({
        where,
        include: memberInclude,
        orderBy: [{ status: "asc" }, { createdAt: "desc" }],
        skip: params.skip,
        take: params.take,
      }),
    ]);
  }

  /** ACTIVE memberships holding a given role — last-admin protection. */
  async countActiveMembershipsWithRole(
    organizationId: string,
    roleKey: RoleKey,
  ): Promise<number> {
    return this.prisma.membership.count({
      where: {
        organizationId,
        deletedAt: null,
        status: MembershipStatus.ACTIVE,
        roles: { some: { role: { key: roleKey, deletedAt: null } } },
      },
    });
  }

  /** Creates a membership with its initial role set — atomically nested. */
  async create(
    data: {
      userId: string;
      organizationId: string;
      roleIds: string[];
      status: MembershipStatus;
      invitedBy?: string;
      invitationTokenHash?: string;
      invitationExpiresAt?: Date;
      joinedAt?: Date;
    },
    tx?: Prisma.TransactionClient,
  ) {
    const client = tx ?? this.prisma;
    return client.membership.create({
      data: {
        userId: data.userId,
        organizationId: data.organizationId,
        roles: { create: data.roleIds.map((roleId) => ({ roleId })) },
        status: data.status,
        joinedAt: data.joinedAt ?? null,
        invitedBy: data.invitedBy ?? null,
        invitationTokenHash: data.invitationTokenHash ?? null,
        invitationExpiresAt: data.invitationExpiresAt ?? null,
      },
    });
  }

  /**
   * Replaces the complete role set of a membership (ADR-0007). Runs
   * inside the caller's transaction together with the membership update
   * so a partial role set is never visible.
   */
  async replaceRoles(
    id: string,
    roleIds: string[],
    tx?: Prisma.TransactionClient,
  ): Promise<void> {
    const client = tx ?? this.prisma;
    await client.membershipRole.deleteMany({ where: { membershipId: id } });
    await client.membershipRole.createMany({
      data: roleIds.map((roleId) => ({ membershipId: id, roleId })),
    });
  }

  async update(
    id: string,
    data: Prisma.MembershipUncheckedUpdateInput,
    tx?: Prisma.TransactionClient,
  ) {
    const client = tx ?? this.prisma;
    return client.membership.update({ where: { id }, data });
  }

  async softRemove(id: string, updatedBy: string) {
    return this.prisma.membership.update({
      where: { id },
      data: { deletedAt: new Date(), updatedBy },
    });
  }

  /** Assignable organization-scoped role by key. */
  async findOrganizationRoleByKey(key: RoleKey) {
    return this.prisma.role.findFirst({
      where: { key, scope: RoleScope.ORGANIZATION, deletedAt: null },
    });
  }
}
