import { Injectable } from "@nestjs/common";
import type { Prisma, RegistrationAuthority } from "@prisma/client";

import { PrismaService } from "../../../infrastructure/prisma/prisma.service";

/** Database access for the registration authority catalog. No business logic. */
@Injectable()
export class RegistrationAuthoritiesRepository {
  constructor(private readonly prisma: PrismaService) {}

  async create(
    data: {
      key: string;
      name: string;
      countryCode?: string;
      description?: string;
      createdBy?: string;
    },
    tx?: Prisma.TransactionClient,
  ): Promise<RegistrationAuthority> {
    const client = tx ?? this.prisma;
    return client.registrationAuthority.create({
      data: {
        key: data.key,
        name: data.name,
        countryCode: data.countryCode ?? null,
        description: data.description ?? null,
        createdBy: data.createdBy ?? null,
        updatedBy: data.createdBy ?? null,
      },
    });
  }

  async findAll(): Promise<RegistrationAuthority[]> {
    return this.prisma.registrationAuthority.findMany({
      where: { deletedAt: null },
      orderBy: { name: "asc" },
    });
  }

  async findById(id: string): Promise<RegistrationAuthority | null> {
    return this.prisma.registrationAuthority.findFirst({
      where: { id, deletedAt: null },
    });
  }

  async findByKey(key: string): Promise<RegistrationAuthority | null> {
    return this.prisma.registrationAuthority.findFirst({
      where: { key, deletedAt: null },
    });
  }

  async update(
    id: string,
    data: {
      name?: string;
      countryCode?: string | null;
      description?: string | null;
      isActive?: boolean;
      updatedBy?: string;
    },
  ): Promise<RegistrationAuthority> {
    return this.prisma.registrationAuthority.update({
      where: { id },
      data: {
        ...(data.name !== undefined ? { name: data.name } : {}),
        ...(data.countryCode !== undefined
          ? { countryCode: data.countryCode }
          : {}),
        ...(data.description !== undefined
          ? { description: data.description }
          : {}),
        ...(data.isActive !== undefined ? { isActive: data.isActive } : {}),
        updatedBy: data.updatedBy ?? null,
      },
    });
  }

  async softRemove(id: string, updatedBy: string): Promise<void> {
    await this.prisma.registrationAuthority.update({
      where: { id },
      data: { deletedAt: new Date(), isActive: false, updatedBy },
    });
  }
}
