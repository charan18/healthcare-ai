import { ConflictException, Injectable } from "@nestjs/common";
import { Prisma, type UserStatus } from "@prisma/client";
import type { IdentityClaims } from "@hwp/types";

import { PrismaService } from "../../infrastructure/prisma/prisma.service";

/** User row with all memberships (profile / identity resolution). */
export type UserWithMemberships = Prisma.UserGetPayload<{
  include: {
    memberships: {
      include: { organization: true; roles: { include: { role: true } } };
    };
  };
}>;

/** User row with the caller's organization membership + permissions loaded. */
export type UserInOrganization = Prisma.UserGetPayload<{
  include: {
    memberships: {
      include: {
        organization: true;
        roles: {
          include: {
            role: {
              include: { rolePermissions: { include: { permission: true } } };
            };
          };
        };
      };
    };
  };
}>;

const profileInclude = {
  memberships: {
    where: { deletedAt: null },
    include: { organization: true, roles: { include: { role: true } } },
    orderBy: { joinedAt: "asc" as const },
  },
} satisfies Prisma.UserInclude;

const inOrganizationInclude = (organizationId: string) =>
  ({
    memberships: {
      where: { organizationId, deletedAt: null },
      include: {
        organization: true,
        roles: {
          include: {
            role: {
              include: { rolePermissions: { include: { permission: true } } },
            },
          },
        },
      },
      take: 1,
    },
  }) satisfies Prisma.UserInclude;

/**
 * Database access for users (ADR-0006).
 *
 * Organization scoping is structural: organization-scoped queries take
 * the organizationId resolved from a validated membership — never raw
 * client input — making cross-organization reads impossible by
 * construction.
 */
@Injectable()
export class UsersRepository {
  constructor(private readonly prisma: PrismaService) {}

  /** Identity linking lookup — email is globally unique (ADR-0005). */
  async findByEmail(email: string): Promise<UserWithMemberships | null> {
    return this.prisma.user.findFirst({
      where: { email: email.toLowerCase(), deletedAt: null },
      include: profileInclude,
    });
  }

  /** Primary identity lookup — the provider's `sub` claim. */
  async findByAuth0UserId(
    auth0UserId: string,
  ): Promise<UserWithMemberships | null> {
    return this.prisma.user.findFirst({
      where: { auth0UserId, deletedAt: null },
      include: profileInclude,
    });
  }

  /** Profile lookup — status is evaluated by the caller. */
  async findById(id: string): Promise<UserWithMemberships | null> {
    return this.prisma.user.findFirst({
      where: { id, deletedAt: null },
      include: profileInclude,
    });
  }

  async findByIdInOrganization(
    organizationId: string,
    id: string,
  ): Promise<UserInOrganization | null> {
    return this.prisma.user.findFirst({
      where: {
        id,
        deletedAt: null,
        memberships: { some: { organizationId, deletedAt: null } },
      },
      include: inOrganizationInclude(organizationId),
    });
  }

  async findManyInOrganization(
    organizationId: string,
    options: { page: number; pageSize: number; search?: string },
  ): Promise<{ items: UserInOrganization[]; total: number }> {
    const where: Prisma.UserWhereInput = {
      deletedAt: null,
      memberships: { some: { organizationId, deletedAt: null } },
      ...(options.search
        ? {
            OR: [
              { email: { contains: options.search, mode: "insensitive" } },
              { firstName: { contains: options.search, mode: "insensitive" } },
              { lastName: { contains: options.search, mode: "insensitive" } },
            ],
          }
        : {}),
    };

    const [items, total] = await this.prisma.$transaction([
      this.prisma.user.findMany({
        where,
        include: inOrganizationInclude(organizationId),
        orderBy: { createdAt: "desc" },
        skip: (options.page - 1) * options.pageSize,
        take: options.pageSize,
      }),
      this.prisma.user.count({ where }),
    ]);
    return { items, total };
  }

  async update(
    id: string,
    data: Partial<
      Pick<Prisma.UserUpdateInput, "firstName" | "lastName" | "phone">
    > & {
      status?: UserStatus;
    },
    updatedBy: string,
  ): Promise<UserWithMemberships> {
    return this.prisma.user.update({
      where: { id },
      data: { ...data, updatedBy },
      include: profileInclude,
    });
  }

  /**
   * Applies the provider-owned profile fields to the local record on
   * every authenticated request. Only claims actually present in the
   * token overwrite local data — a missing claim never wipes a field.
   * Account activation is exclusively the invitation flow's job.
   */
  async applyIdentitySync(
    id: string,
    claims: IdentityClaims,
  ): Promise<UserWithMemberships> {
    try {
      return await this.prisma.user.update({
        where: { id },
        data: {
          email: claims.email,
          ...(claims.firstName !== null ? { firstName: claims.firstName } : {}),
          ...(claims.lastName !== null ? { lastName: claims.lastName } : {}),
          ...(claims.phone !== null ? { phone: claims.phone } : {}),
          ...(claims.avatarUrl !== null ? { avatarUrl: claims.avatarUrl } : {}),
          lastLoginAt: new Date(),
          auth0UserId: claims.providerUserId,
        },
        include: profileInclude,
      });
    } catch (error) {
      throw this.translateUniqueViolation(error);
    }
  }

  /** Organization resolution for claim-based auto-provisioning. */
  async findActiveOrganizationIdBySlug(slug: string): Promise<string | null> {
    const organization = await this.prisma.organization.findFirst({
      where: { slug, status: "ACTIVE", deletedAt: null },
      select: { id: true },
    });
    return organization?.id ?? null;
  }

  /** First-login provisioning: account + default membership, atomically. */
  async provisionFromIdentity(
    claims: IdentityClaims,
    organizationId: string,
    roleId: string,
  ): Promise<UserWithMemberships> {
    try {
      return await this.prisma.$transaction(async (tx) => {
        const created = await tx.user.create({
          data: {
            auth0UserId: claims.providerUserId,
            email: claims.email,
            firstName:
              claims.firstName ?? claims.email.split("@")[0] ?? "Member",
            lastName: claims.lastName ?? "",
            phone: claims.phone,
            avatarUrl: claims.avatarUrl,
            status: "ACTIVE",
            lastLoginAt: new Date(),
          },
        });
        await tx.membership.create({
          data: {
            userId: created.id,
            organizationId,
            roles: { create: [{ roleId }] },
            status: "ACTIVE",
            joinedAt: new Date(),
          },
        });
        const user = await tx.user.findFirst({
          where: { id: created.id },
          include: profileInclude,
        });
        if (!user) {
          throw new Error("Provisioning failed to persist the user");
        }
        return user;
      });
    } catch (error) {
      throw this.translateUniqueViolation(error);
    }
  }

  /** Creates an invited account placeholder (membership invitation flow). */
  async createInvited(
    data: { email: string; firstName: string; lastName?: string },
    tx?: Prisma.TransactionClient,
  ) {
    const client = tx ?? this.prisma;
    try {
      return await client.user.create({
        data: {
          email: data.email.toLowerCase(),
          firstName: data.firstName,
          lastName: data.lastName ?? "",
          status: "INVITED",
        },
      });
    } catch (error) {
      throw this.translateUniqueViolation(error);
    }
  }

  /** Marks an invited account active (invitation acceptance). */
  async activate(id: string, tx?: Prisma.TransactionClient): Promise<void> {
    const client = tx ?? this.prisma;
    await client.user.updateMany({
      where: { id, status: "INVITED" },
      data: { status: "ACTIVE" },
    });
  }

  /** P2002 → domain-shaped conflict (email or identity already taken). */
  private translateUniqueViolation(error: unknown): unknown {
    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === "P2002"
    ) {
      return new ConflictException(
        "Identity details conflict with an existing account",
      );
    }
    return error;
  }
}
