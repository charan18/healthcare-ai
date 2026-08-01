import { Global, Module } from "@nestjs/common";

import { AvailabilityController } from "./availability/availability.controller";
import { AvailabilityRepository } from "./availability/availability.repository";
import { AvailabilityService } from "./availability/availability.service";
import { CredentialsController } from "./credentials/credentials.controller";
import { CredentialsRepository } from "./credentials/credentials.repository";
import { CredentialsService } from "./credentials/credentials.service";
import { ProfessionalCredentialsController } from "./credentials/professional-credentials.controller";
import { ProfessionalCredentialsRepository } from "./credentials/professional-credentials.repository";
import { ProfessionalCredentialsService } from "./credentials/professional-credentials.service";
import { DocumentsController } from "./documents/documents.controller";
import { DocumentsRepository } from "./documents/documents.repository";
import { DocumentsService } from "./documents/documents.service";
import { ProfessionsController } from "./professions/professions.controller";
import { ProfessionsRepository } from "./professions/professions.repository";
import { ProfessionsService } from "./professions/professions.service";
import { RegistrationAuthoritiesController } from "./professions/registration-authorities.controller";
import { RegistrationAuthoritiesRepository } from "./professions/registration-authorities.repository";
import { RegistrationAuthoritiesService } from "./professions/registration-authorities.service";
import { ProfessionalsController } from "./professionals/professionals.controller";
import { ProfessionalsRepository } from "./professionals/professionals.repository";
import { ProfessionalsService } from "./professionals/professionals.service";
import { RegistrationsController } from "./registrations/registrations.controller";
import { RegistrationsRepository } from "./registrations/registrations.repository";
import { RegistrationsService } from "./registrations/registrations.service";
import { ProfessionalSkillsController } from "./skills/professional-skills.controller";
import { ProfessionalSkillsRepository } from "./skills/professional-skills.repository";
import { ProfessionalSkillsService } from "./skills/professional-skills.service";
import { SkillsController } from "./skills/skills.controller";
import { SkillsRepository } from "./skills/skills.repository";
import { SkillsService } from "./skills/skills.service";
import { SpecialtiesController } from "./specialties/specialties.controller";
import { SpecialtiesRepository } from "./specialties/specialties.repository";
import { SpecialtiesService } from "./specialties/specialties.service";
import { StorageModule } from "./storage/storage.module";
import { VerificationController } from "./verification/verification.controller";
import { VerificationService } from "./verification/verification.service";

/**
 * Workforce module (Sprint 4) — healthcare professional profiles, credentialing,
 * registration, skill management, availability and verification.
 *
 * Marked @Global so that ProfessionalsRepository and ProfessionalsService are
 * available for injection by future shift/attendance modules without explicit
 * re-imports.
 *
 * All sub-domain controllers are registered here; services and repositories are
 * providers shared across the module. StorageModule provides the StorageProvider
 * port.
 */
@Global()
@Module({
  imports: [StorageModule],
  controllers: [
    ProfessionsController,
    RegistrationAuthoritiesController,
    SpecialtiesController,
    CredentialsController,
    SkillsController,
    ProfessionalsController,
    RegistrationsController,
    ProfessionalCredentialsController,
    ProfessionalSkillsController,
    DocumentsController,
    AvailabilityController,
    VerificationController,
  ],
  providers: [
    // Profession catalog
    ProfessionsRepository,
    ProfessionsService,
    RegistrationAuthoritiesRepository,
    RegistrationAuthoritiesService,
    // Specialty catalog
    SpecialtiesRepository,
    SpecialtiesService,
    // Credential catalog
    CredentialsRepository,
    CredentialsService,
    // Skill catalog
    SkillsRepository,
    SkillsService,
    // Professionals
    ProfessionalsRepository,
    ProfessionalsService,
    // Registrations
    RegistrationsRepository,
    RegistrationsService,
    // Professional credentials
    ProfessionalCredentialsRepository,
    ProfessionalCredentialsService,
    // Professional skills
    ProfessionalSkillsRepository,
    ProfessionalSkillsService,
    // Documents
    DocumentsRepository,
    DocumentsService,
    // Availability
    AvailabilityRepository,
    AvailabilityService,
    // Verification
    VerificationService,
  ],
  exports: [
    ProfessionsRepository,
    ProfessionsService,
    SpecialtiesRepository,
    SpecialtiesService,
    CredentialsRepository,
    CredentialsService,
    SkillsRepository,
    SkillsService,
    ProfessionalsRepository,
    ProfessionalsService,
    RegistrationAuthoritiesRepository,
    RegistrationAuthoritiesService,
  ],
})
export class WorkforceModule {}
