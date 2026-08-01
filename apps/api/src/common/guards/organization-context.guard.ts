import {
  BadRequestException,
  type CanActivate,
  type ExecutionContext,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from "@nestjs/common";
import { Reflector } from "@nestjs/core";
import type { Organization } from "@prisma/client";
import type { CurrentOrganization, PermissionKey, RoleKey } from "@hwp/types";

import {
  MembershipsRepository,
  type MembershipRecord,
} from "../../modules/memberships/memberships.repository";
import { OrganizationsRepository } from "../../modules/organizations/organizations.repository";
import { IS_PUBLIC_KEY } from "../decorators/public.decorator";
import type { AuthenticatedRequest } from "../types/authenticated-request";

/** Header through which clients select the active organization. */
export const ORGANIZATION_HEADER = "x-organization-id";

const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

interface OrganizationRequestParams {
  params?: Record<string, string | undefined>;
  headers: Record<string, string | string[] | undefined>;
}

/**
 * Resolves the organization context for every authenticated request
 * (ADR-0006):
 *
 *   Current User → Membership(s) → Organization Context
 *
 * Resolution order:
 *   1. `:orgId` route parameter and/or the `x-organization-id` header
 *      select the target organization. Both present + different → 403
 *      (unless SYSTEM-scope access, where the route parameter wins).
 *   2. Without an explicit target, a single active membership is used;
 *      with several, the earliest joined; with none, the context is
 *      `null` (only org-free endpoints such as the profile or
 *      invitation acceptance remain reachable).
 *
 * Isolation guarantees:
 *   - Membership is always re-validated against the database — an
 *     organization id from the client is never trusted on its own.
 *   - A uniform 403 answers every organization the caller cannot
 *     access, so probing cannot distinguish "does not exist" from
 *     "not a member".
 *   - Suspended memberships and suspended/deleted organizations yield
 *     no context.
 *   - SYSTEM-scope memberships (Role.scope) grant cross-organization
 *     context without hardcoded role checks.
 */
@Injectable()
export class OrganizationContextGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly membershipsRepository: MembershipsRepository,
    private readonly organizationsRepository: OrganizationsRepository,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const isPublic = this.reflector.getAllAndOverride<boolean>(IS_PUBLIC_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);
    if (isPublic) {
      return true;
    }

    const request = context
      .switchToHttp()
      .getRequest<AuthenticatedRequest & OrganizationRequestParams>();

    const records = await this.membershipsRepository.findForUser(
      request.currentUser.id,
    );
    const active = records.filter(
      (record) =>
        record.status === "ACTIVE" &&
        record.organization.status === "ACTIVE" &&
        record.organization.deletedAt === null,
    );
    const systemRecords = active.filter((record) =>
      record.roles.some((entry) => entry.role.scope === "SYSTEM"),
    );
    const systemRoles = this.uniqueRoleKeys(systemRecords);
    const systemPermissions = this.unionPermissions(systemRecords);
    const hasSystemAccess = systemRecords.length > 0;

    const headerOrgId = this.headerValue(request.headers[ORGANIZATION_HEADER]);
    if (headerOrgId !== null && !UUID_PATTERN.test(headerOrgId)) {
      throw new BadRequestException("Invalid organization identifier");
    }
    const paramOrgId = request.params?.orgId ?? null;

    if (
      headerOrgId !== null &&
      paramOrgId !== null &&
      headerOrgId !== paramOrgId
    ) {
      if (!hasSystemAccess) {
        throw new ForbiddenException(
          "Organization context does not match the route",
        );
      }
    }

    const targetOrgId = paramOrgId ?? headerOrgId;

    let organizationContext: CurrentOrganization | null;
    if (targetOrgId !== null) {
      organizationContext = await this.resolveTarget(
        targetOrgId,
        records,
        active,
        hasSystemAccess,
        systemRoles,
        systemPermissions,
      );
    } else {
      // Defensive ordering: earliest joined membership wins, regardless
      // of repository ordering guarantees.
      const fallback =
        [...active].sort(
          (a, b) => (a.joinedAt?.getTime() ?? 0) - (b.joinedAt?.getTime() ?? 0),
        )[0] ?? null;
      organizationContext =
        fallback === null
          ? null
          : this.buildContext(
              fallback,
              systemRoles,
              systemPermissions,
              hasSystemAccess,
            );
    }

    request.organizationContext = organizationContext;
    return true;
  }

  private async resolveTarget(
    targetOrgId: string,
    records: MembershipRecord[],
    active: MembershipRecord[],
    hasSystemAccess: boolean,
    systemRoles: RoleKey[],
    systemPermissions: PermissionKey[],
  ): Promise<CurrentOrganization> {
    const membership = active.find(
      (record) => record.organizationId === targetOrgId,
    );
    if (membership) {
      return this.buildContext(
        membership,
        systemRoles,
        systemPermissions,
        hasSystemAccess,
      );
    }

    const suspended = records.find(
      (record) =>
        record.organizationId === targetOrgId && record.status === "SUSPENDED",
    );
    if (suspended) {
      throw new ForbiddenException(
        "Your membership in this organization is suspended",
      );
    }

    if (hasSystemAccess) {
      const organization =
        await this.organizationsRepository.findActiveById(targetOrgId);
      if (!organization) {
        throw new NotFoundException("Organization not found");
      }
      return this.buildSystemContext(
        organization,
        systemRoles,
        systemPermissions,
      );
    }

    // Uniform 403 — never reveal whether the organization exists.
    throw new ForbiddenException(
      "You are not an active member of this organization",
    );
  }

  private buildContext(
    membership: MembershipRecord,
    systemRoles: RoleKey[],
    systemPermissions: PermissionKey[],
    hasSystemAccess: boolean,
  ): CurrentOrganization {
    const membershipRoles = this.uniqueRoleKeys([membership]);
    const membershipPermissions = this.unionPermissions([membership]);
    return {
      organizationId: membership.organization.id,
      organizationSlug: membership.organization.slug,
      organizationName: membership.organization.name,
      membershipId: membership.id,
      roles: this.dedupe([...membershipRoles, ...systemRoles]),
      permissions: this.dedupe([
        ...membershipPermissions,
        ...systemPermissions,
      ]),
      hasSystemAccess,
    };
  }

  /** Cross-organization context carried by SYSTEM-scope access (no membership). */
  private buildSystemContext(
    organization: Organization,
    systemRoles: RoleKey[],
    systemPermissions: PermissionKey[],
  ): CurrentOrganization {
    return {
      organizationId: organization.id,
      organizationSlug: organization.slug,
      organizationName: organization.name,
      membershipId: null,
      roles: systemRoles,
      permissions: systemPermissions,
      hasSystemAccess: true,
    };
  }

  private unionPermissions(records: MembershipRecord[]): PermissionKey[] {
    const keys = records.flatMap((record) =>
      record.roles.flatMap((entry) =>
        entry.role.rolePermissions
          .filter(
            (rp) => rp.deletedAt === null && rp.permission.deletedAt === null,
          )
          .map((rp) => rp.permission.key as PermissionKey),
      ),
    );
    return this.dedupe(keys);
  }

  private uniqueRoleKeys(records: MembershipRecord[]): RoleKey[] {
    return this.dedupe(
      records.flatMap((record) =>
        record.roles.map((entry) => entry.role.key as RoleKey),
      ),
    );
  }

  private dedupe<T>(values: T[]): T[] {
    return [...new Set(values)];
  }

  private headerValue(value: string | string[] | undefined): string | null {
    if (typeof value === "string" && value.trim().length > 0) {
      return value.trim();
    }
    return null;
  }
}
