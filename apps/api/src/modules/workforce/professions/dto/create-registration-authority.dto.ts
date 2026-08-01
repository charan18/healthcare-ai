import {
  IsNotEmpty,
  IsOptional,
  IsString,
  Matches,
  MaxLength,
  MinLength,
} from "class-validator";

export class CreateRegistrationAuthorityDto {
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
  @MaxLength(2)
  @Matches(/^[A-Z]{2}$/, {
    message: "countryCode must be a 2-letter ISO country code",
  })
  countryCode?: string;

  @IsOptional()
  @IsString()
  @MaxLength(1000)
  description?: string;
}
