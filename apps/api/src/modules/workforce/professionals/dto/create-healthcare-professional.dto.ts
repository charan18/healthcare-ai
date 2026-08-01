import {
  IsEnum,
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  IsUUID,
  Max,
  MaxLength,
  Min,
} from "class-validator";
import { EMPLOYMENT_TYPES, type EmploymentType } from "@hwp/types";

export class CreateHealthcareProfessionalDto {
  @IsUUID("4")
  userId!: string;

  @IsUUID("4")
  professionId!: string;

  @IsOptional()
  @IsUUID("4")
  specialtyId?: string;

  @IsEnum(EMPLOYMENT_TYPES)
  employmentType!: EmploymentType;

  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(60)
  experienceYears?: number;

  @IsOptional()
  @IsString()
  @IsNotEmpty()
  @MaxLength(2000)
  bio?: string;

  @IsOptional()
  @IsString()
  @MaxLength(500)
  profilePhoto?: string;
}
