import { Injectable } from "@nestjs/common";
import type {
  AvailabilityStatus,
  Credential,
  EmploymentType,
  HealthcareProfessional,
  Prisma,
  ProfessionalRegistration,
  ProfessionalSkill,
  ProfessionalCredential,
  ProfessionalStatus,
  Skill,
  Specialty,
  VerificationStatus,
  Document,
  Availability,
} from "@prisma/client";
import type { Profession } from "@prisma/client";

import { PrismaService } from "../../../infrastructure/prisma/prisma.service";

export type ProfessionalWithRelations = HealthcareProfessional & {
  profession: Profession;
  specialty: Specialty | null;
  registrations: ProfessionalRegistration[];
  credentials: (ProfessionalCredential & { credential: Credential })[];
  skills: (ProfessionalSkill & { skill: Skill })[];
  documents: Document[];
  availability: Availability | null;
  user: {
    email: string;
    firstName: string;
    lastName: string;
    avatarUrl: string | null;
  };
};

export type ProfessionalSummary = HealthcareProfessional & {
  profession: Profession;
  specialty: Specialty | null;
  user: {
    email: string;
    firstName: string;
    lastName: string;
    avatarUrl: string | null;
  };
  _count: {
    credentials: number;
    skills: number;
    registrations: number;
  };
  availability: Pick<Availability, "status"> | null;
};

/** Database access for healthcare professional profiles. No business logic. */
@Injectable()
export class ProfessionalsRepository {
  constructor(private readonly prisma: PrismaService) {}

  async create(
    data: {
      userId: string;
      organizationId: string;
      professionId: string;
      specialtyId?: string;
      employmentType: EmploymentType;
      experienceYears?: number;
      bio?: string;
      profilePhoto?: string;
      createdBy?: string;
    },
    tx?: Prisma.TransactionClient,
  ): Promise<HealthcareProfessional> {
    const client = tx ?? this.prisma;
    return client.healthcareProfessional.create({
      data: {
        userId: data.userId,
        organizationId: data.organizationId,
        professionId: data.professionId,
        specialtyId: data.specialtyId ?? null,
        employmentType: data.employmentType,
        experienceYears: data.experienceYears ?? 0,
        bio: data.bio ?? null,
        profilePhoto: data.profilePhoto ?? null,
        createdBy: data.createdBy ?? null,
        updatedBy: data.createdBy ?? null,
      },
    });
  }

  async findById(
    id: string,
    organizationId: string,
  ): Promise<ProfessionalWithRelations | null> {
    return this.prisma.healthcareProfessional.findFirst({
      where: { id, organizationId, deletedAt: null },
      include: {
        profession: true,
        specialty: true,
        user: {
          select: {
            email: true,
            firstName: true,
            lastName: true,
            avatarUrl: true,
          },
        },
        registrations: {
          where: { deletedAt: null },
          orderBy: { createdAt: "desc" },
        },
        credentials: {
          where: { deletedAt: null },
          include: { credential: true },
          orderBy: { createdAt: "desc" },
        },
        skills: {
          where: { deletedAt: null },
          include: { skill: true },
          orderBy: { createdAt: "desc" },
        },
        documents: {
          where: { deletedAt: null },
          orderBy: { createdAt: "desc" },
        },
        availability: true,
      },
    }) as Promise<ProfessionalWithRelations | null>;
  }

  async findByIdOnly(id: string): Promise<HealthcareProfessional | null> {
    return this.prisma.healthcareProfessional.findFirst({
      where: { id, deletedAt: null },
    });
  }

  async findByUserAndOrg(
    userId: string,
    organizationId: string,
  ): Promise<HealthcareProfessional | null> {
    return this.prisma.healthcareProfessional.findFirst({
      where: { userId, organizationId, deletedAt: null },
    });
  }

  async findManyPaginated(params: {
    organizationId: string;
    skip: number;
    take: number;
    search?: string;
    professionId?: string;
    specialtyId?: string;
    employmentType?: EmploymentType;
    verificationStatus?: VerificationStatus;
    registrationStatus?: VerificationStatus;
    availabilityStatus?: AvailabilityStatus;
    status?: ProfessionalStatus;
    minExperienceYears?: number;
    maxExperienceYears?: number;
    skillIds?: string[];
  }): Promise<[number, ProfessionalSummary[]]> {
    const where: Prisma.HealthcareProfessionalWhereInput = {
      organizationId: params.organizationId,
      deletedAt: null,
      ...(params.professionId !== undefined
        ? { professionId: params.professionId }
        : {}),
      ...(params.specialtyId !== undefined
        ? { specialtyId: params.specialtyId }
        : {}),
      ...(params.employmentType !== undefined
        ? { employmentType: params.employmentType }
        : {}),
      ...(params.verificationStatus !== undefined
        ? { verificationStatus: params.verificationStatus }
        : {}),
      ...(params.status !== undefined ? { status: params.status } : {}),
      ...(params.minExperienceYears !== undefined ||
      params.maxExperienceYears !== undefined
        ? {
            experienceYears: {
              ...(params.minExperienceYears !== undefined
                ? { gte: params.minExperienceYears }
                : {}),
              ...(params.maxExperienceYears !== undefined
                ? { lte: params.maxExperienceYears }
                : {}),
            },
          }
        : {}),
      ...(params.availabilityStatus !== undefined
        ? { availability: { status: params.availabilityStatus } }
        : {}),
      ...(params.registrationStatus !== undefined
        ? {
            registrations: {
              some: {
                verificationStatus: params.registrationStatus,
                deletedAt: null,
              },
            },
          }
        : {}),
      ...(params.skillIds && params.skillIds.length > 0
        ? {
            AND: params.skillIds.map((skillId) => ({
              skills: { some: { skillId, deletedAt: null } },
            })),
          }
        : {}),
      ...(params.search !== undefined
        ? {
            user: {
              OR: [
                {
                  firstName: {
                    contains: params.search,
                    mode: "insensitive" as const,
                  },
                },
                {
                  lastName: {
                    contains: params.search,
                    mode: "insensitive" as const,
                  },
                },
                {
                  email: {
                    contains: params.search,
                    mode: "insensitive" as const,
                  },
                },
              ],
            },
          }
        : {}),
    };

    const [total, items] = await this.prisma.$transaction([
      this.prisma.healthcareProfessional.count({ where }),
      this.prisma.healthcareProfessional.findMany({
        where,
        orderBy: { createdAt: "desc" },
        skip: params.skip,
        take: params.take,
        include: {
          profession: true,
          specialty: true,
          user: {
            select: {
              email: true,
              firstName: true,
              lastName: true,
              avatarUrl: true,
            },
          },
          availability: { select: { status: true } },
          _count: {
            select: { credentials: true, skills: true, registrations: true },
          },
        },
      }),
    ]);

    return [total, items as unknown as ProfessionalSummary[]];
  }

  async update(
    id: string,
    data: {
      professionId?: string;
      specialtyId?: string | null;
      employmentType?: EmploymentType;
      experienceYears?: number;
      bio?: string | null;
      profilePhoto?: string | null;
      status?: ProfessionalStatus;
      verificationStatus?: VerificationStatus;
      updatedBy?: string;
    },
    tx?: Prisma.TransactionClient,
  ): Promise<HealthcareProfessional> {
    const client = tx ?? this.prisma;
    return client.healthcareProfessional.update({
      where: { id },
      data: {
        ...(data.professionId !== undefined
          ? { professionId: data.professionId }
          : {}),
        ...(data.specialtyId !== undefined
          ? { specialtyId: data.specialtyId }
          : {}),
        ...(data.employmentType !== undefined
          ? { employmentType: data.employmentType }
          : {}),
        ...(data.experienceYears !== undefined
          ? { experienceYears: data.experienceYears }
          : {}),
        ...(data.bio !== undefined ? { bio: data.bio } : {}),
        ...(data.profilePhoto !== undefined
          ? { profilePhoto: data.profilePhoto }
          : {}),
        ...(data.status !== undefined ? { status: data.status } : {}),
        ...(data.verificationStatus !== undefined
          ? { verificationStatus: data.verificationStatus }
          : {}),
        updatedBy: data.updatedBy ?? null,
      },
    });
  }

  async softRemove(id: string, updatedBy: string): Promise<void> {
    await this.prisma.healthcareProfessional.update({
      where: { id },
      data: { deletedAt: new Date(), updatedBy },
    });
  }
}
