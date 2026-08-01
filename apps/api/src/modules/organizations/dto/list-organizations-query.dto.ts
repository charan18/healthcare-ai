import { Type } from "class-transformer";
import {
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  Max,
  MaxLength,
  Min,
} from "class-validator";

/** Scope of the listing. `all` is the platform directory (SYSTEM-scope only). */
export const ORGANIZATION_LIST_SCOPES = ["mine", "all"] as const;
export type OrganizationListScope = (typeof ORGANIZATION_LIST_SCOPES)[number];

export class ListOrganizationsQueryDto {
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  page: number = 1;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  pageSize: number = 20;

  @IsOptional()
  @IsString()
  @MaxLength(200)
  search?: string;

  @IsOptional()
  @IsIn(ORGANIZATION_LIST_SCOPES)
  scope?: OrganizationListScope;
}
