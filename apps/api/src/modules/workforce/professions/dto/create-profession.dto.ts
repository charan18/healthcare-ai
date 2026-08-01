import {
  IsArray,
  IsBoolean,
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  IsUUID,
  Matches,
  Max,
  MaxLength,
  Min,
  MinLength,
} from "class-validator";

export class CreateProfessionDto {
  @IsString()
  @IsNotEmpty()
  @MinLength(2)
  @MaxLength(80)
  @Matches(/^[a-z0-9]+(?:_[a-z0-9]+)*$/, {
    message: "key must be lowercase alphanumeric with underscores",
  })
  key!: string;

  @IsString()
  @IsNotEmpty()
  @MinLength(2)
  @MaxLength(200)
  name!: string;

  @IsOptional()
  @IsString()
  @MaxLength(1000)
  description?: string;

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
