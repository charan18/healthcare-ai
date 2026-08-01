import { IsInt, IsNotEmpty, IsString, MaxLength, Min } from "class-validator";

export class CreateDocumentDto {
  @IsString()
  @IsNotEmpty()
  @MaxLength(100)
  documentType!: string;

  @IsString()
  @IsNotEmpty()
  @MaxLength(500)
  name!: string;

  /** Opaque client-provided key (file path within the organization's bucket). */
  @IsString()
  @IsNotEmpty()
  @MaxLength(1000)
  storageKey!: string;

  @IsString()
  @IsNotEmpty()
  @MaxLength(200)
  mimeType!: string;

  @IsInt()
  @Min(1)
  sizeBytes!: number;
}
