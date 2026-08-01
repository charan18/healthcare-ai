import {
  ArrayMaxSize,
  IsArray,
  IsEnum,
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  Max,
  MaxLength,
  Min,
} from "class-validator";
import { AVAILABILITY_STATUSES, type AvailabilityStatus } from "@hwp/types";

export class UpsertAvailabilityDto {
  @IsEnum(AVAILABILITY_STATUSES)
  status!: AvailabilityStatus;

  @IsOptional()
  @IsString()
  @IsNotEmpty()
  @MaxLength(100)
  preferredShift?: string | null;

  @IsOptional()
  @IsArray()
  @ArrayMaxSize(7)
  @IsInt({ each: true })
  @Min(1, { each: true })
  @Max(7, { each: true })
  preferredDays?: number[];

  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(168)
  maximumWeeklyHours?: number | null;

  @IsOptional()
  @IsInt()
  @Min(1)
  minimumNoticeHours?: number | null;

  @IsOptional()
  @IsString()
  @MaxLength(2000)
  notes?: string | null;
}
