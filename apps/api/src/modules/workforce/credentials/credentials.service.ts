import {
  ConflictException,
  Injectable,
  NotFoundException,
} from "@nestjs/common";
import { Prisma } from "@prisma/client";
import type { PublicCredential } from "@hwp/types";

import type { CreateCredentialDto } from "./dto/create-credential.dto";
import type { UpdateCredentialDto } from "./dto/update-credential.dto";
import { CredentialsRepository } from "./credentials.repository";

/**
 * Credential catalog business logic.
 * Credentials are global catalog items — not scoped to an organization.
 */
@Injectable()
export class CredentialsService {
  constructor(private readonly credentialsRepository: CredentialsRepository) {}

  async create(
    dto: CreateCredentialDto,
    actorId: string,
  ): Promise<PublicCredential> {
    const existing = await this.credentialsRepository.findByKey(dto.key);
    if (existing) {
      throw new ConflictException("A credential with this key already exists");
    }
    try {
      const credential = await this.credentialsRepository.create({
        key: dto.key,
        name: dto.name,
        description: dto.description,
        category: dto.category,
        createdBy: actorId,
      });
      return this.toPublic(credential);
    } catch (error) {
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === "P2002"
      ) {
        throw new ConflictException(
          "A credential with this key already exists",
        );
      }
      throw error;
    }
  }

  async findAll(): Promise<PublicCredential[]> {
    const credentials = await this.credentialsRepository.findAll();
    return credentials.map((c) => this.toPublic(c));
  }

  async findById(id: string): Promise<PublicCredential> {
    const credential = await this.credentialsRepository.findById(id);
    if (!credential) {
      throw new NotFoundException("Credential not found");
    }
    return this.toPublic(credential);
  }

  async update(
    id: string,
    dto: UpdateCredentialDto,
    actorId: string,
  ): Promise<PublicCredential> {
    const existing = await this.credentialsRepository.findById(id);
    if (!existing) {
      throw new NotFoundException("Credential not found");
    }
    const updated = await this.credentialsRepository.update(id, {
      name: dto.name,
      description: dto.description,
      category: dto.category,
      isActive: dto.isActive,
      updatedBy: actorId,
    });
    return this.toPublic(updated);
  }

  async remove(id: string, actorId: string): Promise<void> {
    const existing = await this.credentialsRepository.findById(id);
    if (!existing) {
      throw new NotFoundException("Credential not found");
    }
    await this.credentialsRepository.softRemove(id, actorId);
  }

  toPublic(credential: {
    id: string;
    key: string;
    name: string;
    description: string | null;
    category: string | null;
    isActive: boolean;
    createdAt: Date;
    updatedAt: Date;
  }): PublicCredential {
    return {
      id: credential.id,
      key: credential.key,
      name: credential.name,
      description: credential.description,
      category: credential.category,
      isActive: credential.isActive,
      createdAt: credential.createdAt.toISOString(),
      updatedAt: credential.updatedAt.toISOString(),
    };
  }
}
