import {
  IsBoolean,
  IsInt,
  IsObject,
  IsOptional,
  IsString,
  Matches,
  Max,
  MaxLength,
  Min,
} from "class-validator";

/**
 * Updatable organization settings (ADR-0007) — all fields optional.
 * `timezone` is additionally validated against the IANA database in the
 * service layer.
 */
export class UpdateOrganizationSettingsDto {
  @IsOptional()
  @IsString()
  @MaxLength(64)
  timezone?: string;

  /** ISO-4217 currency code. */
  @IsOptional()
  @Matches(/^[A-Z]{3}$/, {
    message: "currency must be a three-letter ISO-4217 code",
  })
  currency?: string;

  /** First day of the work week: 0 = Sunday … 6 = Saturday. */
  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(6)
  weekStart?: number;

  @IsOptional()
  @IsBoolean()
  shiftApprovalRequired?: boolean;

  /** Per-channel notification defaults (channel → enabled). */
  @IsOptional()
  @IsObject()
  notificationDefaults?: Record<string, unknown>;
}
