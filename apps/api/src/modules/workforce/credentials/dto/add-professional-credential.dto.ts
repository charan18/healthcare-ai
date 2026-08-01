import { IsDateString, IsOptional, IsUUID } from "class-validator";

export class AddProfessionalCredentialDto {
  @IsUUID("4")
  credentialId!: string;

  @IsOptional()
  @IsDateString()
  issuedAt?: string;

  @IsOptional()
  @IsDateString()
  expiresAt?: string;
}
