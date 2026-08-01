import {
  ForbiddenException,
  Inject,
  Injectable,
  NotFoundException,
} from "@nestjs/common";
import type { PublicAvailability } from "@hwp/types";
import type { Availability } from "@prisma/client";

import {
  DOMAIN_EVENT_BUS,
  type DomainEventBus,
} from "../../../common/events/domain-event-bus";
import {
  DOMAIN_EVENTS,
  domainEvent,
} from "../../../common/events/domain-events";
import { ProfessionalsRepository } from "../professionals/professionals.repository";
import { AvailabilityRepository } from "./availability.repository";
import type { UpsertAvailabilityDto } from "./dto/upsert-availability.dto";

/**
 * Availability business logic.
 *
 * Self-service rule: workforce.self can only upsert availability for the
 * professional where userId === actorId. workforce.update bypasses this.
 */
@Injectable()
export class AvailabilityService {
  constructor(
    private readonly availabilityRepository: AvailabilityRepository,
    private readonly professionalsRepository: ProfessionalsRepository,
    @Inject(DOMAIN_EVENT_BUS) private readonly events: DomainEventBus,
  ) {}

  async get(
    professionalId: string,
    organizationId: string,
  ): Promise<PublicAvailability | null> {
    const professional = await this.professionalsRepository.findById(
      professionalId,
      organizationId,
    );
    if (!professional) {
      throw new NotFoundException("Healthcare professional not found");
    }
    const availability =
      await this.availabilityRepository.findByProfessionalId(professionalId);
    return availability ? this.toPublic(availability) : null;
  }

  async upsert(
    professionalId: string,
    organizationId: string,
    dto: UpsertAvailabilityDto,
    actorId: string,
    canUpdateAny: boolean,
  ): Promise<PublicAvailability> {
    const professional = await this.professionalsRepository.findById(
      professionalId,
      organizationId,
    );
    if (!professional) {
      throw new NotFoundException("Healthcare professional not found");
    }
    if (!canUpdateAny && professional.userId !== actorId) {
      throw new ForbiddenException("You can only manage your own availability");
    }

    const availability = await this.availabilityRepository.upsert(
      professionalId,
      {
        status: dto.status,
        preferredShift: dto.preferredShift,
        preferredDays: dto.preferredDays,
        maximumWeeklyHours: dto.maximumWeeklyHours,
        minimumNoticeHours: dto.minimumNoticeHours,
        notes: dto.notes,
        updatedBy: actorId,
      },
    );

    await this.events.publish(
      domainEvent({
        name: DOMAIN_EVENTS.AVAILABILITY_UPDATED,
        actorId,
        organizationId,
        targetType: "availability",
        targetId: availability.id,
        metadata: { professionalId, status: dto.status },
      }),
    );

    return this.toPublic(availability);
  }

  private toPublic(availability: Availability): PublicAvailability {
    return {
      id: availability.id,
      professionalId: availability.professionalId,
      status: availability.status,
      preferredShift: availability.preferredShift,
      preferredDays: availability.preferredDays as number[],
      maximumWeeklyHours: availability.maximumWeeklyHours,
      minimumNoticeHours: availability.minimumNoticeHours,
      notes: availability.notes,
      updatedAt: availability.updatedAt.toISOString(),
    };
  }
}
