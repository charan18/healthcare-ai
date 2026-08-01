import {
  Body,
  Controller,
  Delete,
  ForbiddenException,
  Get,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
} from "@nestjs/common";
import type {
  CurrentOrganization,
  Paginated,
  PublicOrganization,
  PublicOrganizationSettings,
} from "@hwp/types";

import { CurrentOrganization as CurrentOrganizationDecorator } from "../../common/decorators/current-organization.decorator";
import { CurrentUser } from "../../common/decorators/current-user.decorator";
import { RequirePermissions } from "../../common/decorators/permissions.decorator";
import type { CurrentUser as CurrentUserPayload } from "@hwp/types";
import { CreateOrganizationDto } from "./dto/create-organization.dto";
import { ListOrganizationsQueryDto } from "./dto/list-organizations-query.dto";
import { UpdateOrganizationDto } from "./dto/update-organization.dto";
import { UpdateOrganizationSettingsDto } from "./dto/update-organization-settings.dto";
import { OrganizationsService } from "./organizations.service";

/**
 * Organization endpoints. HTTP only — no business logic.
 *
 * Tenant isolation is enforced upstream by the guard chain: for every
 * `:orgId` route the OrganizationContextGuard has already validated the
 * caller's membership (or SYSTEM-scope access) for exactly that
 * organization — a uniform 403 otherwise, which discloses nothing
 * about the organization's existence.
 */
@Controller({ path: "organizations", version: "1" })
export class OrganizationsController {
  constructor(private readonly organizationsService: OrganizationsService) {}

  /**
   * Self-service founding (ADR-0007): with
   * ALLOW_SELF_SERVICE_ORGANIZATIONS=true any authenticated user may
   * found an organization and becomes its first Hospital Admin. With
   * the flag disabled, only SYSTEM-scope access may create
   * organizations (platform provisioning, no automatic membership).
   */
  @Post()
  create(
    @CurrentUser() currentUser: CurrentUserPayload,
    @CurrentOrganizationDecorator({ optional: true })
    context: CurrentOrganization | null,
    @Body() dto: CreateOrganizationDto,
  ): Promise<PublicOrganization> {
    return this.organizationsService.create(
      dto,
      currentUser.id,
      context?.hasSystemAccess ?? false,
    );
  }

  /**
   * Default: the caller's own organizations (drives the org switcher —
   * must work without an active organization context).
   * `?scope=all`: platform directory, SYSTEM-scope access only.
   */
  @Get()
  list(
    @CurrentUser() currentUser: CurrentUserPayload,
    @CurrentOrganizationDecorator({ optional: true })
    context: CurrentOrganization | null,
    @Query() query: ListOrganizationsQueryDto,
  ): Promise<PublicOrganization[] | Paginated<PublicOrganization>> {
    if (query.scope === "all") {
      if (!context?.hasSystemAccess) {
        throw new ForbiddenException(
          "System access is required for the organization directory",
        );
      }
      return this.organizationsService.listAll(query);
    }
    return this.organizationsService.listMine(currentUser.id);
  }

  @Get(":orgId")
  @RequirePermissions("organization.read")
  getById(
    @Param("orgId", ParseUUIDPipe) orgId: string,
  ): Promise<PublicOrganization> {
    return this.organizationsService.getById(orgId);
  }

  /** Operational configuration (ADR-0007): timezone, currency, week start, … */
  @Get(":orgId/settings")
  @RequirePermissions("organization.settings.read")
  getSettings(
    @CurrentOrganizationDecorator() context: CurrentOrganization,
  ): Promise<PublicOrganizationSettings> {
    return this.organizationsService.getSettings(context.organizationId);
  }

  @Patch(":orgId/settings")
  @RequirePermissions("organization.settings.update")
  updateSettings(
    @CurrentUser() currentUser: CurrentUserPayload,
    @CurrentOrganizationDecorator() context: CurrentOrganization,
    @Body() dto: UpdateOrganizationSettingsDto,
  ): Promise<PublicOrganizationSettings> {
    return this.organizationsService.updateSettings(
      context.organizationId,
      dto,
      currentUser.id,
    );
  }

  @Patch(":orgId")
  @RequirePermissions("organization.update")
  update(
    @CurrentUser() currentUser: CurrentUserPayload,
    @Param("orgId", ParseUUIDPipe) orgId: string,
    @Body() dto: UpdateOrganizationDto,
  ): Promise<PublicOrganization> {
    return this.organizationsService.update(orgId, dto, currentUser.id);
  }

  /** Soft delete — `organization.delete` is platform-only by the seed matrix. */
  @Delete(":orgId")
  @RequirePermissions("organization.delete")
  async remove(
    @CurrentUser() currentUser: CurrentUserPayload,
    @Param("orgId", ParseUUIDPipe) orgId: string,
  ): Promise<PublicOrganization> {
    const organization = await this.organizationsService.getById(orgId);
    await this.organizationsService.remove(orgId, currentUser.id);
    return organization;
  }
}
