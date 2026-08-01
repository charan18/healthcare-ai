import { Injectable } from "@nestjs/common";
import type { Document, Prisma } from "@prisma/client";

import { PrismaService } from "../../../infrastructure/prisma/prisma.service";

/** Database access for document metadata. No business logic. */
@Injectable()
export class DocumentsRepository {
  constructor(private readonly prisma: PrismaService) {}

  async create(
    data: {
      professionalId: string;
      organizationId: string;
      documentType: string;
      name: string;
      storageKey: string;
      mimeType: string;
      sizeBytes: number;
      createdBy?: string;
    },
    tx?: Prisma.TransactionClient,
  ): Promise<Document> {
    const client = tx ?? this.prisma;
    return client.document.create({
      data: {
        professionalId: data.professionalId,
        organizationId: data.organizationId,
        documentType: data.documentType,
        name: data.name,
        storageKey: data.storageKey,
        mimeType: data.mimeType,
        sizeBytes: data.sizeBytes,
        createdBy: data.createdBy ?? null,
        updatedBy: data.createdBy ?? null,
      },
    });
  }

  async findAllForProfessional(
    professionalId: string,
    organizationId: string,
  ): Promise<Document[]> {
    return this.prisma.document.findMany({
      where: { professionalId, organizationId, deletedAt: null },
      orderBy: { createdAt: "desc" },
    });
  }

  async findById(
    id: string,
    professionalId: string,
    organizationId: string,
  ): Promise<Document | null> {
    return this.prisma.document.findFirst({
      where: { id, professionalId, organizationId, deletedAt: null },
    });
  }

  async softRemove(id: string, updatedBy: string): Promise<void> {
    await this.prisma.document.update({
      where: { id },
      data: { deletedAt: new Date(), updatedBy },
    });
  }
}
