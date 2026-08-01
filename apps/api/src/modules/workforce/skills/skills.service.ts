import {
  ConflictException,
  Injectable,
  NotFoundException,
} from "@nestjs/common";
import { Prisma } from "@prisma/client";
import type { PublicSkill } from "@hwp/types";

import type { CreateSkillDto } from "./dto/create-skill.dto";
import type { UpdateSkillDto } from "./dto/update-skill.dto";
import { SkillsRepository } from "./skills.repository";

/**
 * Skill catalog business logic.
 * Skills are global catalog items — not scoped to an organization.
 */
@Injectable()
export class SkillsService {
  constructor(private readonly skillsRepository: SkillsRepository) {}

  async create(dto: CreateSkillDto, actorId: string): Promise<PublicSkill> {
    const existing = await this.skillsRepository.findByKey(dto.key);
    if (existing) {
      throw new ConflictException("A skill with this key already exists");
    }
    try {
      const skill = await this.skillsRepository.create({
        key: dto.key,
        name: dto.name,
        description: dto.description,
        category: dto.category,
        createdBy: actorId,
      });
      return this.toPublic(skill);
    } catch (error) {
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === "P2002"
      ) {
        throw new ConflictException("A skill with this key already exists");
      }
      throw error;
    }
  }

  async findAll(): Promise<PublicSkill[]> {
    const skills = await this.skillsRepository.findAll();
    return skills.map((s) => this.toPublic(s));
  }

  async findById(id: string): Promise<PublicSkill> {
    const skill = await this.skillsRepository.findById(id);
    if (!skill) {
      throw new NotFoundException("Skill not found");
    }
    return this.toPublic(skill);
  }

  async update(
    id: string,
    dto: UpdateSkillDto,
    actorId: string,
  ): Promise<PublicSkill> {
    const existing = await this.skillsRepository.findById(id);
    if (!existing) {
      throw new NotFoundException("Skill not found");
    }
    const updated = await this.skillsRepository.update(id, {
      name: dto.name,
      description: dto.description,
      category: dto.category,
      isActive: dto.isActive,
      updatedBy: actorId,
    });
    return this.toPublic(updated);
  }

  async remove(id: string, actorId: string): Promise<void> {
    const existing = await this.skillsRepository.findById(id);
    if (!existing) {
      throw new NotFoundException("Skill not found");
    }
    await this.skillsRepository.softRemove(id, actorId);
  }

  toPublic(skill: {
    id: string;
    key: string;
    name: string;
    description: string | null;
    category: string | null;
    isActive: boolean;
    createdAt: Date;
    updatedAt: Date;
  }): PublicSkill {
    return {
      id: skill.id,
      key: skill.key,
      name: skill.name,
      description: skill.description,
      category: skill.category,
      isActive: skill.isActive,
      createdAt: skill.createdAt.toISOString(),
      updatedAt: skill.updatedAt.toISOString(),
    };
  }
}
