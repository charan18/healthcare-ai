import {
  IsArray,
  IsBoolean,
  IsInt,
  IsOptional,
  IsString,
  IsUUID,
  MaxLength,
  Max,
  Min,
  MinLength,
} from "class-validator";

export class UpdateProfessionDto {
  @IsOptional()
  @IsString()
  @MinLength(2)
  @MaxLength(200)
  name?: string;

  @IsOptional()
  @IsString()
  @MaxLength(1000)
  description?: string | null;

  @IsOptional()
  @IsBoolean()
  isActive?: boolean;

  @IsOptional()
  @IsBoolean()
  requiresRegistration?: boolean;

  @IsOptional()
  @IsBoolean()
  requiresVerification?: boolean;

  @IsOptional()
  @IsInt()
  @Min(15)
  @Max(1440)
  defaultShiftDuration?: number;

  @IsOptional()
  @IsArray()
  @IsUUID("4", { each: true })
  defaultCredentialIds?: string[];

  @IsOptional()
  @IsArray()
  @IsUUID("4", { each: true })
  defaultSkillIds?: string[];
}
