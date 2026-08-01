import { Injectable } from "@nestjs/common";
import type { Prisma, ProfessionalSkill, Skill } from "@prisma/client";

import { PrismaService } from "../../../infrastructure/prisma/prisma.service";

export type ProfessionalSkillWithSkill = ProfessionalSkill & { skill: Skill };

/** Database access for professional skill attachments. No business logic. */
@Injectable()
export class ProfessionalSkillsRepository {
  constructor(private readonly prisma: PrismaService) {}

  async create(
    data: {
      professionalId: string;
      skillId: string;
      createdBy?: string;
    },
    tx?: Prisma.TransactionClient,
  ): Promise<ProfessionalSkillWithSkill> {
    const client = tx ?? this.prisma;
    return client.professionalSkill.create({
      data: {
        professionalId: data.professionalId,
        skillId: data.skillId,
        createdBy: data.createdBy ?? null,
      },
      include: { skill: true },
    });
  }

  async findAllForProfessional(
    professionalId: string,
  ): Promise<ProfessionalSkillWithSkill[]> {
    return this.prisma.professionalSkill.findMany({
      where: { professionalId, deletedAt: null },
      include: { skill: true },
      orderBy: { createdAt: "desc" },
    });
  }

  async findById(
    id: string,
    professionalId: string,
  ): Promise<ProfessionalSkillWithSkill | null> {
    return this.prisma.professionalSkill.findFirst({
      where: { id, professionalId, deletedAt: null },
      include: { skill: true },
    });
  }

  async findBySkill(
    professionalId: string,
    skillId: string,
  ): Promise<ProfessionalSkill | null> {
    return this.prisma.professionalSkill.findFirst({
      where: { professionalId, skillId, deletedAt: null },
    });
  }

  async softRemove(id: string, _updatedBy: string): Promise<void> {
    await this.prisma.professionalSkill.update({
      where: { id },
      data: { deletedAt: new Date() },
    });
  }
}
