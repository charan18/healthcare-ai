import {
  ForbiddenException,
  Inject,
  Injectable,
  NotFoundException,
  UnprocessableEntityException,
} from "@nestjs/common";
import type { PublicHealthcareProfessionalDetail } from "@hwp/types";

import {
  DOMAIN_EVENT_BUS,
  type DomainEventBus,
} from "../../../common/events/domain-event-bus";
import {
  DOMAIN_EVENTS,
  domainEvent,
} from "../../../common/events/domain-events";
import {
  ProfessionalsRepository,
  type ProfessionalWithRelations,
} from "../professionals/professionals.repository";
import { ProfessionalsService } from "../professionals/professionals.service";

/**
 * Workforce verification state machine.
 *
 * State transitions:
 *   DRAFT → SUBMITTED (submit — requires workforce.self OR workforce.verify OR workforce.update)
 *   SUBMITTED / UNDER_REVIEW → VERIFIED (approve — requires workforce.verify)
 *   SUBMITTED / UNDER_REVIEW → REJECTED (reject — requires workforce.verify)
 *   REJECTED → SUBMITTED (re-submit — requires workforce.self OR workforce.verify OR workforce.update)
 */
@Injectable()
export class VerificationService {
  constructor(
    private readonly professionalsRepository: ProfessionalsRepository,
    private readonly professionalsService: ProfessionalsService,
    @Inject(DOMAIN_EVENT_BUS) private readonly events: DomainEventBus,
  ) {}

  private async getProfessionalOrThrow(
    professionalId: string,
    organizationId: string,
  ): Promise<ProfessionalWithRelations> {
    const professional = await this.professionalsRepository.findById(
      professionalId,
      organizationId,
    );
    if (!professional) {
      throw new NotFoundException("Healthcare professional not found");
    }
    return professional;
  }

  async submit(
    professionalId: string,
    organizationId: string,
    actorId: string,
    canVerifyOrUpdateAny: boolean,
  ): Promise<PublicHealthcareProfessionalDetail> {
    const professional = await this.getProfessionalOrThrow(
      professionalId,
      organizationId,
    );

    if (!canVerifyOrUpdateAny && professional.userId !== actorId) {
      throw new ForbiddenException(
        "You can only submit verification for your own profile",
      );
    }

    if (
      professional.verificationStatus !== "DRAFT" &&
      professional.verificationStatus !== "REJECTED"
    ) {
      throw new UnprocessableEntityException(
        `Cannot submit from status ${professional.verificationStatus}`,
      );
    }

    await this.professionalsRepository.update(professionalId, {
      verificationStatus: "SUBMITTED",
      updatedBy: actorId,
    });

    await this.events.publish(
      domainEvent({
        name: DOMAIN_EVENTS.VERIFICATION_SUBMITTED,
        actorId,
        organizationId,
        targetType: "healthcare_professional",
        targetId: professionalId,
        metadata: {},
      }),
    );

    const updated = await this.professionalsRepository.findById(
      professionalId,
      organizationId,
    );
    return this.professionalsService.toPublicDetail(updated!);
  }

  async approve(
    professionalId: string,
    organizationId: string,
    actorId: string,
  ): Promise<PublicHealthcareProfessionalDetail> {
    const professional = await this.getProfessionalOrThrow(
      professionalId,
      organizationId,
    );

    if (
      professional.verificationStatus !== "SUBMITTED" &&
      professional.verificationStatus !== "UNDER_REVIEW"
    ) {
      throw new UnprocessableEntityException(
        `Cannot approve from status ${professional.verificationStatus}`,
      );
    }

    await this.professionalsRepository.update(professionalId, {
      verificationStatus: "VERIFIED",
      updatedBy: actorId,
    });

    await this.events.publish(
      domainEvent({
        name: DOMAIN_EVENTS.VERIFICATION_APPROVED,
        actorId,
        organizationId,
        targetType: "healthcare_professional",
        targetId: professionalId,
        metadata: {},
      }),
    );

    const updated = await this.professionalsRepository.findById(
      professionalId,
      organizationId,
    );
    return this.professionalsService.toPublicDetail(updated!);
  }

  async reject(
    professionalId: string,
    organizationId: string,
    actorId: string,
    reason: string,
  ): Promise<PublicHealthcareProfessionalDetail> {
    const professional = await this.getProfessionalOrThrow(
      professionalId,
      organizationId,
    );

    if (
      professional.verificationStatus !== "SUBMITTED" &&
      professional.verificationStatus !== "UNDER_REVIEW"
    ) {
      throw new UnprocessableEntityException(
        `Cannot reject from status ${professional.verificationStatus}`,
      );
    }

    await this.professionalsRepository.update(professionalId, {
      verificationStatus: "REJECTED",
      updatedBy: actorId,
    });

    await this.events.publish(
      domainEvent({
        name: DOMAIN_EVENTS.VERIFICATION_REJECTED,
        actorId,
        organizationId,
        targetType: "healthcare_professional",
        targetId: professionalId,
        metadata: { reason },
      }),
    );

    const updated = await this.professionalsRepository.findById(
      professionalId,
      organizationId,
    );
    return this.professionalsService.toPublicDetail(updated!);
  }
}
