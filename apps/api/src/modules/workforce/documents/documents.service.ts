import {
  ForbiddenException,
  Inject,
  Injectable,
  NotFoundException,
} from "@nestjs/common";
import type { PublicDocument } from "@hwp/types";

import {
  DOMAIN_EVENT_BUS,
  type DomainEventBus,
} from "../../../common/events/domain-event-bus";
import {
  DOMAIN_EVENTS,
  domainEvent,
} from "../../../common/events/domain-events";
import { ProfessionalsRepository } from "../professionals/professionals.repository";
import { STORAGE_PROVIDER } from "../storage/storage.constants";
import type { StorageProvider } from "../storage/storage.provider";
import type { CreateDocumentDto } from "./dto/create-document.dto";
import { DocumentsRepository } from "./documents.repository";
import type { Document } from "@prisma/client";

/**
 * Document metadata business logic.
 *
 * The StorageProvider is called to validate the key and ensure the
 * storage slot exists before the metadata row is persisted. On delete,
 * the storage object is removed first (best-effort — metadata is always
 * cleaned up regardless).
 */
@Injectable()
export class DocumentsService {
  constructor(
    private readonly documentsRepository: DocumentsRepository,
    private readonly professionalsRepository: ProfessionalsRepository,
    @Inject(STORAGE_PROVIDER) private readonly storage: StorageProvider,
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
      throw new ForbiddenException("You can only manage your own documents");
    }
  }

  async create(
    professionalId: string,
    organizationId: string,
    dto: CreateDocumentDto,
    actorId: string,
    canUpdateAny: boolean,
  ): Promise<PublicDocument> {
    await this.assertOwnerOrAdmin(
      professionalId,
      organizationId,
      actorId,
      canUpdateAny,
    );

    const { storageKey } = await this.storage.store({
      key: dto.storageKey,
      contentType: dto.mimeType,
      sizeBytes: dto.sizeBytes,
    });

    const document = await this.documentsRepository.create({
      professionalId,
      organizationId,
      documentType: dto.documentType,
      name: dto.name,
      storageKey,
      mimeType: dto.mimeType,
      sizeBytes: dto.sizeBytes,
      createdBy: actorId,
    });

    await this.events.publish(
      domainEvent({
        name: DOMAIN_EVENTS.DOCUMENT_ADDED,
        actorId,
        organizationId,
        targetType: "document",
        targetId: document.id,
        metadata: { professionalId, documentType: dto.documentType },
      }),
    );

    return this.toPublic(document);
  }

  async findAll(
    professionalId: string,
    organizationId: string,
  ): Promise<PublicDocument[]> {
    const professional = await this.professionalsRepository.findById(
      professionalId,
      organizationId,
    );
    if (!professional) {
      throw new NotFoundException("Healthcare professional not found");
    }
    const documents = await this.documentsRepository.findAllForProfessional(
      professionalId,
      organizationId,
    );
    return documents.map((d) => this.toPublic(d));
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
    const document = await this.documentsRepository.findById(
      id,
      professionalId,
      organizationId,
    );
    if (!document) {
      throw new NotFoundException("Document not found");
    }
    await this.storage.delete(document.storageKey).catch(() => {
      // Best-effort storage cleanup — metadata is always removed.
    });
    await this.documentsRepository.softRemove(id, actorId);
    await this.events.publish(
      domainEvent({
        name: DOMAIN_EVENTS.DOCUMENT_REMOVED,
        actorId,
        organizationId,
        targetType: "document",
        targetId: id,
        metadata: { professionalId, documentType: document.documentType },
      }),
    );
  }

  private toPublic(document: Document): PublicDocument {
    return {
      id: document.id,
      professionalId: document.professionalId,
      organizationId: document.organizationId,
      documentType: document.documentType,
      name: document.name,
      storageKey: document.storageKey,
      mimeType: document.mimeType,
      sizeBytes: document.sizeBytes,
      verificationStatus: document.verificationStatus,
      createdAt: document.createdAt.toISOString(),
      updatedAt: document.updatedAt.toISOString(),
    };
  }
}
