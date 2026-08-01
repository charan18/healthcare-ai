/**
 * Workforce domain contracts (Sprint 4).
 *
 * Profession, specialty, credential and skill catalogs are data-driven —
 * the API never hardcodes profession-specific business logic. Public
 * shapes are shared by the Nest API, the typed api-client and the web
 * (and future mobile) apps.
 */

export type EmploymentType =
  | "FULL_TIME"
  | "PART_TIME"
  | "CONTRACT"
  | "LOCUM"
  | "TEMPORARY";

export type ProfessionalStatus = "ACTIVE" | "INACTIVE" | "SUSPENDED";

export type VerificationStatus =
  | "DRAFT"
  | "SUBMITTED"
  | "UNDER_REVIEW"
  | "VERIFIED"
  | "REJECTED"
  | "EXPIRED";

export type AvailabilityStatus = "AVAILABLE" | "UNAVAILABLE" | "BUSY" | "ON_LEAVE";

export const EMPLOYMENT_TYPES = [
  "FULL_TIME",
  "PART_TIME",
  "CONTRACT",
  "LOCUM",
  "TEMPORARY",
] as const satisfies readonly EmploymentType[];

export const PROFESSIONAL_STATUSES = [
  "ACTIVE",
  "INACTIVE",
  "SUSPENDED",
] as const satisfies readonly ProfessionalStatus[];

export const VERIFICATION_STATUSES = [
  "DRAFT",
  "SUBMITTED",
  "UNDER_REVIEW",
  "VERIFIED",
  "REJECTED",
  "EXPIRED",
] as const satisfies readonly VerificationStatus[];

export const AVAILABILITY_STATUSES = [
  "AVAILABLE",
  "UNAVAILABLE",
  "BUSY",
  "ON_LEAVE",
] as const satisfies readonly AvailabilityStatus[];

export interface PublicProfession {
  id: string;
  key: string;
  name: string;
  description: string | null;
  isActive: boolean;
  configuration: PublicProfessionConfiguration | null;
  defaultCredentialIds: string[];
  defaultSkillIds: string[];
  createdAt: string;
  updatedAt: string;
}

export interface PublicProfessionConfiguration {
  professionId: string;
  requiresRegistration: boolean;
  requiresVerification: boolean;
  /** Default shift length in minutes (Sprint 5 shift templates). */
  defaultShiftDuration: number;
}

export interface PublicSpecialty {
  id: string;
  key: string;
  name: string;
  description: string | null;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface PublicRegistrationAuthority {
  id: string;
  key: string;
  name: string;
  countryCode: string | null;
  description: string | null;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface PublicCredential {
  id: string;
  key: string;
  name: string;
  description: string | null;
  category: string | null;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface PublicSkill {
  id: string;
  key: string;
  name: string;
  description: string | null;
  category: string | null;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface PublicRegistration {
  id: string;
  professionalId: string;
  authorityId: string;
  authorityName: string;
  registrationNumber: string;
  issueDate: string;
  expiryDate: string | null;
  verificationStatus: VerificationStatus;
  verifiedAt: string | null;
  verifiedBy: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface PublicProfessionalCredential {
  id: string;
  professionalId: string;
  credentialId: string;
  credentialKey: string;
  credentialName: string;
  issuedAt: string | null;
  expiresAt: string | null;
  verificationStatus: VerificationStatus;
  createdAt: string;
}

export interface PublicProfessionalSkill {
  id: string;
  professionalId: string;
  skillId: string;
  skillKey: string;
  skillName: string;
  createdAt: string;
}

export interface PublicDocument {
  id: string;
  professionalId: string;
  organizationId: string;
  documentType: string;
  name: string;
  storageKey: string;
  mimeType: string;
  sizeBytes: number;
  verificationStatus: VerificationStatus;
  createdAt: string;
  updatedAt: string;
}

export interface PublicAvailability {
  id: string;
  professionalId: string;
  status: AvailabilityStatus;
  preferredShift: string | null;
  /** Preferred weekdays as ISO numbers 1–7 (Mon–Sun). */
  preferredDays: number[];
  maximumWeeklyHours: number | null;
  minimumNoticeHours: number | null;
  notes: string | null;
  updatedAt: string;
}

export interface PublicHealthcareProfessional {
  id: string;
  userId: string;
  organizationId: string;
  email: string;
  firstName: string;
  lastName: string;
  avatarUrl: string | null;
  professionId: string;
  professionKey: string;
  professionName: string;
  specialtyId: string | null;
  specialtyKey: string | null;
  specialtyName: string | null;
  employmentType: EmploymentType;
  experienceYears: number;
  bio: string | null;
  profilePhoto: string | null;
  verificationStatus: VerificationStatus;
  status: ProfessionalStatus;
  availabilityStatus: AvailabilityStatus | null;
  credentialCount: number;
  skillCount: number;
  registrationCount: number;
  createdAt: string;
  updatedAt: string;
}

/** Full profile including nested collections. */
export interface PublicHealthcareProfessionalDetail extends PublicHealthcareProfessional {
  registrations: PublicRegistration[];
  credentials: PublicProfessionalCredential[];
  skills: PublicProfessionalSkill[];
  documents: PublicDocument[];
  availability: PublicAvailability | null;
}

export interface CreateProfessionInput {
  key: string;
  name: string;
  description?: string;
  requiresRegistration?: boolean;
  requiresVerification?: boolean;
  defaultShiftDuration?: number;
  defaultCredentialIds?: string[];
  defaultSkillIds?: string[];
}

export interface UpdateProfessionInput {
  name?: string;
  description?: string | null;
  isActive?: boolean;
  requiresRegistration?: boolean;
  requiresVerification?: boolean;
  defaultShiftDuration?: number;
  defaultCredentialIds?: string[];
  defaultSkillIds?: string[];
}

export interface CreateSpecialtyInput {
  key: string;
  name: string;
  description?: string;
}

export interface UpdateSpecialtyInput {
  name?: string;
  description?: string | null;
  isActive?: boolean;
}

export interface CreateRegistrationAuthorityInput {
  key: string;
  name: string;
  countryCode?: string;
  description?: string;
}

export interface UpdateRegistrationAuthorityInput {
  name?: string;
  countryCode?: string | null;
  description?: string | null;
  isActive?: boolean;
}

export interface CreateCredentialInput {
  key: string;
  name: string;
  description?: string;
  category?: string;
}

export interface UpdateCredentialInput {
  name?: string;
  description?: string | null;
  category?: string | null;
  isActive?: boolean;
}

export interface CreateSkillInput {
  key: string;
  name: string;
  description?: string;
  category?: string;
}

export interface UpdateSkillInput {
  name?: string;
  description?: string | null;
  category?: string | null;
  isActive?: boolean;
}

export interface CreateHealthcareProfessionalInput {
  userId: string;
  professionId: string;
  specialtyId?: string;
  employmentType: EmploymentType;
  experienceYears?: number;
  bio?: string;
  profilePhoto?: string;
}

export interface UpdateHealthcareProfessionalInput {
  professionId?: string;
  specialtyId?: string | null;
  employmentType?: EmploymentType;
  experienceYears?: number;
  bio?: string | null;
  profilePhoto?: string | null;
  status?: ProfessionalStatus;
}

export interface CreateRegistrationInput {
  authorityId: string;
  registrationNumber: string;
  issueDate: string;
  expiryDate?: string;
}

export interface UpdateRegistrationInput {
  authorityId?: string;
  registrationNumber?: string;
  issueDate?: string;
  expiryDate?: string | null;
}

export interface AddProfessionalCredentialInput {
  credentialId: string;
  issuedAt?: string;
  expiresAt?: string;
}

export interface AddProfessionalSkillInput {
  skillId: string;
}

export interface CreateDocumentInput {
  documentType: string;
  name: string;
  storageKey: string;
  mimeType: string;
  sizeBytes: number;
}

export interface UpsertAvailabilityInput {
  status: AvailabilityStatus;
  preferredShift?: string | null;
  preferredDays?: number[];
  maximumWeeklyHours?: number | null;
  minimumNoticeHours?: number | null;
  notes?: string | null;
}

export interface RejectVerificationInput {
  reason: string;
}

export interface SearchHealthcareProfessionalsParams {
  page?: number;
  pageSize?: number;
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
}
