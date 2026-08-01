-- Workforce domain foundation (Sprint 4)
--
-- Profession-driven healthcare professional profiles: configurable
-- professions, specialties, registration authorities, credentials and
-- skills as catalog data — never hardcoded enums of business logic.
-- Professionals belong to an organization; documents and availability
-- feed verification and (later) marketplace scheduling.

-- ---- Enums ----
CREATE TYPE "EmploymentType" AS ENUM ('FULL_TIME', 'PART_TIME', 'CONTRACT', 'LOCUM', 'TEMPORARY');

CREATE TYPE "ProfessionalStatus" AS ENUM ('ACTIVE', 'INACTIVE', 'SUSPENDED');

CREATE TYPE "VerificationStatus" AS ENUM ('DRAFT', 'SUBMITTED', 'UNDER_REVIEW', 'VERIFIED', 'REJECTED', 'EXPIRED');

CREATE TYPE "AvailabilityStatus" AS ENUM ('AVAILABLE', 'UNAVAILABLE', 'BUSY', 'ON_LEAVE');

-- ---- Catalog tables ----
CREATE TABLE "professions" (
    "id" UUID NOT NULL,
    "key" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "description" TEXT,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,
    "deleted_at" TIMESTAMP(3),
    "created_by" UUID,
    "updated_by" UUID,

    CONSTRAINT "professions_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "profession_configurations" (
    "id" UUID NOT NULL,
    "profession_id" UUID NOT NULL,
    "requires_registration" BOOLEAN NOT NULL DEFAULT true,
    "requires_verification" BOOLEAN NOT NULL DEFAULT true,
    "default_shift_duration" INTEGER NOT NULL DEFAULT 480,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,
    "created_by" UUID,
    "updated_by" UUID,

    CONSTRAINT "profession_configurations_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "specialties" (
    "id" UUID NOT NULL,
    "key" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "description" TEXT,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,
    "deleted_at" TIMESTAMP(3),
    "created_by" UUID,
    "updated_by" UUID,

    CONSTRAINT "specialties_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "registration_authorities" (
    "id" UUID NOT NULL,
    "key" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "country_code" TEXT,
    "description" TEXT,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,
    "deleted_at" TIMESTAMP(3),
    "created_by" UUID,
    "updated_by" UUID,

    CONSTRAINT "registration_authorities_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "credentials" (
    "id" UUID NOT NULL,
    "key" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "description" TEXT,
    "category" TEXT,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,
    "deleted_at" TIMESTAMP(3),
    "created_by" UUID,
    "updated_by" UUID,

    CONSTRAINT "credentials_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "skills" (
    "id" UUID NOT NULL,
    "key" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "description" TEXT,
    "category" TEXT,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,
    "deleted_at" TIMESTAMP(3),
    "created_by" UUID,
    "updated_by" UUID,

    CONSTRAINT "skills_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "profession_default_credentials" (
    "id" UUID NOT NULL,
    "profession_id" UUID NOT NULL,
    "credential_id" UUID NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "profession_default_credentials_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "profession_default_skills" (
    "id" UUID NOT NULL,
    "profession_id" UUID NOT NULL,
    "skill_id" UUID NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "profession_default_skills_pkey" PRIMARY KEY ("id")
);

-- ---- Professional profiles ----
CREATE TABLE "healthcare_professionals" (
    "id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "organization_id" UUID NOT NULL,
    "profession_id" UUID NOT NULL,
    "specialty_id" UUID,
    "employment_type" "EmploymentType" NOT NULL,
    "experience_years" INTEGER NOT NULL DEFAULT 0,
    "bio" TEXT,
    "profile_photo" TEXT,
    "verification_status" "VerificationStatus" NOT NULL DEFAULT 'DRAFT',
    "status" "ProfessionalStatus" NOT NULL DEFAULT 'ACTIVE',
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,
    "deleted_at" TIMESTAMP(3),
    "created_by" UUID,
    "updated_by" UUID,

    CONSTRAINT "healthcare_professionals_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "professional_registrations" (
    "id" UUID NOT NULL,
    "professional_id" UUID NOT NULL,
    "authority_id" UUID NOT NULL,
    "registration_number" TEXT NOT NULL,
    "issue_date" DATE NOT NULL,
    "expiry_date" DATE,
    "verification_status" "VerificationStatus" NOT NULL DEFAULT 'DRAFT',
    "verified_at" TIMESTAMP(3),
    "verified_by" UUID,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,
    "deleted_at" TIMESTAMP(3),
    "created_by" UUID,
    "updated_by" UUID,

    CONSTRAINT "professional_registrations_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "professional_credentials" (
    "id" UUID NOT NULL,
    "professional_id" UUID NOT NULL,
    "credential_id" UUID NOT NULL,
    "issued_at" DATE,
    "expires_at" DATE,
    "verification_status" "VerificationStatus" NOT NULL DEFAULT 'DRAFT',
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,
    "deleted_at" TIMESTAMP(3),
    "created_by" UUID,
    "updated_by" UUID,

    CONSTRAINT "professional_credentials_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "professional_skills" (
    "id" UUID NOT NULL,
    "professional_id" UUID NOT NULL,
    "skill_id" UUID NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "deleted_at" TIMESTAMP(3),
    "created_by" UUID,

    CONSTRAINT "professional_skills_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "documents" (
    "id" UUID NOT NULL,
    "professional_id" UUID NOT NULL,
    "organization_id" UUID NOT NULL,
    "document_type" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "storage_key" TEXT NOT NULL,
    "mime_type" TEXT NOT NULL,
    "size_bytes" INTEGER NOT NULL,
    "verification_status" "VerificationStatus" NOT NULL DEFAULT 'DRAFT',
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,
    "deleted_at" TIMESTAMP(3),
    "created_by" UUID,
    "updated_by" UUID,

    CONSTRAINT "documents_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "availabilities" (
    "id" UUID NOT NULL,
    "professional_id" UUID NOT NULL,
    "status" "AvailabilityStatus" NOT NULL DEFAULT 'AVAILABLE',
    "preferred_shift" TEXT,
    "preferred_days" JSONB NOT NULL DEFAULT '[]',
    "maximum_weekly_hours" INTEGER,
    "minimum_notice_hours" INTEGER,
    "notes" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,
    "updated_by" UUID,

    CONSTRAINT "availabilities_pkey" PRIMARY KEY ("id")
);

-- ---- Indexes ----
CREATE UNIQUE INDEX "professions_key_key" ON "professions"("key");
CREATE INDEX "professions_is_active_idx" ON "professions"("is_active");

CREATE UNIQUE INDEX "profession_configurations_profession_id_key" ON "profession_configurations"("profession_id");

CREATE UNIQUE INDEX "specialties_key_key" ON "specialties"("key");
CREATE INDEX "specialties_is_active_idx" ON "specialties"("is_active");

CREATE UNIQUE INDEX "registration_authorities_key_key" ON "registration_authorities"("key");
CREATE INDEX "registration_authorities_is_active_idx" ON "registration_authorities"("is_active");

CREATE UNIQUE INDEX "credentials_key_key" ON "credentials"("key");
CREATE INDEX "credentials_is_active_idx" ON "credentials"("is_active");

CREATE UNIQUE INDEX "skills_key_key" ON "skills"("key");
CREATE INDEX "skills_is_active_idx" ON "skills"("is_active");

CREATE UNIQUE INDEX "profession_default_credentials_profession_id_credential_id_key" ON "profession_default_credentials"("profession_id", "credential_id");
CREATE INDEX "profession_default_credentials_credential_id_idx" ON "profession_default_credentials"("credential_id");

CREATE UNIQUE INDEX "profession_default_skills_profession_id_skill_id_key" ON "profession_default_skills"("profession_id", "skill_id");
CREATE INDEX "profession_default_skills_skill_id_idx" ON "profession_default_skills"("skill_id");

CREATE UNIQUE INDEX "healthcare_professionals_user_id_organization_id_key" ON "healthcare_professionals"("user_id", "organization_id");
CREATE INDEX "healthcare_professionals_organization_id_status_idx" ON "healthcare_professionals"("organization_id", "status");
CREATE INDEX "healthcare_professionals_organization_id_profession_id_idx" ON "healthcare_professionals"("organization_id", "profession_id");
CREATE INDEX "healthcare_professionals_organization_id_verification_status_idx" ON "healthcare_professionals"("organization_id", "verification_status");
CREATE INDEX "healthcare_professionals_specialty_id_idx" ON "healthcare_professionals"("specialty_id");

CREATE UNIQUE INDEX "professional_registrations_authority_id_registration_number_key" ON "professional_registrations"("authority_id", "registration_number");
CREATE INDEX "professional_registrations_professional_id_idx" ON "professional_registrations"("professional_id");
CREATE INDEX "professional_registrations_verification_status_idx" ON "professional_registrations"("verification_status");

CREATE UNIQUE INDEX "professional_credentials_professional_id_credential_id_key" ON "professional_credentials"("professional_id", "credential_id");
CREATE INDEX "professional_credentials_credential_id_idx" ON "professional_credentials"("credential_id");

CREATE UNIQUE INDEX "professional_skills_professional_id_skill_id_key" ON "professional_skills"("professional_id", "skill_id");
CREATE INDEX "professional_skills_skill_id_idx" ON "professional_skills"("skill_id");

CREATE INDEX "documents_professional_id_idx" ON "documents"("professional_id");
CREATE INDEX "documents_organization_id_idx" ON "documents"("organization_id");

CREATE UNIQUE INDEX "availabilities_professional_id_key" ON "availabilities"("professional_id");
CREATE INDEX "availabilities_status_idx" ON "availabilities"("status");

-- ---- Foreign keys ----
ALTER TABLE "profession_configurations" ADD CONSTRAINT "profession_configurations_profession_id_fkey" FOREIGN KEY ("profession_id") REFERENCES "professions"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "profession_default_credentials" ADD CONSTRAINT "profession_default_credentials_profession_id_fkey" FOREIGN KEY ("profession_id") REFERENCES "professions"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "profession_default_credentials" ADD CONSTRAINT "profession_default_credentials_credential_id_fkey" FOREIGN KEY ("credential_id") REFERENCES "credentials"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "profession_default_skills" ADD CONSTRAINT "profession_default_skills_profession_id_fkey" FOREIGN KEY ("profession_id") REFERENCES "professions"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "profession_default_skills" ADD CONSTRAINT "profession_default_skills_skill_id_fkey" FOREIGN KEY ("skill_id") REFERENCES "skills"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "healthcare_professionals" ADD CONSTRAINT "healthcare_professionals_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "healthcare_professionals" ADD CONSTRAINT "healthcare_professionals_organization_id_fkey" FOREIGN KEY ("organization_id") REFERENCES "organizations"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "healthcare_professionals" ADD CONSTRAINT "healthcare_professionals_profession_id_fkey" FOREIGN KEY ("profession_id") REFERENCES "professions"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "healthcare_professionals" ADD CONSTRAINT "healthcare_professionals_specialty_id_fkey" FOREIGN KEY ("specialty_id") REFERENCES "specialties"("id") ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE "professional_registrations" ADD CONSTRAINT "professional_registrations_professional_id_fkey" FOREIGN KEY ("professional_id") REFERENCES "healthcare_professionals"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "professional_registrations" ADD CONSTRAINT "professional_registrations_authority_id_fkey" FOREIGN KEY ("authority_id") REFERENCES "registration_authorities"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "professional_credentials" ADD CONSTRAINT "professional_credentials_professional_id_fkey" FOREIGN KEY ("professional_id") REFERENCES "healthcare_professionals"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "professional_credentials" ADD CONSTRAINT "professional_credentials_credential_id_fkey" FOREIGN KEY ("credential_id") REFERENCES "credentials"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "professional_skills" ADD CONSTRAINT "professional_skills_professional_id_fkey" FOREIGN KEY ("professional_id") REFERENCES "healthcare_professionals"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "professional_skills" ADD CONSTRAINT "professional_skills_skill_id_fkey" FOREIGN KEY ("skill_id") REFERENCES "skills"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "documents" ADD CONSTRAINT "documents_professional_id_fkey" FOREIGN KEY ("professional_id") REFERENCES "healthcare_professionals"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "documents" ADD CONSTRAINT "documents_organization_id_fkey" FOREIGN KEY ("organization_id") REFERENCES "organizations"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "availabilities" ADD CONSTRAINT "availabilities_professional_id_fkey" FOREIGN KEY ("professional_id") REFERENCES "healthcare_professionals"("id") ON DELETE CASCADE ON UPDATE CASCADE;
