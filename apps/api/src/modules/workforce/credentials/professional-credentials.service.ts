import {
  ConflictException,
  ForbiddenException,
  Inject,
  Injectable,
  NotFoundException,
} from "@nestjs/common";
import { Prisma } from "@prisma/client";
import type { PublicProfessionalCredential } from "@hwp/types";

import {
  DOMAIN_EVENT_BUS,
  type DomainEventBus,
} from "../../../common/events/domain-event-bus";
import {
  DOMAIN_EVENTS,
  domainEvent,
} from "../../../common/events/domain-events";
import { ProfessionalsRepository } from "../professionals/professionals.repository";
import type { AddProfessionalCredentialDto } from "./dto/add-professional-credential.dto";
import {
  ProfessionalCredentialsRepository,
  type ProfessionalCredentialWithCredential,
} from "./professional-credentials.repository";

/**
 * Professional credential attachment business logic.
 * Enforces the self-service rule: workforce.self can only manage own credentials.
 */
@Injectable()
export class ProfessionalCredentialsService {
  constructor(
    private readonly professionalCredentialsRepository: ProfessionalCredentialsRepository,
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
      throw new ForbiddenException("You can only manage your own credentials");
    }
  }

  async add(
    professionalId: string,
    organizationId: string,
    dto: AddProfessionalCredentialDto,
    actorId: string,
    canUpdateAny: boolean,
  ): Promise<PublicProfessionalCredential> {
    await this.assertOwnerOrAdmin(
      professionalId,
      organizationId,
      actorId,
      canUpdateAny,
    );

    const existing =
      await this.professionalCredentialsRepository.findByCredential(
        professionalId,
        dto.credentialId,
      );
    if (existing) {
      throw new ConflictException(
        "This credential is already attached to the professional",
      );
    }

    try {
      const pc = await this.professionalCredentialsRepository.create({
        professionalId,
        credentialId: dto.credentialId,
        issuedAt: dto.issuedAt ? new Date(dto.issuedAt) : undefined,
        expiresAt: dto.expiresAt ? new Date(dto.expiresAt) : undefined,
        createdBy: actorId,
      });

      await this.events.publish(
        domainEvent({
          name: DOMAIN_EVENTS.CREDENTIAL_ADDED,
          actorId,
          organizationId,
          targetType: "professional_credential",
          targetId: pc.id,
          metadata: { professionalId, credentialId: dto.credentialId },
        }),
      );

      return this.toPublic(pc);
    } catch (error) {
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === "P2002"
      ) {
        throw new ConflictException(
          "This credential is already attached to the professional",
        );
      }
      throw error;
    }
  }

  async findAll(
    professionalId: string,
    organizationId: string,
  ): Promise<PublicProfessionalCredential[]> {
    const professional = await this.professionalsRepository.findById(
      professionalId,
      organizationId,
    );
    if (!professional) {
      throw new NotFoundException("Healthcare professional not found");
    }
    const credentials =
      await this.professionalCredentialsRepository.findAllForProfessional(
        professionalId,
      );
    return credentials.map((pc) => this.toPublic(pc));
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
    const pc = await this.professionalCredentialsRepository.findById(
      id,
      professionalId,
    );
    if (!pc) {
      throw new NotFoundException("Professional credential not found");
    }
    await this.professionalCredentialsRepository.softRemove(id, actorId);
    await this.events.publish(
      domainEvent({
        name: DOMAIN_EVENTS.CREDENTIAL_REMOVED,
        actorId,
        organizationId,
        targetType: "professional_credential",
        targetId: id,
        metadata: { professionalId, credentialId: pc.credentialId },
      }),
    );
  }

  private toPublic(
    pc: ProfessionalCredentialWithCredential,
  ): PublicProfessionalCredential {
    return {
      id: pc.id,
      professionalId: pc.professionalId,
      credentialId: pc.credentialId,
      credentialKey: pc.credential.key,
      credentialName: pc.credential.name,
      issuedAt: pc.issuedAt?.toISOString() ?? null,
      expiresAt: pc.expiresAt?.toISOString() ?? null,
      verificationStatus: pc.verificationStatus,
      createdAt: pc.createdAt.toISOString(),
    };
  }
}
