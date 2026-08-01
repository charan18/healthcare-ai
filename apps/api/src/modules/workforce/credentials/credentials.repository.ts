import { Injectable } from "@nestjs/common";
import type { Credential, Prisma } from "@prisma/client";

import { PrismaService } from "../../../infrastructure/prisma/prisma.service";

/** Database access for the credential catalog. No business logic. */
@Injectable()
export class CredentialsRepository {
  constructor(private readonly prisma: PrismaService) {}

  async create(
    data: {
      key: string;
      name: string;
      description?: string;
      category?: string;
      createdBy?: string;
    },
    tx?: Prisma.TransactionClient,
  ): Promise<Credential> {
    const client = tx ?? this.prisma;
    return client.credential.create({
      data: {
        key: data.key,
        name: data.name,
        description: data.description ?? null,
        category: data.category ?? null,
        createdBy: data.createdBy ?? null,
        updatedBy: data.createdBy ?? null,
      },
    });
  }

  async findAll(): Promise<Credential[]> {
    return this.prisma.credential.findMany({
      where: { deletedAt: null },
      orderBy: { name: "asc" },
    });
  }

  async findById(id: string): Promise<Credential | null> {
    return this.prisma.credential.findFirst({ where: { id, deletedAt: null } });
  }

  async findByKey(key: string): Promise<Credential | null> {
    return this.prisma.credential.findFirst({
      where: { key, deletedAt: null },
    });
  }

  async findManyByIds(ids: string[]): Promise<Credential[]> {
    return this.prisma.credential.findMany({
      where: { id: { in: ids }, deletedAt: null },
    });
  }

  async update(
    id: string,
    data: {
      name?: string;
      description?: string | null;
      category?: string | null;
      isActive?: boolean;
      updatedBy?: string;
    },
  ): Promise<Credential> {
    return this.prisma.credential.update({
      where: { id },
      data: {
        ...(data.name !== undefined ? { name: data.name } : {}),
        ...(data.description !== undefined
          ? { description: data.description }
          : {}),
        ...(data.category !== undefined ? { category: data.category } : {}),
        ...(data.isActive !== undefined ? { isActive: data.isActive } : {}),
        updatedBy: data.updatedBy ?? null,
      },
    });
  }

  async softRemove(id: string, updatedBy: string): Promise<void> {
    await this.prisma.credential.update({
      where: { id },
      data: { deletedAt: new Date(), isActive: false, updatedBy },
    });
  }
}
