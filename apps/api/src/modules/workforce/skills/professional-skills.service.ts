import {
  ConflictException,
  ForbiddenException,
  Inject,
  Injectable,
  NotFoundException,
} from "@nestjs/common";
import { Prisma } from "@prisma/client";
import type { PublicProfessionalSkill } from "@hwp/types";

import {
  DOMAIN_EVENT_BUS,
  type DomainEventBus,
} from "../../../common/events/domain-event-bus";
import {
  DOMAIN_EVENTS,
  domainEvent,
} from "../../../common/events/domain-events";
import { ProfessionalsRepository } from "../professionals/professionals.repository";
import type { AddProfessionalSkillDto } from "./dto/add-professional-skill.dto";
import {
  ProfessionalSkillsRepository,
  type ProfessionalSkillWithSkill,
} from "./professional-skills.repository";

/**
 * Professional skill attachment business logic.
 * Enforces the self-service rule: workforce.self can only manage own skills.
 */
@Injectable()
export class ProfessionalSkillsService {
  constructor(
    private readonly professionalSkillsRepository: ProfessionalSkillsRepository,
    private readonly professionalsRepository: ProfessionalsRepository,
    @Inject(DOMAIN_EVENT_BUS) private readonly events: DomainEventBus,
  ) {}

  private async assertOwnerOrAdmin(
    professionalId: string,
    organizationId: string,
    actorId: string,
    canUpdateAny: boolean,
  ): Promise<void> {
    const professional = await this.professionalsRepository.findById(
      professionalId,
      organizationId,
    );
    if (!professional) {
      throw new NotFoundException("Healthcare professional not found");
    }
    if (!canUpdateAny && professional.userId !== actorId) {
      throw new ForbiddenException("You can only manage your own skills");
    }
  }

  async add(
    professionalId: string,
    organizationId: string,
    dto: AddProfessionalSkillDto,
    actorId: string,
    canUpdateAny: boolean,
  ): Promise<PublicProfessionalSkill> {
    await this.assertOwnerOrAdmin(
      professionalId,
      organizationId,
      actorId,
      canUpdateAny,
    );

    const existing = await this.professionalSkillsRepository.findBySkill(
      professionalId,
      dto.skillId,
    );
    if (existing) {
      throw new ConflictException(
        "This skill is already attached to the professional",
      );
    }

    try {
      const ps = await this.professionalSkillsRepository.create({
        professionalId,
        skillId: dto.skillId,
        createdBy: actorId,
      });

      await this.events.publish(
        domainEvent({
          name: DOMAIN_EVENTS.SKILL_ADDED,
          actorId,
          organizationId,
          targetType: "professional_skill",
          targetId: ps.id,
          metadata: { professionalId, skillId: dto.skillId },
        }),
      );

      return this.toPublic(ps);
    } catch (error) {
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === "P2002"
      ) {
        throw new ConflictException(
          "This skill is already attached to the professional",
        );
      }
      throw error;
    }
  }

  async findAll(
    professionalId: string,
    organizationId: string,
  ): Promise<PublicProfessionalSkill[]> {
    const professional = await this.professionalsRepository.findById(
      professionalId,
      organizationId,
    );
    if (!professional) {
      throw new NotFoundException("Healthcare professional not found");
    }
    const skills =
      await this.professionalSkillsRepository.findAllForProfessional(
        professionalId,
      );
    return skills.map((ps) => this.toPublic(ps));
  }

  async remove(
    id: string,
    professionalId: string,
    organizationId: string,
    actorId: string,
    canUpdateAny: boolean,
  ): Promise<void> {
    await this.assertOwnerOrAdmin(
      professionalId,
      organizationId,
      actorId,
      canUpdateAny,
    );
    const ps = await this.professionalSkillsRepository.findById(
      id,
      professionalId,
    );
    if (!ps) {
      throw new NotFoundException("Professional skill not found");
    }
    await this.professionalSkillsRepository.softRemove(id, actorId);
    await this.events.publish(
      domainEvent({
        name: DOMAIN_EVENTS.SKILL_REMOVED,
        actorId,
        organizationId,
        targetType: "professional_skill",
        targetId: id,
        metadata: { professionalId, skillId: ps.skillId },
      }),
    );
  }

  private toPublic(ps: ProfessionalSkillWithSkill): PublicProfessionalSkill {
    return {
      id: ps.id,
      professionalId: ps.professionalId,
      skillId: ps.skillId,
      skillKey: ps.skill.key,
      skillName: ps.skill.name,
      createdAt: ps.createdAt.toISOString(),
    };
  }
}
