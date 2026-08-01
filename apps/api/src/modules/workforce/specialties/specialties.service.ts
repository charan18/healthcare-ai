import {
  ConflictException,
  Inject,
  Injectable,
  NotFoundException,
} from "@nestjs/common";
import { Prisma } from "@prisma/client";
import type { PublicSpecialty } from "@hwp/types";

import {
  DOMAIN_EVENT_BUS,
  type DomainEventBus,
} from "../../../common/events/domain-event-bus";
import {
  DOMAIN_EVENTS,
  domainEvent,
} from "../../../common/events/domain-events";
import type { CreateSpecialtyDto } from "./dto/create-specialty.dto";
import type { UpdateSpecialtyDto } from "./dto/update-specialty.dto";
import { SpecialtiesRepository } from "./specialties.repository";

/**
 * Specialty catalog business logic.
 * Specialties are global catalog items shared across professions.
 */
@Injectable()
export class SpecialtiesService {
  constructor(
    private readonly specialtiesRepository: SpecialtiesRepository,
    @Inject(DOMAIN_EVENT_BUS) private readonly events: DomainEventBus,
  ) {}

  async create(
    dto: CreateSpecialtyDto,
    actorId: string,
  ): Promise<PublicSpecialty> {
    const existing = await this.specialtiesRepository.findByKey(dto.key);
    if (existing) {
      throw new ConflictException("A specialty with this key already exists");
    }
    try {
      const specialty = await this.specialtiesRepository.create({
        key: dto.key,
        name: dto.name,
        description: dto.description,
        createdBy: actorId,
      });
      await this.events.publish(
        domainEvent({
          name: DOMAIN_EVENTS.SPECIALTY_CREATED,
          actorId,
          organizationId: null,
          targetType: "specialty",
          targetId: specialty.id,
          metadata: { key: specialty.key },
        }),
      );
      return this.toPublic(specialty);
    } catch (error) {
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === "P2002"
      ) {
        throw new ConflictException("A specialty with this key already exists");
      }
      throw error;
    }
  }

  async findAll(): Promise<PublicSpecialty[]> {
    const specialties = await this.specialtiesRepository.findAll();
    return specialties.map((s) => this.toPublic(s));
  }

  async findById(id: string): Promise<PublicSpecialty> {
    const specialty = await this.specialtiesRepository.findById(id);
    if (!specialty) {
      throw new NotFoundException("Specialty not found");
    }
    return this.toPublic(specialty);
  }

  async update(
    id: string,
    dto: UpdateSpecialtyDto,
    actorId: string,
  ): Promise<PublicSpecialty> {
    const existing = await this.specialtiesRepository.findById(id);
    if (!existing) {
      throw new NotFoundException("Specialty not found");
    }
    const updated = await this.specialtiesRepository.update(id, {
      name: dto.name,
      description: dto.description,
      isActive: dto.isActive,
      updatedBy: actorId,
    });
    await this.events.publish(
      domainEvent({
        name: DOMAIN_EVENTS.SPECIALTY_UPDATED,
        actorId,
        organizationId: null,
        targetType: "specialty",
        targetId: id,
        metadata: { changedFields: Object.keys(dto) },
      }),
    );
    return this.toPublic(updated);
  }

  async remove(id: string, actorId: string): Promise<void> {
    const existing = await this.specialtiesRepository.findById(id);
    if (!existing) {
      throw new NotFoundException("Specialty not found");
    }
    await this.specialtiesRepository.softRemove(id, actorId);
  }

  private toPublic(specialty: {
    id: string;
    key: string;
    name: string;
    description: string | null;
    isActive: boolean;
    createdAt: Date;
    updatedAt: Date;
  }): PublicSpecialty {
    return {
      id: specialty.id,
      key: specialty.key,
      name: specialty.name,
      description: specialty.description,
      isActive: specialty.isActive,
      createdAt: specialty.createdAt.toISOString(),
      updatedAt: specialty.updatedAt.toISOString(),
    };
  }
}
