import { createHash, randomBytes } from "node:crypto";

import {
  ConflictException,
  ForbiddenException,
  GoneException,
  Inject,
  Injectable,
  NotFoundException,
  UnprocessableEntityException,
} from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { MembershipStatus } from "@prisma/client";
import type {
  AcceptedInvitation,
  CreatedInvitation,
  InvitationPreview,
  Paginated,
  PublicMember,
  RoleKey,
} from "@hwp/types";
import { ROLE_KEYS } from "@hwp/types";

import {
  DOMAIN_EVENT_BUS,
  type DomainEventBus,
} from "../../common/events/domain-event-bus";
import { DOMAIN_EVENTS, domainEvent } from "../../common/events/domain-events";
import type { Environment } from "../../config/env.validation";
import { PrismaService } from "../../infrastructure/prisma/prisma.service";
import { UsersRepository } from "../users/users.repository";
import type { AcceptInvitationDto } from "./dto/accept-invitation.dto";
import type { InviteMemberDto } from "./dto/invite-member.dto";
import type { ListMembersQueryDto } from "./dto/list-members-query.dto";
import type { SetMemberRolesDto } from "./dto/set-member-roles.dto";
import { INVITATION_TOKEN_BYTES } from "./memberships.constants";
import {
  MembershipsRepository,
  type MemberRecord,
} from "./memberships.repository";

/**
 * Membership & invitation business logic (ADR-0006, multi-role per
 * ADR-0007).
 *
 * A membership holds one or more organization-scoped roles; effective
 * permissions are their union. Invitations are INVITED memberships
 * carrying a SHA-256-hashed, expiring token — no e-mail is sent yet
 * (the token is returned once and shared out-of-band; the notifications
 * sprint adds delivery). Accepting an invitation activates both the
 * membership and, for first-time users, the account.
 *
 * Every method receives the organizationId from the resolved
 * organization context (validated membership) — never raw client input.
 * Every mutation publishes a PII-free domain event after commit.
 */
@Injectable()
export class MembershipsService {
  constructor(
    private readonly membershipsRepository: MembershipsRepository,
    private readonly usersRepository: UsersRepository,
    private readonly prisma: PrismaService,
    private readonly config: ConfigService<Environment, true>,
    @Inject(DOMAIN_EVENT_BUS) private readonly events: DomainEventBus,
  ) {}

  /**
   * Invites a member by email with one initial role. Re-inviting a
   * pending invitee rotates the token; re-inviting a removed member
   * resurrects the (unique per user+organization) membership row as a
   * fresh invitation.
   */
  async invite(
    organizationId: string,
    dto: InviteMemberDto,
    actorId: string,
  ): Promise<CreatedInvitation> {
    const role = await this.membershipsRepository.findOrganizationRoleByKey(
      dto.role,
    );
    if (!role) {
      // Covers unknown keys and SYSTEM-scope roles alike — never
      // disclose which.
      throw new UnprocessableEntityException(
        "Role cannot be assigned within an organization",
      );
    }

    const email = dto.email.toLowerCase();
    const existingUser = await this.usersRepository.findByEmail(email);
    if (existingUser) {
      const existing =
        await this.membershipsRepository.findAnyByUserAndOrganization(
          existingUser.id,
          organizationId,
        );
      if (
        existing &&
        existing.deletedAt === null &&
        existing.status !== MembershipStatus.INVITED
      ) {
        throw new ConflictException(
          "User is already a member of this organization",
        );
      }
    }

    const token = randomBytes(INVITATION_TOKEN_BYTES).toString("hex");
    const tokenHash = this.hashToken(token);
    const expiresAt = this.invitationExpiry();

    const membershipId = await this.prisma.$transaction(async (tx) => {
      const user =
        existingUser ??
        (await this.usersRepository.createInvited(
          { email, firstName: email.split("@")[0] ?? "Member" },
          tx,
        ));
      const existing =
        await this.membershipsRepository.findAnyByUserAndOrganization(
          user.id,
          organizationId,
        );
      if (existing) {
        // Pending invite → rotate token; removed member → resurrect as invite.
        const updated = await this.membershipsRepository.update(
          existing.id,
          {
            deletedAt: null,
            status: MembershipStatus.INVITED,
            invitedBy: actorId,
            invitationTokenHash: tokenHash,
            invitationExpiresAt: expiresAt,
            invitationAcceptedAt: null,
            joinedAt: null,
            updatedBy: actorId,
          },
          tx,
        );
        await this.membershipsRepository.replaceRoles(
          existing.id,
          [role.id],
          tx,
        );
        return updated.id;
      }
      const created = await this.membershipsRepository.create(
        {
          userId: user.id,
          organizationId,
          roleIds: [role.id],
          status: MembershipStatus.INVITED,
          invitedBy: actorId,
          invitationTokenHash: tokenHash,
          invitationExpiresAt: expiresAt,
        },
        tx,
      );
      return created.id;
    });

    await this.events.publish(
      domainEvent({
        name: DOMAIN_EVENTS.MEMBER_INVITED,
        actorId,
        organizationId,
        targetType: "membership",
        targetId: membershipId,
        metadata: { roles: [dto.role], expiresAt: expiresAt.toISOString() },
      }),
    );

    const webBaseUrl = this.config.get("WEB_BASE_URL", { infer: true });
    return {
      membershipId,
      email,
      role: dto.role,
      expiresAt: expiresAt.toISOString(),
      // Returned exactly once — share it with the invitee out-of-band.
      token,
      acceptUrl: `${webBaseUrl}/accept-invitation?token=${token}`,
    };
  }

  /** Safe, public preview of a pending invitation (token holder only). */
  async preview(token: string): Promise<InvitationPreview> {
    const membership = await this.findPendingInvitation(token);
    return {
      organizationName: membership.organization.name,
      role: this.invitedRole(membership),
      email: membership.user.email,
      expiresAt: (membership.invitationExpiresAt as Date).toISOString(),
    };
  }

  /**
   * Accepts an invitation: the membership becomes ACTIVE and the
   * account (when still INVITED) is activated — atomically.
   */
  async accept(
    actorId: string,
    actorEmail: string,
    dto: AcceptInvitationDto,
  ): Promise<AcceptedInvitation> {
    const membership = await this.findPendingInvitation(dto.token);
    if (membership.user.email !== actorEmail.toLowerCase()) {
      throw new ForbiddenException(
        "This invitation was issued to a different email address",
      );
    }

    const now = new Date();
    await this.prisma.$transaction(async (tx) => {
      await this.membershipsRepository.update(
        membership.id,
        {
          status: MembershipStatus.ACTIVE,
          joinedAt: now,
          invitationAcceptedAt: now,
          invitationTokenHash: null,
          invitationExpiresAt: null,
          updatedBy: actorId,
        },
        tx,
      );
      await this.usersRepository.activate(membership.userId, tx);
    });

    const role = this.invitedRole(membership);
    await this.events.publish(
      domainEvent({
        name: DOMAIN_EVENTS.MEMBER_INVITATION_ACCEPTED,
        actorId,
        organizationId: membership.organizationId,
        targetType: "membership",
        targetId: membership.id,
        metadata: { roles: [role] },
      }),
    );

    return {
      membershipId: membership.id,
      organizationId: membership.organizationId,
      organizationName: membership.organization.name,
      role,
    };
  }

  async list(
    organizationId: string,
    query: ListMembersQueryDto,
  ): Promise<Paginated<PublicMember>> {
    const [total, items] =
      await this.membershipsRepository.findManyInOrganization(organizationId, {
        ...(query.status !== undefined ? { status: query.status } : {}),
        ...(query.search !== undefined ? { search: query.search } : {}),
        skip: (query.page - 1) * query.pageSize,
        take: query.pageSize,
      });
    return {
      items: items.map((member) => this.toPublicMember(member)),
      total,
      page: query.page,
      pageSize: query.pageSize,
      totalPages: Math.max(1, Math.ceil(total / query.pageSize)),
    };
  }

  /**
   * Replaces the complete role set of a membership (ADR-0007).
   * Atomically validated and applied: every role must be
   * ORGANIZATION-scoped, the set must keep at least one role, and the
   * change must not orphan the organization without an active
   * Hospital Admin.
   */
  async setRoles(
    organizationId: string,
    membershipId: string,
    dto: SetMemberRolesDto,
    actorId: string,
  ): Promise<PublicMember> {
    const membership = await this.requireMembership(
      organizationId,
      membershipId,
    );
    if (membership.userId === actorId) {
      throw new ForbiddenException("You cannot change your own roles");
    }

    const roleIds: string[] = [];
    for (const roleKey of dto.roles) {
      const role =
        await this.membershipsRepository.findOrganizationRoleByKey(roleKey);
      if (!role) {
        // Unknown keys and SYSTEM-scope roles alike — never disclose which.
        throw new UnprocessableEntityException(
          "Role cannot be assigned within an organization",
        );
      }
      roleIds.push(role.id);
    }

    const currentRoles = this.roleKeys(membership);
    const nextRoles = [...dto.roles].sort();
    await this.assertNotLastAdministrator(
      membership,
      !nextRoles.includes(ROLE_KEYS.HOSPITAL_ADMIN),
    );

    await this.prisma.$transaction(async (tx) => {
      await this.membershipsRepository.replaceRoles(membership.id, roleIds, tx);
      await this.membershipsRepository.update(
        membership.id,
        { updatedBy: actorId },
        tx,
      );
    });

    await this.events.publish(
      domainEvent({
        name: DOMAIN_EVENTS.MEMBER_ROLES_CHANGED,
        actorId,
        organizationId,
        targetType: "membership",
        targetId: membership.id,
        metadata: {
          added: nextRoles.filter((key) => !currentRoles.includes(key)),
          removed: currentRoles.filter((key) => !nextRoles.includes(key)),
          roles: nextRoles,
        },
      }),
    );

    const updated = await this.requireMembership(organizationId, membershipId);
    return this.toPublicMember(updated);
  }

  async deactivate(
    organizationId: string,
    membershipId: string,
    actorId: string,
  ): Promise<PublicMember> {
    const membership = await this.requireMembership(
      organizationId,
      membershipId,
    );
    if (membership.userId === actorId) {
      throw new ForbiddenException("You cannot suspend your own membership");
    }
    if (membership.status !== MembershipStatus.ACTIVE) {
      throw new ConflictException("Only active memberships can be suspended");
    }
    await this.assertNotLastAdministrator(membership);
    await this.membershipsRepository.update(membership.id, {
      status: MembershipStatus.SUSPENDED,
      updatedBy: actorId,
    });
    await this.events.publish(
      domainEvent({
        name: DOMAIN_EVENTS.MEMBER_DEACTIVATED,
        actorId,
        organizationId,
        targetType: "membership",
        targetId: membership.id,
        metadata: { roles: this.roleKeys(membership) },
      }),
    );
    const updated = await this.requireMembership(organizationId, membershipId);
    return this.toPublicMember(updated);
  }

  async reactivate(
    organizationId: string,
    membershipId: string,
    actorId: string,
  ): Promise<PublicMember> {
    const membership = await this.requireMembership(
      organizationId,
      membershipId,
    );
    if (membership.status !== MembershipStatus.SUSPENDED) {
      throw new ConflictException(
        "Only suspended memberships can be reactivated",
      );
    }
    await this.membershipsRepository.update(membership.id, {
      status: MembershipStatus.ACTIVE,
      updatedBy: actorId,
    });
    await this.events.publish(
      domainEvent({
        name: DOMAIN_EVENTS.MEMBER_REACTIVATED,
        actorId,
        organizationId,
        targetType: "membership",
        targetId: membership.id,
        metadata: { roles: this.roleKeys(membership) },
      }),
    );
    const updated = await this.requireMembership(organizationId, membershipId);
    return this.toPublicMember(updated);
  }

  async remove(
    organizationId: string,
    membershipId: string,
    actorId: string,
  ): Promise<void> {
    const membership = await this.requireMembership(
      organizationId,
      membershipId,
    );
    if (membership.userId === actorId) {
      throw new ForbiddenException("You cannot remove your own membership");
    }
    await this.assertNotLastAdministrator(membership);
    await this.membershipsRepository.softRemove(membership.id, actorId);
    await this.events.publish(
      domainEvent({
        name: DOMAIN_EVENTS.MEMBER_REMOVED,
        actorId,
        organizationId,
        targetType: "membership",
        targetId: membership.id,
        metadata: { roles: this.roleKeys(membership) },
      }),
    );
  }

  /** Validates the token and the pending, unexpired state of an invitation. */
  private async findPendingInvitation(token: string): Promise<MemberRecord> {
    const membership =
      await this.membershipsRepository.findByInvitationTokenHash(
        this.hashToken(token),
      );
    if (!membership) {
      // Uniform 404 — token probing must not distinguish states.
      throw new NotFoundException("Invalid invitation token");
    }
    if (membership.status !== MembershipStatus.INVITED) {
      throw new ConflictException("Invitation has already been used");
    }
    if (
      !membership.invitationExpiresAt ||
      membership.invitationExpiresAt < new Date()
    ) {
      throw new GoneException("Invitation has expired");
    }
    return membership;
  }

  private async requireMembership(
    organizationId: string,
    membershipId: string,
  ): Promise<MemberRecord> {
    const membership = await this.membershipsRepository.findByIdInOrganization(
      organizationId,
      membershipId,
    );
    if (!membership) {
      throw new NotFoundException("Member not found");
    }
    return membership;
  }

  /**
   * An organization must never lose its last active Hospital Admin —
   * whether by suspension, removal, or by stripping the role from the
   * only membership that still holds it (ADR-0007).
   */
  private async assertNotLastAdministrator(
    membership: MemberRecord,
    losesAdminRole = true,
  ): Promise<void> {
    const holdsAdminRole = this.roleKeys(membership).includes(
      ROLE_KEYS.HOSPITAL_ADMIN,
    );
    if (!holdsAdminRole || membership.status !== "ACTIVE" || !losesAdminRole) {
      return;
    }
    const administrators =
      await this.membershipsRepository.countActiveMembershipsWithRole(
        membership.organizationId,
        ROLE_KEYS.HOSPITAL_ADMIN,
      );
    if (administrators <= 1) {
      throw new ConflictException(
        "Cannot remove the last active hospital administrator of the organization",
      );
    }
  }

  /** Invitations always carry exactly one initial role. */
  private invitedRole(membership: MemberRecord): RoleKey {
    const role = this.roleKeys(membership)[0];
    if (role === undefined) {
      throw new NotFoundException("Invalid invitation token");
    }
    return role;
  }

  private roleKeys(membership: MemberRecord): RoleKey[] {
    return membership.roles.map((entry) => entry.role.key as RoleKey).sort();
  }

  private hashToken(token: string): string {
    return createHash("sha256").update(token).digest("hex");
  }

  private invitationExpiry(): Date {
    const ttlHours = this.config.get("INVITATION_TTL_HOURS", { infer: true });
    return new Date(Date.now() + ttlHours * 60 * 60 * 1000);
  }

  private toPublicMember(membership: MemberRecord): PublicMember {
    return {
      membershipId: membership.id,
      userId: membership.userId,
      email: membership.user.email,
      firstName: membership.user.firstName,
      lastName: membership.user.lastName,
      avatarUrl: membership.user.avatarUrl,
      roles: this.roleKeys(membership),
      status: membership.status,
      invitedBy: membership.invitedBy,
      joinedAt: membership.joinedAt?.toISOString() ?? null,
      invitationAcceptedAt:
        membership.invitationAcceptedAt?.toISOString() ?? null,
      createdAt: membership.createdAt.toISOString(),
    };
  }
}
