import { Injectable } from "@nestjs/common";
import type {
  Organization,
  OrganizationSettings,
  Prisma,
} from "@prisma/client";

import { PrismaService } from "../../infrastructure/prisma/prisma.service";

/** Database access for organizations and their settings. No business logic. */
@Injectable()
export class OrganizationsRepository {
  constructor(private readonly prisma: PrismaService) {}

  async create(
    data: {
      name: string;
      slug: string;
      registrationNumber?: string;
      email?: string;
      phone?: string;
      address?: string;
      createdBy: string;
    },
    tx?: Prisma.TransactionClient,
  ): Promise<Organization> {
    const client = tx ?? this.prisma;
    return client.organization.create({
      data: {
        name: data.name,
        slug: data.slug,
        registrationNumber: data.registrationNumber ?? null,
        email: data.email?.toLowerCase() ?? null,
        phone: data.phone ?? null,
        address: data.address ?? null,
        createdBy: data.createdBy,
        updatedBy: data.createdBy,
      },
    });
  }

  /** Default settings row — created alongside every organization (ADR-0007). */
  async createSettings(
    organizationId: string,
    createdBy: string,
    tx?: Prisma.TransactionClient,
  ): Promise<OrganizationSettings> {
    const client = tx ?? this.prisma;
    return client.organizationSettings.create({
      data: { organizationId, createdBy, updatedBy: createdBy },
    });
  }

  async findSettings(
    organizationId: string,
  ): Promise<OrganizationSettings | null> {
    return this.prisma.organizationSettings.findFirst({
      where: { organizationId },
    });
  }

  async updateSettings(
    organizationId: string,
    data: {
      timezone?: string;
      currency?: string;
      weekStart?: number;
      shiftApprovalRequired?: boolean;
      notificationDefaults?: Record<string, unknown>;
      updatedBy: string;
    },
  ): Promise<OrganizationSettings> {
    return this.prisma.organizationSettings.update({
      where: { organizationId },
      data: {
        ...(data.timezone !== undefined ? { timezone: data.timezone } : {}),
        ...(data.currency !== undefined ? { currency: data.currency } : {}),
        ...(data.weekStart !== undefined ? { weekStart: data.weekStart } : {}),
        ...(data.shiftApprovalRequired !== undefined
          ? { shiftApprovalRequired: data.shiftApprovalRequired }
          : {}),
        ...(data.notificationDefaults !== undefined
          ? {
              notificationDefaults:
                data.notificationDefaults as Prisma.InputJsonValue,
            }
          : {}),
        updatedBy: data.updatedBy,
      },
    });
  }

  async findBySlug(slug: string): Promise<Organization | null> {
    return this.prisma.organization.findFirst({
      where: { slug, deletedAt: null },
    });
  }

  /** Active organization by id — system-context resolution and invites. */
  async findActiveById(id: string): Promise<Organization | null> {
    return this.prisma.organization.findFirst({
      where: { id, deletedAt: null, status: "ACTIVE" },
    });
  }

  async findById(id: string): Promise<Organization | null> {
    return this.prisma.organization.findFirst({
      where: { id, deletedAt: null },
    });
  }

  /** Organizations the given user actively belongs to (org switcher). */
  async findManyForUser(userId: string): Promise<Organization[]> {
    const memberships = await this.prisma.membership.findMany({
      where: { userId, deletedAt: null, status: "ACTIVE" },
      select: { organization: true },
      orderBy: { joinedAt: "asc" },
    });
    return memberships
      .map((membership) => membership.organization)
      .filter((organization) => organization.deletedAt === null);
  }

  /** Platform-wide listing (SYSTEM-scope access only). */
  async findManyPaginated(params: {
    skip: number;
    take: number;
    search?: string;
  }): Promise<[number, Organization[]]> {
    const where: Prisma.OrganizationWhereInput = {
      deletedAt: null,
      ...(params.search !== undefined
        ? {
            OR: [
              { name: { contains: params.search, mode: "insensitive" } },
              { slug: { contains: params.search, mode: "insensitive" } },
              {
                registrationNumber: {
                  contains: params.search,
                  mode: "insensitive",
                },
              },
            ],
          }
        : {}),
    };
    return this.prisma.$transaction([
      this.prisma.organization.count({ where }),
      this.prisma.organization.findMany({
        where,
        orderBy: { createdAt: "desc" },
        skip: params.skip,
        take: params.take,
      }),
    ]);
  }

  async update(
    id: string,
    data: {
      name?: string;
      registrationNumber?: string;
      email?: string;
      phone?: string;
      address?: string;
      updatedBy: string;
    },
  ): Promise<Organization> {
    return this.prisma.organization.update({
      where: { id },
      data: {
        ...(data.name !== undefined ? { name: data.name } : {}),
        ...(data.registrationNumber !== undefined
          ? { registrationNumber: data.registrationNumber }
          : {}),
        ...(data.email !== undefined
          ? { email: data.email.toLowerCase() }
          : {}),
        ...(data.phone !== undefined ? { phone: data.phone } : {}),
        ...(data.address !== undefined ? { address: data.address } : {}),
        updatedBy: data.updatedBy,
      },
    });
  }

  /** Soft delete — memberships remain but resolve to no context. */
  async softRemove(id: string, updatedBy: string): Promise<void> {
    await this.prisma.organization.update({
      where: { id },
      data: { deletedAt: new Date(), status: "SUSPENDED", updatedBy },
    });
  }
}
