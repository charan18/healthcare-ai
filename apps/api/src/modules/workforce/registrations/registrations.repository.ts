import { Injectable } from "@nestjs/common";
import type {
  Prisma,
  ProfessionalRegistration,
  RegistrationAuthority,
  VerificationStatus,
} from "@prisma/client";

import { PrismaService } from "../../../infrastructure/prisma/prisma.service";

export type RegistrationWithAuthority = ProfessionalRegistration & {
  authority: RegistrationAuthority;
};

/** Database access for professional registrations. No business logic. */
@Injectable()
export class RegistrationsRepository {
  constructor(private readonly prisma: PrismaService) {}

  async create(
    data: {
      professionalId: string;
      authorityId: string;
      registrationNumber: string;
      issueDate: Date;
      expiryDate?: Date;
      createdBy?: string;
    },
    tx?: Prisma.TransactionClient,
  ): Promise<RegistrationWithAuthority> {
    const client = tx ?? this.prisma;
    const registration = await client.professionalRegistration.create({
      data: {
        professionalId: data.professionalId,
        authorityId: data.authorityId,
        registrationNumber: data.registrationNumber,
        issueDate: data.issueDate,
        expiryDate: data.expiryDate ?? null,
        createdBy: data.createdBy ?? null,
        updatedBy: data.createdBy ?? null,
      },
      include: { authority: true },
    });
    return registration;
  }

  async findAllForProfessional(
    professionalId: string,
  ): Promise<RegistrationWithAuthority[]> {
    return this.prisma.professionalRegistration.findMany({
      where: { professionalId, deletedAt: null },
      include: { authority: true },
      orderBy: { createdAt: "desc" },
    });
  }

  async findById(
    id: string,
    professionalId: string,
  ): Promise<RegistrationWithAuthority | null> {
    return this.prisma.professionalRegistration.findFirst({
      where: { id, professionalId, deletedAt: null },
      include: { authority: true },
    });
  }

  async findByAuthorityAndNumber(
    authorityId: string,
    registrationNumber: string,
    excludeId?: string,
  ): Promise<ProfessionalRegistration | null> {
    return this.prisma.professionalRegistration.findFirst({
      where: {
        authorityId,
        registrationNumber,
        deletedAt: null,
        ...(excludeId ? { id: { not: excludeId } } : {}),
      },
    });
  }

  async update(
    id: string,
    data: {
      authorityId?: string;
      registrationNumber?: string;
      issueDate?: Date;
      expiryDate?: Date | null;
      verificationStatus?: VerificationStatus;
      verifiedAt?: Date | null;
      verifiedBy?: string | null;
      updatedBy?: string;
    },
    tx?: Prisma.TransactionClient,
  ): Promise<RegistrationWithAuthority> {
    const client = tx ?? this.prisma;
    return client.professionalRegistration.update({
      where: { id },
      data: {
        ...(data.authorityId !== undefined
          ? { authorityId: data.authorityId }
          : {}),
        ...(data.registrationNumber !== undefined
          ? { registrationNumber: data.registrationNumber }
          : {}),
        ...(data.issueDate !== undefined ? { issueDate: data.issueDate } : {}),
        ...(data.expiryDate !== undefined
          ? { expiryDate: data.expiryDate }
          : {}),
        ...(data.verificationStatus !== undefined
          ? { verificationStatus: data.verificationStatus }
          : {}),
        ...(data.verifiedAt !== undefined
          ? { verifiedAt: data.verifiedAt }
          : {}),
        ...(data.verifiedBy !== undefined
          ? { verifiedBy: data.verifiedBy }
          : {}),
        updatedBy: data.updatedBy ?? null,
      },
      include: { authority: true },
    });
  }

  async softRemove(id: string, updatedBy: string): Promise<void> {
    await this.prisma.professionalRegistration.update({
      where: { id },
      data: { deletedAt: new Date(), updatedBy },
    });
  }
}
