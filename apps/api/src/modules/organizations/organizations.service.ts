import {
  ConflictException,
  ForbiddenException,
  Inject,
  Injectable,
  InternalServerErrorException,
  NotFoundException,
  UnprocessableEntityException,
} from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import {
  MembershipStatus,
  Prisma,
  type Organization,
  type OrganizationSettings,
} from "@prisma/client";
import type {
  Paginated,
  PublicOrganization,
  PublicOrganizationSettings,
} from "@hwp/types";
import { ROLE_KEYS } from "@hwp/types";

import {
  DOMAIN_EVENT_BUS,
  type DomainEventBus,
} from "../../common/events/domain-event-bus";
import { DOMAIN_EVENTS, domainEvent } from "../../common/events/domain-events";
import type { Environment } from "../../config/env.validation";
import { PrismaService } from "../../infrastructure/prisma/prisma.service";
import { MembershipsRepository } from "../memberships/memberships.repository";
import type { CreateOrganizationDto } from "./dto/create-organization.dto";
import type { ListOrganizationsQueryDto } from "./dto/list-organizations-query.dto";
import type { UpdateOrganizationDto } from "./dto/update-organization.dto";
import type { UpdateOrganizationSettingsDto } from "./dto/update-organization-settings.dto";
import { OrganizationsRepository } from "./organizations.repository";

/**
 * Organization business logic (ADR-0006, settings & founding policy per
 * ADR-0007).
 *
 * Tenant isolation is structural: organization-targeted operations only
 * ever run after the OrganizationContextGuard has validated the
 * caller's membership (or SYSTEM-scope access) for that exact
 * organization — organization ids from the client are never trusted.
 *
 * Founding policy: with ALLOW_SELF_SERVICE_ORGANIZATIONS=true any
 * authenticated user may found an organization and becomes its first
 * Hospital Admin. With the flag disabled, only SYSTEM-scope users may
 * create organizations (platform provisioning) and no automatic
 * membership is granted — an administrator is invited afterwards.
 */
@Injectable()
export class OrganizationsService {
  constructor(
    private readonly organizationsRepository: OrganizationsRepository,
    private readonly membershipsRepository: MembershipsRepository,
    private readonly prisma: PrismaService,
    private readonly config: ConfigService<Environment, true>,
    @Inject(DOMAIN_EVENT_BUS) private readonly events: DomainEventBus,
  ) {}

  /**
   * Creates an organization with its default settings row — atomically.
   * In self-service mode the creator additionally becomes the first
   * HOSPITAL_ADMIN member (same transaction).
   */
  async create(
    dto: CreateOrganizationDto,
    actorId: string,
    hasSystemAccess: boolean,
  ): Promise<PublicOrganization> {
    const selfService = this.config.get("ALLOW_SELF_SERVICE_ORGANIZATIONS", {
      infer: true,
    });
    if (!selfService && !hasSystemAccess) {
      // Same status as any other authorization failure — the flag's
      // state is not something callers need to probe precisely.
      throw new ForbiddenException(
        "Self-service organization creation is disabled",
      );
    }

    const existing = await this.organizationsRepository.findBySlug(dto.slug);
    if (existing) {
      throw new ConflictException(
        "An organization with this slug already exists",
      );
    }

    // Platform provisioning (flag off + system access) creates the
    // organization without a founder membership.
    const withFounderMembership = selfService;
    let adminRoleId: string | null = null;
    if (withFounderMembership) {
      const adminRole =
        await this.membershipsRepository.findOrganizationRoleByKey(
          ROLE_KEYS.HOSPITAL_ADMIN,
        );
      if (!adminRole) {
        // Seed misconfiguration must fail loudly — never create a
        // memberless organization in self-service mode.
        throw new InternalServerErrorException(
          "Organization roles are not seeded",
        );
      }
      adminRoleId = adminRole.id;
    }

    try {
      const organization = await this.prisma.$transaction(async (tx) => {
        const created = await this.organizationsRepository.create(
          {
            name: dto.name,
            slug: dto.slug,
            ...(dto.registrationNumber !== undefined
              ? { registrationNumber: dto.registrationNumber }
              : {}),
            ...(dto.email !== undefined ? { email: dto.email } : {}),
            ...(dto.phone !== undefined ? { phone: dto.phone } : {}),
            ...(dto.address !== undefined ? { address: dto.address } : {}),
            createdBy: actorId,
          },
          tx,
        );
        await this.organizationsRepository.createSettings(
          created.id,
          actorId,
          tx,
        );
        if (adminRoleId !== null) {
          await this.membershipsRepository.create(
            {
              userId: actorId,
              organizationId: created.id,
              roleIds: [adminRoleId],
              status: MembershipStatus.ACTIVE,
              joinedAt: new Date(),
            },
            tx,
          );
        }
        return created;
      });

      await this.events.publish(
        domainEvent({
          name: DOMAIN_EVENTS.ORGANIZATION_CREATED,
          actorId,
          organizationId: organization.id,
          targetType: "organization",
          targetId: organization.id,
          metadata: {
            slug: organization.slug,
            founderMembership: withFounderMembership,
          },
        }),
      );
      return this.toPublicOrganization(organization);
    } catch (error) {
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === "P2002"
      ) {
        throw new ConflictException(
          "An organization with this slug already exists",
        );
      }
      throw error;
    }
  }

  /** Every organization the caller actively belongs to (org switcher). */
  async listMine(userId: string): Promise<PublicOrganization[]> {
    const organizations =
      await this.organizationsRepository.findManyForUser(userId);
    return organizations.map((organization) =>
      this.toPublicOrganization(organization),
    );
  }

  /** Platform-wide directory — SYSTEM-scope access only (enforced upstream). */
  async listAll(
    query: ListOrganizationsQueryDto,
  ): Promise<Paginated<PublicOrganization>> {
    const [total, items] = await this.organizationsRepository.findManyPaginated(
      {
        skip: (query.page - 1) * query.pageSize,
        take: query.pageSize,
        ...(query.search !== undefined ? { search: query.search } : {}),
      },
    );
    return {
      items: items.map((organization) =>
        this.toPublicOrganization(organization),
      ),
      total,
      page: query.page,
      pageSize: query.pageSize,
      totalPages: Math.max(1, Math.ceil(total / query.pageSize)),
    };
  }

  async getById(id: string): Promise<PublicOrganization> {
    const organization = await this.organizationsRepository.findById(id);
    if (!organization) {
      throw new NotFoundException("Organization not found");
    }
    return this.toPublicOrganization(organization);
  }

  async update(
    id: string,
    dto: UpdateOrganizationDto,
    actorId: string,
  ): Promise<PublicOrganization> {
    const organization = await this.organizationsRepository.findById(id);
    if (!organization) {
      throw new NotFoundException("Organization not found");
    }
    const updated = await this.organizationsRepository.update(id, {
      ...(dto.name !== undefined ? { name: dto.name } : {}),
      ...(dto.registrationNumber !== undefined
        ? { registrationNumber: dto.registrationNumber }
        : {}),
      ...(dto.email !== undefined ? { email: dto.email } : {}),
      ...(dto.phone !== undefined ? { phone: dto.phone } : {}),
      ...(dto.address !== undefined ? { address: dto.address } : {}),
      updatedBy: actorId,
    });
    await this.events.publish(
      domainEvent({
        name: DOMAIN_EVENTS.ORGANIZATION_UPDATED,
        actorId,
        organizationId: id,
        targetType: "organization",
        targetId: id,
        metadata: { changedFields: Object.keys(dto) },
      }),
    );
    return this.toPublicOrganization(updated);
  }

  /** Soft delete (platform only — `organization.delete` permission). */
  async remove(id: string, actorId: string): Promise<void> {
    const organization = await this.organizationsRepository.findById(id);
    if (!organization) {
      throw new NotFoundException("Organization not found");
    }
    await this.organizationsRepository.softRemove(id, actorId);
    await this.events.publish(
      domainEvent({
        name: DOMAIN_EVENTS.ORGANIZATION_DEACTIVATED,
        actorId,
        organizationId: id,
        targetType: "organization",
        targetId: id,
        metadata: { slug: organization.slug },
      }),
    );
  }

  /** Operational configuration of the organization (ADR-0007). */
  async getSettings(
    organizationId: string,
  ): Promise<PublicOrganizationSettings> {
    const settings =
      await this.organizationsRepository.findSettings(organizationId);
    if (!settings) {
      // Every organization receives a settings row at creation (and the
      // migration backfilled existing ones) — a miss is data corruption.
      throw new NotFoundException("Organization settings not found");
    }
    return this.toPublicOrganizationSettings(settings);
  }

  async updateSettings(
    organizationId: string,
    dto: UpdateOrganizationSettingsDto,
    actorId: string,
  ): Promise<PublicOrganizationSettings> {
    if (dto.timezone !== undefined) {
      this.assertValidTimezone(dto.timezone);
    }
    const existing =
      await this.organizationsRepository.findSettings(organizationId);
    if (!existing) {
      throw new NotFoundException("Organization settings not found");
    }
    const updated = await this.organizationsRepository.updateSettings(
      organizationId,
      {
        ...(dto.timezone !== undefined ? { timezone: dto.timezone } : {}),
        ...(dto.currency !== undefined ? { currency: dto.currency } : {}),
        ...(dto.weekStart !== undefined ? { weekStart: dto.weekStart } : {}),
        ...(dto.shiftApprovalRequired !== undefined
          ? { shiftApprovalRequired: dto.shiftApprovalRequired }
          : {}),
        ...(dto.notificationDefaults !== undefined
          ? { notificationDefaults: dto.notificationDefaults }
          : {}),
        updatedBy: actorId,
      },
    );
    await this.events.publish(
      domainEvent({
        name: DOMAIN_EVENTS.ORGANIZATION_SETTINGS_UPDATED,
        actorId,
        organizationId,
        targetType: "organization",
        targetId: organizationId,
        metadata: { changedFields: Object.keys(dto) },
      }),
    );
    return this.toPublicOrganizationSettings(updated);
  }

  /** IANA timezone validation — invalid names must never reach the database. */
  private assertValidTimezone(timezone: string): void {
    try {
      new Intl.DateTimeFormat("en-US", { timeZone: timezone });
    } catch {
      throw new UnprocessableEntityException("Unknown IANA timezone");
    }
  }

  private toPublicOrganization(organization: Organization): PublicOrganization {
    return {
      id: organization.id,
      name: organization.name,
      slug: organization.slug,
      registrationNumber: organization.registrationNumber,
      email: organization.email,
      phone: organization.phone,
      address: organization.address,
      status: organization.status,
      createdAt: organization.createdAt.toISOString(),
      updatedAt: organization.updatedAt.toISOString(),
    };
  }

  private toPublicOrganizationSettings(
    settings: OrganizationSettings,
  ): PublicOrganizationSettings {
    return {
      organizationId: settings.organizationId,
      timezone: settings.timezone,
      currency: settings.currency,
      weekStart: settings.weekStart,
      shiftApprovalRequired: settings.shiftApprovalRequired,
      notificationDefaults: settings.notificationDefaults as Record<
        string,
        unknown
      >,
      createdAt: settings.createdAt.toISOString(),
      updatedAt: settings.updatedAt.toISOString(),
    };
  }
}
