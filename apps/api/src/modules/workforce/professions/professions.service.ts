import {
  ConflictException,
  Inject,
  Injectable,
  NotFoundException,
} from "@nestjs/common";
import { Prisma } from "@prisma/client";
import type { PublicProfession } from "@hwp/types";

import {
  DOMAIN_EVENT_BUS,
  type DomainEventBus,
} from "../../../common/events/domain-event-bus";
import {
  DOMAIN_EVENTS,
  domainEvent,
} from "../../../common/events/domain-events";
import { PrismaService } from "../../../infrastructure/prisma/prisma.service";
import type { CreateProfessionDto } from "./dto/create-profession.dto";
import type { UpdateProfessionDto } from "./dto/update-profession.dto";
import {
  ProfessionsRepository,
  type ProfessionWithRelations,
} from "./professions.repository";

/**
 * Profession catalog business logic.
 *
 * Professions are data-driven — new professions and their default
 * credentials/skills never require a schema change or code deployment.
 * Configuration (requiresRegistration, requiresVerification,
 * defaultShiftDuration) is upserted atomically with the profession row.
 */
@Injectable()
export class ProfessionsService {
  constructor(
    private readonly professionsRepository: ProfessionsRepository,
    private readonly prisma: PrismaService,
    @Inject(DOMAIN_EVENT_BUS) private readonly events: DomainEventBus,
  ) {}

  async create(
    dto: CreateProfessionDto,
    actorId: string,
  ): Promise<PublicProfession> {
    const existing = await this.professionsRepository.findByKey(dto.key);
    if (existing) {
      throw new ConflictException("A profession with this key already exists");
    }

    try {
      const profession = await this.prisma.$transaction(async (tx) => {
        const created = await this.professionsRepository.create(
          {
            key: dto.key,
            name: dto.name,
            description: dto.description,
            createdBy: actorId,
          },
          tx,
        );
        await this.professionsRepository.upsertConfiguration(
          created.id,
          {
            requiresRegistration: dto.requiresRegistration ?? true,
            requiresVerification: dto.requiresVerification ?? true,
            defaultShiftDuration: dto.defaultShiftDuration ?? 480,
            actorId,
          },
          tx,
        );
        if (dto.defaultCredentialIds && dto.defaultCredentialIds.length > 0) {
          await this.professionsRepository.syncDefaultCredentials(
            created.id,
            dto.defaultCredentialIds,
            tx,
          );
        }
        if (dto.defaultSkillIds && dto.defaultSkillIds.length > 0) {
          await this.professionsRepository.syncDefaultSkills(
            created.id,
            dto.defaultSkillIds,
            tx,
          );
        }
        return created;
      });

      await this.events.publish(
        domainEvent({
          name: DOMAIN_EVENTS.PROFESSION_CREATED,
          actorId,
          organizationId: null,
          targetType: "profession",
          targetId: profession.id,
          metadata: { key: profession.key },
        }),
      );

      const full = await this.professionsRepository.findById(profession.id);
      return this.toPublic(full!);
    } catch (error) {
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === "P2002"
      ) {
        throw new ConflictException(
          "A profession with this key already exists",
        );
      }
      throw error;
    }
  }

  async findAll(): Promise<PublicProfession[]> {
    const professions = await this.professionsRepository.findAll();
    return professions.map((p) => this.toPublic(p));
  }

  async findById(id: string): Promise<PublicProfession> {
    const profession = await this.professionsRepository.findById(id);
    if (!profession) {
      throw new NotFoundException("Profession not found");
    }
    return this.toPublic(profession);
  }

  async update(
    id: string,
    dto: UpdateProfessionDto,
    actorId: string,
  ): Promise<PublicProfession> {
    const existing = await this.professionsRepository.findById(id);
    if (!existing) {
      throw new NotFoundException("Profession not found");
    }

    await this.prisma.$transaction(async (tx) => {
      await this.professionsRepository.update(
        id,
        {
          name: dto.name,
          description: dto.description,
          isActive: dto.isActive,
          updatedBy: actorId,
        },
        tx,
      );
      const configUpdate: {
        requiresRegistration: boolean;
        requiresVerification: boolean;
        defaultShiftDuration: number;
        actorId: string;
      } = {
        requiresRegistration:
          dto.requiresRegistration ??
          existing.configuration?.requiresRegistration ??
          true,
        requiresVerification:
          dto.requiresVerification ??
          existing.configuration?.requiresVerification ??
          true,
        defaultShiftDuration:
          dto.defaultShiftDuration ??
          existing.configuration?.defaultShiftDuration ??
          480,
        actorId,
      };
      await this.professionsRepository.upsertConfiguration(
        id,
        configUpdate,
        tx,
      );
      if (dto.defaultCredentialIds !== undefined) {
        await this.professionsRepository.syncDefaultCredentials(
          id,
          dto.defaultCredentialIds,
          tx,
        );
      }
      if (dto.defaultSkillIds !== undefined) {
        await this.professionsRepository.syncDefaultSkills(
          id,
          dto.defaultSkillIds,
          tx,
        );
      }
    });

    await this.events.publish(
      domainEvent({
        name: DOMAIN_EVENTS.PROFESSION_UPDATED,
        actorId,
        organizationId: null,
        targetType: "profession",
        targetId: id,
        metadata: { changedFields: Object.keys(dto) },
      }),
    );

    const updated = await this.professionsRepository.findById(id);
    return this.toPublic(updated!);
  }

  async remove(id: string, actorId: string): Promise<void> {
    const profession = await this.professionsRepository.findById(id);
    if (!profession) {
      throw new NotFoundException("Profession not found");
    }
    await this.professionsRepository.softRemove(id, actorId);
  }

  toPublic(profession: ProfessionWithRelations): PublicProfession {
    return {
      id: profession.id,
      key: profession.key,
      name: profession.name,
      description: profession.description,
      isActive: profession.isActive,
      configuration: profession.configuration
        ? {
            professionId: profession.configuration.professionId,
            requiresRegistration: profession.configuration.requiresRegistration,
            requiresVerification: profession.configuration.requiresVerification,
            defaultShiftDuration: profession.configuration.defaultShiftDuration,
          }
        : null,
      defaultCredentialIds: profession.defaultCredentials.map(
        (dc) => dc.credentialId,
      ),
      defaultSkillIds: profession.defaultSkills.map((ds) => ds.skillId),
      createdAt: profession.createdAt.toISOString(),
      updatedAt: profession.updatedAt.toISOString(),
    };
  }
}
