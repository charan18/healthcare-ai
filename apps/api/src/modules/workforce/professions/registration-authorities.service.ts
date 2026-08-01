import {
  ConflictException,
  Injectable,
  NotFoundException,
} from "@nestjs/common";
import { Prisma } from "@prisma/client";
import type { PublicRegistrationAuthority } from "@hwp/types";

import type { CreateRegistrationAuthorityDto } from "./dto/create-registration-authority.dto";
import type { UpdateRegistrationAuthorityDto } from "./dto/update-registration-authority.dto";
import { RegistrationAuthoritiesRepository } from "./registration-authorities.repository";

/**
 * Registration authority catalog business logic.
 *
 * Authorities are data-driven — the API never hardcodes which body
 * governs a profession. Registration numbers are unique within an
 * authority (enforced at the registration layer).
 */
@Injectable()
export class RegistrationAuthoritiesService {
  constructor(
    private readonly registrationAuthoritiesRepository: RegistrationAuthoritiesRepository,
  ) {}

  async create(
    dto: CreateRegistrationAuthorityDto,
    actorId: string,
  ): Promise<PublicRegistrationAuthority> {
    const existing = await this.registrationAuthoritiesRepository.findByKey(
      dto.key,
    );
    if (existing) {
      throw new ConflictException(
        "A registration authority with this key already exists",
      );
    }
    try {
      const authority = await this.registrationAuthoritiesRepository.create({
        key: dto.key,
        name: dto.name,
        countryCode: dto.countryCode,
        description: dto.description,
        createdBy: actorId,
      });
      return this.toPublic(authority);
    } catch (error) {
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === "P2002"
      ) {
        throw new ConflictException(
          "A registration authority with this key already exists",
        );
      }
      throw error;
    }
  }

  async findAll(): Promise<PublicRegistrationAuthority[]> {
    const authorities = await this.registrationAuthoritiesRepository.findAll();
    return authorities.map((a) => this.toPublic(a));
  }

  async findById(id: string): Promise<PublicRegistrationAuthority> {
    const authority = await this.registrationAuthoritiesRepository.findById(id);
    if (!authority) {
      throw new NotFoundException("Registration authority not found");
    }
    return this.toPublic(authority);
  }

  async update(
    id: string,
    dto: UpdateRegistrationAuthorityDto,
    actorId: string,
  ): Promise<PublicRegistrationAuthority> {
    const existing = await this.registrationAuthoritiesRepository.findById(id);
    if (!existing) {
      throw new NotFoundException("Registration authority not found");
    }
    const updated = await this.registrationAuthoritiesRepository.update(id, {
      name: dto.name,
      countryCode: dto.countryCode,
      description: dto.description,
      isActive: dto.isActive,
      updatedBy: actorId,
    });
    return this.toPublic(updated);
  }

  async remove(id: string, actorId: string): Promise<void> {
    const existing = await this.registrationAuthoritiesRepository.findById(id);
    if (!existing) {
      throw new NotFoundException("Registration authority not found");
    }
    await this.registrationAuthoritiesRepository.softRemove(id, actorId);
  }

  private toPublic(authority: {
    id: string;
    key: string;
    name: string;
    countryCode: string | null;
    description: string | null;
    isActive: boolean;
    createdAt: Date;
    updatedAt: Date;
  }): PublicRegistrationAuthority {
    return {
      id: authority.id,
      key: authority.key,
      name: authority.name,
      countryCode: authority.countryCode,
      description: authority.description,
      isActive: authority.isActive,
      createdAt: authority.createdAt.toISOString(),
      updatedAt: authority.updatedAt.toISOString(),
    };
  }
}
