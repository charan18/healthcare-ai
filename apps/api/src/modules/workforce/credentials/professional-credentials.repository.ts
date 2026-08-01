import { Injectable } from "@nestjs/common";
import type {
  Credential,
  Prisma,
  ProfessionalCredential,
} from "@prisma/client";

import { PrismaService } from "../../../infrastructure/prisma/prisma.service";

export type ProfessionalCredentialWithCredential = ProfessionalCredential & {
  credential: Credential;
};

/** Database access for professional credential attachments. No business logic. */
@Injectable()
export class ProfessionalCredentialsRepository {
  constructor(private readonly prisma: PrismaService) {}

  async create(
    data: {
      professionalId: string;
      credentialId: string;
      issuedAt?: Date;
      expiresAt?: Date;
      createdBy?: string;
    },
    tx?: Prisma.TransactionClient,
  ): Promise<ProfessionalCredentialWithCredential> {
    const client = tx ?? this.prisma;
    return client.professionalCredential.create({
      data: {
        professionalId: data.professionalId,
        credentialId: data.credentialId,
        issuedAt: data.issuedAt ?? null,
        expiresAt: data.expiresAt ?? null,
        createdBy: data.createdBy ?? null,
        updatedBy: data.createdBy ?? null,
      },
      include: { credential: true },
    });
  }

  async findAllForProfessional(
    professionalId: string,
  ): Promise<ProfessionalCredentialWithCredential[]> {
    return this.prisma.professionalCredential.findMany({
      where: { professionalId, deletedAt: null },
      include: { credential: true },
      orderBy: { createdAt: "desc" },
    });
  }

  async findById(
    id: string,
    professionalId: string,
  ): Promise<ProfessionalCredentialWithCredential | null> {
    return this.prisma.professionalCredential.findFirst({
      where: { id, professionalId, deletedAt: null },
      include: { credential: true },
    });
  }

  async findByCredential(
    professionalId: string,
    credentialId: string,
  ): Promise<ProfessionalCredential | null> {
    return this.prisma.professionalCredential.findFirst({
      where: { professionalId, credentialId, deletedAt: null },
    });
  }

  async softRemove(id: string, updatedBy: string): Promise<void> {
    await this.prisma.professionalCredential.update({
      where: { id },
      data: { deletedAt: new Date(), updatedBy },
    });
  }
}
