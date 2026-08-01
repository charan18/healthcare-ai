import {
  ConflictException,
  ForbiddenException,
  Inject,
  Injectable,
  NotFoundException,
} from "@nestjs/common";
import { Prisma } from "@prisma/client";
import type {
  Paginated,
  PublicHealthcareProfessional,
  PublicHealthcareProfessionalDetail,
} from "@hwp/types";

import {
  DOMAIN_EVENT_BUS,
  type DomainEventBus,
} from "../../../common/events/domain-event-bus";
import {
  DOMAIN_EVENTS,
  domainEvent,
} from "../../../common/events/domain-events";
import type { CreateHealthcareProfessionalDto } from "./dto/create-healthcare-professional.dto";
import type { SearchHealthcareProfessionalsQueryDto } from "./dto/search-healthcare-professionals-query.dto";
import type { UpdateHealthcareProfessionalDto } from "./dto/update-healthcare-professional.dto";
import {
  ProfessionalsRepository,
  type ProfessionalSummary,
  type ProfessionalWithRelations,
} from "./professionals.repository";

/**
 * Healthcare professional profile business logic.
 *
 * Org isolation: organizationId always comes from the resolved
 * CurrentOrganization context — never from client input.
 *
 * Self-service rule: workforce.self allows a professional to mutate
 * only the profile where userId === actorId. workforce.update bypasses
 * this check.
 */
@Injectable()
export class ProfessionalsService {
  constructor(
    private readonly professionalsRepository: ProfessionalsRepository,
    @Inject(DOMAIN_EVENT_BUS) private readonly events: DomainEventBus,
  ) {}

  async create(
    organizationId: string,
    dto: CreateHealthcareProfessionalDto,
    actorId: string,
  ): Promise<PublicHealthcareProfessional> {
    const existing = await this.professionalsRepository.findByUserAndOrg(
      dto.userId,
      organizationId,
    );
    if (existing) {
      throw new ConflictException(
        "A healthcare professional profile already exists for this user in this organization",
      );
    }

    try {
      const professional = await this.professionalsRepository.create({
        userId: dto.userId,
        organizationId,
        professionId: dto.professionId,
        specialtyId: dto.specialtyId,
        employmentType: dto.employmentType,
        experienceYears: dto.experienceYears,
        bio: dto.bio,
        profilePhoto: dto.profilePhoto,
        createdBy: actorId,
      });

      await this.events.publish(
        domainEvent({
          name: DOMAIN_EVENTS.HEALTHCARE_PROFESSIONAL_CREATED,
          actorId,
          organizationId,
          targetType: "healthcare_professional",
          targetId: professional.id,
          metadata: { userId: dto.userId, professionId: dto.professionId },
        }),
      );

      const full = await this.professionalsRepository.findById(
        professional.id,
        organizationId,
      );
      return this.toPublicSummary(full!);
    } catch (error) {
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === "P2002"
      ) {
        throw new ConflictException(
          "A healthcare professional profile already exists for this user in this organization",
        );
      }
      throw error;
    }
  }

  async search(
    organizationId: string,
    query: SearchHealthcareProfessionalsQueryDto,
  ): Promise<Paginated<PublicHealthcareProfessional>> {
    const page = query.page ?? 1;
    const pageSize = query.pageSize ?? 20;
    const [total, items] = await this.professionalsRepository.findManyPaginated(
      {
        organizationId,
        skip: (page - 1) * pageSize,
        take: pageSize,
        search: query.search,
        professionId: query.professionId,
        specialtyId: query.specialtyId,
        employmentType: query.employmentType,
        verificationStatus: query.verificationStatus,
        registrationStatus: query.registrationStatus,
        availabilityStatus: query.availabilityStatus,
        status: query.status,
        minExperienceYears: query.minExperienceYears,
        maxExperienceYears: query.maxExperienceYears,
        skillIds: query.skillIds,
      },
    );
    return {
      items: items.map((p) => this.toPublicFromSummary(p)),
      total,
      page,
      pageSize,
      totalPages: Math.max(1, Math.ceil(total / pageSize)),
    };
  }

  async getDetail(
    id: string,
    organizationId: string,
  ): Promise<PublicHealthcareProfessionalDetail> {
    const professional = await this.professionalsRepository.findById(
      id,
      organizationId,
    );
    if (!professional) {
      throw new NotFoundException("Healthcare professional not found");
    }
    return this.toPublicDetail(professional);
  }

  async update(
    id: string,
    organizationId: string,
    dto: UpdateHealthcareProfessionalDto,
    actorId: string,
    canUpdateAny: boolean,
  ): Promise<PublicHealthcareProfessional> {
    const professional = await this.professionalsRepository.findById(
      id,
      organizationId,
    );
    if (!professional) {
      throw new NotFoundException("Healthcare professional not found");
    }
    if (!canUpdateAny && professional.userId !== actorId) {
      throw new ForbiddenException(
        "You can only update your own professional profile",
      );
    }

    await this.professionalsRepository.update(id, {
      professionId: dto.professionId,
      specialtyId: dto.specialtyId,
      employmentType: dto.employmentType,
      experienceYears: dto.experienceYears,
      bio: dto.bio,
      profilePhoto: dto.profilePhoto,
      status: dto.status,
      updatedBy: actorId,
    });

    await this.events.publish(
      domainEvent({
        name: DOMAIN_EVENTS.HEALTHCARE_PROFESSIONAL_UPDATED,
        actorId,
        organizationId,
        targetType: "healthcare_professional",
        targetId: id,
        metadata: { changedFields: Object.keys(dto) },
      }),
    );

    const updated = await this.professionalsRepository.findById(
      id,
      organizationId,
    );
    return this.toPublicSummary(updated!);
  }

  async remove(
    id: string,
    organizationId: string,
    actorId: string,
  ): Promise<PublicHealthcareProfessional> {
    const professional = await this.professionalsRepository.findById(
      id,
      organizationId,
    );
    if (!professional) {
      throw new NotFoundException("Healthcare professional not found");
    }
    const summary = this.toPublicSummary(professional);
    await this.professionalsRepository.softRemove(id, actorId);
    await this.events.publish(
      domainEvent({
        name: DOMAIN_EVENTS.HEALTHCARE_PROFESSIONAL_DELETED,
        actorId,
        organizationId,
        targetType: "healthcare_professional",
        targetId: id,
        metadata: {},
      }),
    );
    return summary;
  }

  /** Ensures the professional exists in the organization; throws 404 otherwise. */
  async assertExists(id: string, organizationId: string): Promise<void> {
    const professional = await this.professionalsRepository.findById(
      id,
      organizationId,
    );
    if (!professional) {
      throw new NotFoundException("Healthcare professional not found");
    }
  }

  private toPublicSummary(
    professional: ProfessionalWithRelations,
  ): PublicHealthcareProfessional {
    return {
      id: professional.id,
      userId: professional.userId,
      organizationId: professional.organizationId,
      email: professional.user.email,
      firstName: professional.user.firstName,
      lastName: professional.user.lastName,
      avatarUrl: professional.user.avatarUrl,
      professionId: professional.professionId,
      professionKey: professional.profession.key,
      professionName: professional.profession.name,
      specialtyId: professional.specialtyId,
      specialtyKey: professional.specialty?.key ?? null,
      specialtyName: professional.specialty?.name ?? null,
      employmentType: professional.employmentType,
      experienceYears: professional.experienceYears,
      bio: professional.bio,
      profilePhoto: professional.profilePhoto,
      verificationStatus: professional.verificationStatus,
      status: professional.status,
      availabilityStatus: professional.availability?.status ?? null,
      credentialCount: professional.credentials.filter((c) => !c.deletedAt)
        .length,
      skillCount: professional.skills.filter((s) => !s.deletedAt).length,
      registrationCount: professional.registrations.filter((r) => !r.deletedAt)
        .length,
      createdAt: professional.createdAt.toISOString(),
      updatedAt: professional.updatedAt.toISOString(),
    };
  }

  private toPublicFromSummary(
    professional: ProfessionalSummary,
  ): PublicHealthcareProfessional {
    return {
      id: professional.id,
      userId: professional.userId,
      organizationId: professional.organizationId,
      email: professional.user.email,
      firstName: professional.user.firstName,
      lastName: professional.user.lastName,
      avatarUrl: professional.user.avatarUrl,
      professionId: professional.professionId,
      professionKey: professional.profession.key,
      professionName: professional.profession.name,
      specialtyId: professional.specialtyId,
      specialtyKey: professional.specialty?.key ?? null,
      specialtyName: professional.specialty?.name ?? null,
      employmentType: professional.employmentType,
      experienceYears: professional.experienceYears,
      bio: professional.bio,
      profilePhoto: professional.profilePhoto,
      verificationStatus: professional.verificationStatus,
      status: professional.status,
      availabilityStatus: professional.availability?.status ?? null,
      credentialCount: professional._count.credentials,
      skillCount: professional._count.skills,
      registrationCount: professional._count.registrations,
      createdAt: professional.createdAt.toISOString(),
      updatedAt: professional.updatedAt.toISOString(),
    };
  }

  toPublicDetail(
    professional: ProfessionalWithRelations,
  ): PublicHealthcareProfessionalDetail {
    return {
      ...this.toPublicSummary(professional),
      registrations: professional.registrations.map((r) => ({
        id: r.id,
        professionalId: r.professionalId,
        authorityId: r.authorityId,
        authorityName: "",
        registrationNumber: r.registrationNumber,
        issueDate: r.issueDate.toISOString(),
        expiryDate: r.expiryDate?.toISOString() ?? null,
        verificationStatus: r.verificationStatus,
        verifiedAt: r.verifiedAt?.toISOString() ?? null,
        verifiedBy: r.verifiedBy,
        createdAt: r.createdAt.toISOString(),
        updatedAt: r.updatedAt.toISOString(),
      })),
      credentials: professional.credentials.map((pc) => ({
        id: pc.id,
        professionalId: pc.professionalId,
        credentialId: pc.credentialId,
        credentialKey: pc.credential.key,
        credentialName: pc.credential.name,
        issuedAt: pc.issuedAt?.toISOString() ?? null,
        expiresAt: pc.expiresAt?.toISOString() ?? null,
        verificationStatus: pc.verificationStatus,
        createdAt: pc.createdAt.toISOString(),
      })),
      skills: professional.skills.map((ps) => ({
        id: ps.id,
        professionalId: ps.professionalId,
        skillId: ps.skillId,
        skillKey: ps.skill.key,
        skillName: ps.skill.name,
        createdAt: ps.createdAt.toISOString(),
      })),
      documents: professional.documents.map((d) => ({
        id: d.id,
        professionalId: d.professionalId,
        organizationId: d.organizationId,
        documentType: d.documentType,
        name: d.name,
        storageKey: d.storageKey,
        mimeType: d.mimeType,
        sizeBytes: d.sizeBytes,
        verificationStatus: d.verificationStatus,
        createdAt: d.createdAt.toISOString(),
        updatedAt: d.updatedAt.toISOString(),
      })),
      availability: professional.availability
        ? {
            id: professional.availability.id,
            professionalId: professional.availability.professionalId,
            status: professional.availability.status,
            preferredShift: professional.availability.preferredShift,
            preferredDays: professional.availability.preferredDays as number[],
            maximumWeeklyHours: professional.availability.maximumWeeklyHours,
            minimumNoticeHours: professional.availability.minimumNoticeHours,
            notes: professional.availability.notes,
            updatedAt: professional.availability.updatedAt.toISOString(),
          }
        : null,
    };
  }
}
