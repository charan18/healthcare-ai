import {
  IsDateString,
  IsNotEmpty,
  IsOptional,
  IsString,
  MaxLength,
} from "class-validator";

export class CreateRegistrationDto {
  @IsString()
  @IsNotEmpty()
  authorityId!: string;

  @IsString()
  @IsNotEmpty()
  @MaxLength(100)
  registrationNumber!: string;

  @IsDateString()
  issueDate!: string;

  @IsOptional()
  @IsDateString()
  expiryDate?: string;
}
