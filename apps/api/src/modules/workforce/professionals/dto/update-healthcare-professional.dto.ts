import {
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
  EMPLOYMENT_TYPES,
  PROFESSIONAL_STATUSES,
  type EmploymentType,
  type ProfessionalStatus,
} from "@hwp/types";

export class UpdateHealthcareProfessionalDto {
  @IsOptional()
  @IsUUID("4")
  professionId?: string;

  @IsOptional()
  @IsUUID("4")
  specialtyId?: string | null;

  @IsOptional()
  @IsEnum(EMPLOYMENT_TYPES)
  employmentType?: EmploymentType;

  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(60)
  experienceYears?: number;

  @IsOptional()
  @IsString()
  @MaxLength(2000)
  bio?: string | null;

  @IsOptional()
  @IsString()
  @MaxLength(500)
  profilePhoto?: string | null;

  @IsOptional()
  @IsEnum(PROFESSIONAL_STATUSES)
  status?: ProfessionalStatus;
}
