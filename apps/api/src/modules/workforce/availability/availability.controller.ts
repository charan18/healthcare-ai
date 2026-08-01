import {
  Body,
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Put,
} from "@nestjs/common";
import type { CurrentOrganization, PublicAvailability } from "@hwp/types";

import { CurrentOrganization as CurrentOrganizationDecorator } from "../../../common/decorators/current-organization.decorator";
import { CurrentUser } from "../../../common/decorators/current-user.decorator";
import { RequirePermissions } from "../../../common/decorators/permissions.decorator";
import type { CurrentUser as CurrentUserPayload } from "@hwp/types";
import { AvailabilityService } from "./availability.service";
import { UpsertAvailabilityDto } from "./dto/upsert-availability.dto";

/**
 * Availability endpoints.
 * Nested under organizations/:orgId/professionals/:professionalId/availability.
 */
@Controller({
  path: "organizations/:orgId/professionals/:professionalId/availability",
  version: "1",
})
export class AvailabilityController {
  constructor(private readonly availabilityService: AvailabilityService) {}

  @Get()
  @RequirePermissions("workforce.read")
  get(
    @CurrentOrganizationDecorator() context: CurrentOrganization,
    @Param("professionalId", ParseUUIDPipe) professionalId: string,
  ): Promise<PublicAvailability | null> {
    return this.availabilityService.get(professionalId, context.organizationId);
  }

  @Put()
  @RequirePermissions("workforce.self")
  upsert(
    @CurrentUser() currentUser: CurrentUserPayload,
    @CurrentOrganizationDecorator() context: CurrentOrganization,
    @Param("professionalId", ParseUUIDPipe) professionalId: string,
    @Body() dto: UpsertAvailabilityDto,
  ): Promise<PublicAvailability> {
    const canUpdateAny = context.permissions.includes("workforce.update");
    return this.availabilityService.upsert(
      professionalId,
      context.organizationId,
      dto,
      currentUser.id,
      canUpdateAny,
    );
  }
}
