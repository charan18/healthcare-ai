import {
  ConflictException,
  ForbiddenException,
  Inject,
  Injectable,
  NotFoundException,
  UnprocessableEntityException,
} from "@nestjs/common";
import { Prisma } from "@prisma/client";
import type { PublicRegistration } from "@hwp/types";

import {
  DOMAIN_EVENT_BUS,
  type DomainEventBus,
} from "../../../common/events/domain-event-bus";
import {
  DOMAIN_EVENTS,
  domainEvent,
} from "../../../common/events/domain-events";
import { ProfessionalsRepository } from "../professionals/professionals.repository";
import type { CreateRegistrationDto } from "./dto/create-registration.dto";
import type { UpdateRegistrationDto } from "./dto/update-registration.dto";
import {
  RegistrationsRepository,
  type RegistrationWithAuthority,
} from "./registrations.repository";

/**
 * Professional registration business logic.
 *
 * Business rules enforced:
 * - Registration numbers are unique within the issuing authority.
 * - Expired registrations cannot be moved to VERIFIED.
 * - Verification (approve/reject) requires workforce.verify.
 * - Submit (DRAFT → SUBMITTED) requires workforce.self (own) or
 *   workforce.verify or workforce.update.
 */
@Injectable()
export class RegistrationsService {
  constructor(
    private readonly registrationsRepository: RegistrationsRepository,
    private readonly professionalsRepository: ProfessionalsRepository,
    @Inject(DOMAIN_EVENT_BUS) private readonly events: DomainEventBus,
  ) {}

  private async assertProfessionalInOrg(
    professionalId: string,
    organizationId: string,
  ): Promise<void> {
    const professional = await this.professionalsRepository.findById(
      professionalId,
      organizationId,
    );
    if (!professional) {
      throw new NotFoundException("Healthcare professional not found");
    }
  }

  async create(
    professionalId: string,
    organizationId: string,
    dto: CreateRegistrationDto,
    actorId: string,
    canUpdateAny: boolean,
  ): Promise<PublicRegistration> {
    await this.assertProfessionalInOrg(professionalId, organizationId);

    if (!canUpdateAny) {
      const professional = await this.professionalsRepository.findById(
        professionalId,
        organizationId,
      );
      if (professional?.userId !== actorId) {
        throw new ForbiddenException(
          "You can only manage your own registrations",
        );
      }
    }

    const existing =
      await this.registrationsRepository.findByAuthorityAndNumber(
        dto.authorityId,
        dto.registrationNumber,
      );
    if (existing) {
      throw new ConflictException(
        "This registration number is already registered with this authority",
      );
    }

    try {
      const registration = await this.registrationsRepository.create({
        professionalId,
        authorityId: dto.authorityId,
        registrationNumber: dto.registrationNumber,
        issueDate: new Date(dto.issueDate),
        expiryDate: dto.expiryDate ? new Date(dto.expiryDate) : undefined,
        createdBy: actorId,
      });

      await this.events.publish(
        domainEvent({
          name: DOMAIN_EVENTS.REGISTRATION_ADDED,
          actorId,
          organizationId,
          targetType: "professional_registration",
          targetId: registration.id,
          metadata: { professionalId, authorityId: dto.authorityId },
        }),
      );

      return this.toPublic(registration);
    } catch (error) {
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === "P2002"
      ) {
        throw new ConflictException(
          "This registration number is already registered with this authority",
        );
      }
      throw error;
    }
  }

  async findAll(
    professionalId: string,
    organizationId: string,
  ): Promise<PublicRegistration[]> {
    await this.assertProfessionalInOrg(professionalId, organizationId);
    const registrations =
      await this.registrationsRepository.findAllForProfessional(professionalId);
    return registrations.map((r) => this.toPublic(r));
  }

  async findOne(
    id: string,
    professionalId: string,
    organizationId: string,
  ): Promise<PublicRegistration> {
    await this.assertProfessionalInOrg(professionalId, organizationId);
    const registration = await this.registrationsRepository.findById(
      id,
      professionalId,
    );
    if (!registration) {
      throw new NotFoundException("Registration not found");
    }
    return this.toPublic(registration);
  }

  async update(
    id: string,
    professionalId: string,
    organizationId: string,
    dto: UpdateRegistrationDto,
    actorId: string,
    canUpdateAny: boolean,
  ): Promise<PublicRegistration> {
    await this.assertProfessionalInOrg(professionalId, organizationId);

    if (!canUpdateAny) {
      const professional = await this.professionalsRepository.findById(
        professionalId,
        organizationId,
      );
      if (professional?.userId !== actorId) {
        throw new ForbiddenException(
          "You can only manage your own registrations",
        );
      }
    }

    const registration = await this.registrationsRepository.findById(
      id,
      professionalId,
    );
    if (!registration) {
      throw new NotFoundException("Registration not found");
    }

    if (dto.registrationNumber !== undefined || dto.authorityId !== undefined) {
      const authorityId = dto.authorityId ?? registration.authorityId;
      const number = dto.registrationNumber ?? registration.registrationNumber;
      const conflict =
        await this.registrationsRepository.findByAuthorityAndNumber(
          authorityId,
          number,
          id,
        );
      if (conflict) {
        throw new ConflictException(
          "This registration number is already registered with this authority",
        );
      }
    }

    try {
      const updated = await this.registrationsRepository.update(id, {
        authorityId: dto.authorityId,
        registrationNumber: dto.registrationNumber,
        issueDate: dto.issueDate ? new Date(dto.issueDate) : undefined,
        expiryDate:
          dto.expiryDate !== undefined
            ? dto.expiryDate
              ? new Date(dto.expiryDate)
              : null
            : undefined,
        updatedBy: actorId,
      });

      await this.events.publish(
        domainEvent({
          name: DOMAIN_EVENTS.REGISTRATION_UPDATED,
          actorId,
          organizationId,
          targetType: "professional_registration",
          targetId: id,
          metadata: { changedFields: Object.keys(dto) },
        }),
      );

      return this.toPublic(updated);
    } catch (error) {
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === "P2002"
      ) {
        throw new ConflictException(
          "This registration number is already registered with this authority",
        );
      }
      throw error;
    }
  }

  async verify(
    id: string,
    professionalId: string,
    organizationId: string,
    action: "approve" | "reject",
    actorId: string,
    reason?: string,
  ): Promise<PublicRegistration> {
    await this.assertProfessionalInOrg(professionalId, organizationId);
    const registration = await this.registrationsRepository.findById(
      id,
      professionalId,
    );
    if (!registration) {
      throw new NotFoundException("Registration not found");
    }

    if (action === "approve") {
      if (registration.expiryDate && registration.expiryDate < new Date()) {
        throw new UnprocessableEntityException(
          "Expired registrations cannot be verified",
        );
      }
      const updated = await this.registrationsRepository.update(id, {
        verificationStatus: "VERIFIED",
        verifiedAt: new Date(),
        verifiedBy: actorId,
        updatedBy: actorId,
      });
      await this.events.publish(
        domainEvent({
          name: DOMAIN_EVENTS.REGISTRATION_VERIFIED,
          actorId,
          organizationId,
          targetType: "professional_registration",
          targetId: id,
          metadata: { action: "approved", professionalId },
        }),
      );
      return this.toPublic(updated);
    } else {
      const updated = await this.registrationsRepository.update(id, {
        verificationStatus: "REJECTED",
        updatedBy: actorId,
      });
      await this.events.publish(
        domainEvent({
          name: DOMAIN_EVENTS.REGISTRATION_VERIFIED,
          actorId,
          organizationId,
          targetType: "professional_registration",
          targetId: id,
          metadata: {
            action: "rejected",
            reason: reason ?? null,
            professionalId,
          },
        }),
      );
      return this.toPublic(updated);
    }
  }

  async remove(
    id: string,
    professionalId: string,
    organizationId: string,
    actorId: string,
    canUpdateAny: boolean,
  ): Promise<void> {
    await this.assertProfessionalInOrg(professionalId, organizationId);

    if (!canUpdateAny) {
      const professional = await this.professionalsRepository.findById(
        professionalId,
        organizationId,
      );
      if (professional?.userId !== actorId) {
        throw new ForbiddenException(
          "You can only manage your own registrations",
        );
      }
    }

    const registration = await this.registrationsRepository.findById(
      id,
      professionalId,
    );
    if (!registration) {
      throw new NotFoundException("Registration not found");
    }
    await this.registrationsRepository.softRemove(id, actorId);
  }

  private toPublic(
    registration: RegistrationWithAuthority,
  ): PublicRegistration {
    return {
      id: registration.id,
      professionalId: registration.professionalId,
      authorityId: registration.authorityId,
      authorityName: registration.authority.name,
      registrationNumber: registration.registrationNumber,
      issueDate: registration.issueDate.toISOString(),
      expiryDate: registration.expiryDate?.toISOString() ?? null,
      verificationStatus: registration.verificationStatus,
      verifiedAt: registration.verifiedAt?.toISOString() ?? null,
      verifiedBy: registration.verifiedBy,
      createdAt: registration.createdAt.toISOString(),
      updatedAt: registration.updatedAt.toISOString(),
    };
  }
}
