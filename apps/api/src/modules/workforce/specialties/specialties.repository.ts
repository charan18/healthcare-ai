import { Injectable } from "@nestjs/common";
import type { Prisma, Specialty } from "@prisma/client";

import { PrismaService } from "../../../infrastructure/prisma/prisma.service";

/** Database access for the specialty catalog. No business logic. */
@Injectable()
export class SpecialtiesRepository {
  constructor(private readonly prisma: PrismaService) {}

  async create(
    data: {
      key: string;
      name: string;
      description?: string;
      createdBy?: string;
    },
    tx?: Prisma.TransactionClient,
  ): Promise<Specialty> {
    const client = tx ?? this.prisma;
    return client.specialty.create({
      data: {
        key: data.key,
        name: data.name,
        description: data.description ?? null,
        createdBy: data.createdBy ?? null,
        updatedBy: data.createdBy ?? null,
      },
    });
  }

  async findAll(): Promise<Specialty[]> {
    return this.prisma.specialty.findMany({
      where: { deletedAt: null },
      orderBy: { name: "asc" },
    });
  }

  async findById(id: string): Promise<Specialty | null> {
    return this.prisma.specialty.findFirst({ where: { id, deletedAt: null } });
  }

  async findByKey(key: string): Promise<Specialty | null> {
    return this.prisma.specialty.findFirst({ where: { key, deletedAt: null } });
  }

  async update(
    id: string,
    data: {
      name?: string;
      description?: string | null;
      isActive?: boolean;
      updatedBy?: string;
    },
  ): Promise<Specialty> {
    return this.prisma.specialty.update({
      where: { id },
      data: {
        ...(data.name !== undefined ? { name: data.name } : {}),
        ...(data.description !== undefined
          ? { description: data.description }
          : {}),
        ...(data.isActive !== undefined ? { isActive: data.isActive } : {}),
        updatedBy: data.updatedBy ?? null,
      },
    });
  }

  async softRemove(id: string, updatedBy: string): Promise<void> {
    await this.prisma.specialty.update({
      where: { id },
      data: { deletedAt: new Date(), isActive: false, updatedBy },
    });
  }
}
