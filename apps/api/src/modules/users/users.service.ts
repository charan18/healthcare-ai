import {
  ForbiddenException,
  Injectable,
  NotFoundException,
} from "@nestjs/common";
import type {
  CurrentOrganization,
  MembershipSummary,
  Paginated,
  PermissionKey,
  PublicUser,
  RoleKey,
} from "@hwp/types";

import type { ListUsersQueryDto } from "./dto/list-users-query.dto";
import type { UpdateUserDto } from "./dto/update-user.dto";
import {
  UsersRepository,
  type UserInOrganization,
  type UserWithMemberships,
} from "./users.repository";

/**
 * User business logic. Controllers stay HTTP-only; repositories stay
 * SQL-only. Organization-scoped methods take the organization context
 * resolved from the caller's validated membership — never client input.
 */
@Injectable()
export class UsersService {
  constructor(private readonly usersRepository: UsersRepository) {}

  /**
   * The caller's own profile. Works without an organization context so
   * freshly invited users (and the org switcher) always load.
   */
  async getMe(
    userId: string,
    context: CurrentOrganization | null,
  ): Promise<PublicUser> {
    const user = await this.usersRepository.findById(userId);
    if (!user) {
      throw new NotFoundException("User not found");
    }
    return this.toPublicUser(
      user,
      context?.roles ?? [],
      context?.permissions ?? [],
    );
  }

  async listUsers(
    organizationId: string,
    query: ListUsersQueryDto,
  ): Promise<Paginated<PublicUser>> {
    const { items, total } = await this.usersRepository.findManyInOrganization(
      organizationId,
      {
        page: query.page,
        pageSize: query.pageSize,
        ...(query.search ? { search: query.search } : {}),
      },
    );

    return {
      items: items.map((user) => this.toOrganizationUser(user)),
      total,
      page: query.page,
      pageSize: query.pageSize,
      totalPages: Math.max(1, Math.ceil(total / query.pageSize)),
    };
  }

  async getUser(organizationId: string, id: string): Promise<PublicUser> {
    const user = await this.usersRepository.findByIdInOrganization(
      organizationId,
      id,
    );
    if (!user) {
      throw new NotFoundException("User not found");
    }
    return this.toOrganizationUser(user);
  }

  async updateUser(
    organizationId: string,
    id: string,
    dto: UpdateUserDto,
    actorId: string,
  ): Promise<PublicUser> {
    // Self-lockout protection: you cannot change your own status.
    if (dto.status !== undefined && id === actorId) {
      throw new ForbiddenException("You cannot change your own account status");
    }

    const existing = await this.usersRepository.findByIdInOrganization(
      organizationId,
      id,
    );
    if (!existing) {
      throw new NotFoundException("User not found");
    }
    const updated = await this.usersRepository.update(
      id,
      {
        ...(dto.firstName !== undefined ? { firstName: dto.firstName } : {}),
        ...(dto.lastName !== undefined ? { lastName: dto.lastName } : {}),
        ...(dto.phone !== undefined ? { phone: dto.phone } : {}),
        ...(dto.status !== undefined ? { status: dto.status } : {}),
      },
      actorId,
    );
    return this.toOrganizationUser({
      ...updated,
      memberships: existing.memberships,
    });
  }

  /** Profile mapping — context-scoped roles/permissions come from the request. */
  private toPublicUser(
    user: UserWithMemberships,
    roles: RoleKey[],
    permissions: PermissionKey[],
  ): PublicUser {
    return {
      id: user.id,
      email: user.email,
      firstName: user.firstName,
      lastName: user.lastName,
      phone: user.phone,
      avatarUrl: user.avatarUrl,
      status: user.status,
      lastLoginAt: user.lastLoginAt?.toISOString() ?? null,
      memberships: user.memberships.map((membership) =>
        this.toMembershipSummary(membership),
      ),
      roles,
      permissions,
      createdAt: user.createdAt.toISOString(),
      updatedAt: user.updatedAt.toISOString(),
    };
  }

  /** Organization-scoped mapping — roles/permissions from the org membership. */
  private toOrganizationUser(user: UserInOrganization): PublicUser {
    const membership = user.memberships[0] ?? null;
    const roles: RoleKey[] = membership
      ? [
          ...new Set(
            membership.roles.map((entry) => entry.role.key as RoleKey),
          ),
        ].sort()
      : [];
    const permissions: PermissionKey[] = membership
      ? [
          ...new Set(
            membership.roles.flatMap((entry) =>
              entry.role.rolePermissions
                .filter(
                  (rp) =>
                    rp.deletedAt === null && rp.permission.deletedAt === null,
                )
                .map((rp) => rp.permission.key as PermissionKey),
            ),
          ),
        ]
      : [];
    return {
      id: user.id,
      email: user.email,
      firstName: user.firstName,
      lastName: user.lastName,
      phone: user.phone,
      avatarUrl: user.avatarUrl,
      status: user.status,
      lastLoginAt: user.lastLoginAt?.toISOString() ?? null,
      memberships: user.memberships.map((m) => this.toMembershipSummary(m)),
      roles,
      permissions,
      createdAt: user.createdAt.toISOString(),
      updatedAt: user.updatedAt.toISOString(),
    };
  }

  private toMembershipSummary(
    membership: UserWithMemberships["memberships"][number],
  ): MembershipSummary {
    return {
      membershipId: membership.id,
      organizationId: membership.organizationId,
      organizationName: membership.organization.name,
      organizationSlug: membership.organization.slug,
      roles: membership.roles.map((entry) => entry.role.key as RoleKey).sort(),
      status: membership.status,
      joinedAt: membership.joinedAt?.toISOString() ?? null,
    };
  }
}
