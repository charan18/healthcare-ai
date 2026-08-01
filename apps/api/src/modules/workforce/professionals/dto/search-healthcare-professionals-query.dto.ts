import { Transform, Type } from "class-transformer";
import {
  IsArray,
  IsEnum,
  IsInt,
  IsOptional,
  IsString,
  IsUUID,
  Max,
  MaxLength,
  Min,
} from "class-validator";
import {
  AVAILABILITY_STATUSES,
  EMPLOYMENT_TYPES,
  PROFESSIONAL_STATUSES,
  VERIFICATION_STATUSES,
  type AvailabilityStatus,
  type EmploymentType,
  type ProfessionalStatus,
  type VerificationStatus,
} from "@hwp/types";

export class SearchHealthcareProfessionalsQueryDto {
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  page?: number = 1;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  pageSize?: number = 20;

  @IsOptional()
  @IsString()
  @MaxLength(200)
  search?: string;

  @IsOptional()
  @IsUUID("4")
  professionId?: string;

  @IsOptional()
  @IsUUID("4")
  specialtyId?: string;

  @IsOptional()
  @IsEnum(EMPLOYMENT_TYPES)
  employmentType?: EmploymentType;

  @IsOptional()
  @IsEnum(VERIFICATION_STATUSES)
  verificationStatus?: VerificationStatus;

  @IsOptional()
  @IsEnum(VERIFICATION_STATUSES)
  registrationStatus?: VerificationStatus;

  @IsOptional()
  @IsEnum(AVAILABILITY_STATUSES)
  availabilityStatus?: AvailabilityStatus;

  @IsOptional()
  @IsEnum(PROFESSIONAL_STATUSES)
  status?: ProfessionalStatus;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  minExperienceYears?: number;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  maxExperienceYears?: number;

  /** Comma-separated list of skill UUIDs — returned professionals have ALL of them. */
  @IsOptional()
  @Transform(({ value }: { value: unknown }) =>
    typeof value === "string" ? value.split(",").filter(Boolean) : value,
  )
  @IsArray()
  @IsUUID("4", { each: true })
  skillIds?: string[];
}
