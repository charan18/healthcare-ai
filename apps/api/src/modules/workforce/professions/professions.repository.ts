import { Injectable } from "@nestjs/common";
import type {
  Credential,
  Profession,
  ProfessionConfiguration,
  ProfessionDefaultCredential,
  ProfessionDefaultSkill,
  Prisma,
  Skill,
} from "@prisma/client";

import { PrismaService } from "../../../infrastructure/prisma/prisma.service";

export type ProfessionWithRelations = Profession & {
  configuration: ProfessionConfiguration | null;
  defaultCredentials: (ProfessionDefaultCredential & {
    credential: Credential;
  })[];
  defaultSkills: (ProfessionDefaultSkill & { skill: Skill })[];
};

/** Database access for the profession catalog. No business logic. */
@Injectable()
export class ProfessionsRepository {
  constructor(private readonly prisma: PrismaService) {}

  private get include() {
    return {
      configuration: true,
      defaultCredentials: { include: { credential: true } },
      defaultSkills: { include: { skill: true } },
    } as const;
  }

  async create(
    data: {
      key: string;
      name: string;
      description?: string;
      createdBy?: string;
    },
    tx?: Prisma.TransactionClient,
  ): Promise<Profession> {
    const client = tx ?? this.prisma;
    return client.profession.create({
      data: {
        key: data.key,
        name: data.name,
        description: data.description ?? null,
        createdBy: data.createdBy ?? null,
        updatedBy: data.createdBy ?? null,
      },
    });
  }

  async upsertConfiguration(
    professionId: string,
    data: {
      requiresRegistration: boolean;
      requiresVerification: boolean;
      defaultShiftDuration: number;
      actorId?: string;
    },
    tx?: Prisma.TransactionClient,
  ): Promise<ProfessionConfiguration> {
    const client = tx ?? this.prisma;
    return client.professionConfiguration.upsert({
      where: { professionId },
      update: {
        requiresRegistration: data.requiresRegistration,
        requiresVerification: data.requiresVerification,
        defaultShiftDuration: data.defaultShiftDuration,
        updatedBy: data.actorId ?? null,
      },
      create: {
        professionId,
        requiresRegistration: data.requiresRegistration,
        requiresVerification: data.requiresVerification,
        defaultShiftDuration: data.defaultShiftDuration,
        createdBy: data.actorId ?? null,
        updatedBy: data.actorId ?? null,
      },
    });
  }

  async syncDefaultCredentials(
    professionId: string,
    credentialIds: string[],
    tx?: Prisma.TransactionClient,
  ): Promise<void> {
    const client = tx ?? this.prisma;
    await client.professionDefaultCredential.deleteMany({
      where: { professionId },
    });
    if (credentialIds.length > 0) {
      await client.professionDefaultCredential.createMany({
        data: credentialIds.map((credentialId) => ({
          professionId,
          credentialId,
        })),
        skipDuplicates: true,
      });
    }
  }

  async syncDefaultSkills(
    professionId: string,
    skillIds: string[],
    tx?: Prisma.TransactionClient,
  ): Promise<void> {
    const client = tx ?? this.prisma;
    await client.professionDefaultSkill.deleteMany({ where: { professionId } });
    if (skillIds.length > 0) {
      await client.professionDefaultSkill.createMany({
        data: skillIds.map((skillId) => ({ professionId, skillId })),
        skipDuplicates: true,
      });
    }
  }

  async findAll(): Promise<ProfessionWithRelations[]> {
    return this.prisma.profession.findMany({
      where: { deletedAt: null },
      include: this.include,
      orderBy: { name: "asc" },
    });
  }

  async findById(id: string): Promise<ProfessionWithRelations | null> {
    return this.prisma.profession.findFirst({
      where: { id, deletedAt: null },
      include: this.include,
    });
  }

  async findByKey(key: string): Promise<ProfessionWithRelations | null> {
    return this.prisma.profession.findFirst({
      where: { key, deletedAt: null },
      include: this.include,
    });
  }

  async update(
    id: string,
    data: {
      name?: string;
      description?: string | null;
      isActive?: boolean;
      updatedBy?: string;
    },
    tx?: Prisma.TransactionClient,
  ): Promise<Profession> {
    const client = tx ?? this.prisma;
    return client.profession.update({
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
    await this.prisma.profession.update({
      where: { id },
      data: { deletedAt: new Date(), isActive: false, updatedBy },
    });
  }
}
