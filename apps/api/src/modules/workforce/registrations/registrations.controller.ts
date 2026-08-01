import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
} from "@nestjs/common";
import type { CurrentOrganization, PublicRegistration } from "@hwp/types";

import { CurrentOrganization as CurrentOrganizationDecorator } from "../../../common/decorators/current-organization.decorator";
import { CurrentUser } from "../../../common/decorators/current-user.decorator";
import { RequirePermissions } from "../../../common/decorators/permissions.decorator";
import type { CurrentUser as CurrentUserPayload } from "@hwp/types";
import { CreateRegistrationDto } from "./dto/create-registration.dto";
import { UpdateRegistrationDto } from "./dto/update-registration.dto";
import { RegistrationsService } from "./registrations.service";

/**
 * Professional registration endpoints.
 *
 * Nested under organizations/:orgId/professionals/:professionalId.
 * The verify sub-resource uses POST :id/approve and POST :id/reject.
 */
@Controller({
  path: "organizations/:orgId/professionals/:professionalId/registrations",
  version: "1",
})
export class RegistrationsController {
  constructor(private readonly registrationsService: RegistrationsService) {}

  @Post()
  @RequirePermissions("workforce.self")
  create(
    @CurrentUser() currentUser: CurrentUserPayload,
    @CurrentOrganizationDecorator() context: CurrentOrganization,
    @Param("professionalId", ParseUUIDPipe) professionalId: string,
    @Body() dto: CreateRegistrationDto,
  ): Promise<PublicRegistration> {
    const canUpdateAny = context.permissions.includes("workforce.update");
    return this.registrationsService.create(
      professionalId,
      context.organizationId,
      dto,
      currentUser.id,
      canUpdateAny,
    );
  }

  @Get()
  @RequirePermissions("workforce.read")
  findAll(
    @CurrentOrganizationDecorator() context: CurrentOrganization,
    @Param("professionalId", ParseUUIDPipe) professionalId: string,
  ): Promise<PublicRegistration[]> {
    return this.registrationsService.findAll(
      professionalId,
      context.organizationId,
    );
  }

  @Get(":id")
  @RequirePermissions("workforce.read")
  findOne(
    @CurrentOrganizationDecorator() context: CurrentOrganization,
    @Param("professionalId", ParseUUIDPipe) professionalId: string,
    @Param("id", ParseUUIDPipe) id: string,
  ): Promise<PublicRegistration> {
    return this.registrationsService.findOne(
      id,
      professionalId,
      context.organizationId,
    );
  }

  @Patch(":id")
  @RequirePermissions("workforce.self")
  update(
    @CurrentUser() currentUser: CurrentUserPayload,
    @CurrentOrganizationDecorator() context: CurrentOrganization,
    @Param("professionalId", ParseUUIDPipe) professionalId: string,
    @Param("id", ParseUUIDPipe) id: string,
    @Body() dto: UpdateRegistrationDto,
  ): Promise<PublicRegistration> {
    const canUpdateAny = context.permissions.includes("workforce.update");
    return this.registrationsService.update(
      id,
      professionalId,
      context.organizationId,
      dto,
      currentUser.id,
      canUpdateAny,
    );
  }

  @Post(":id/approve")
  @RequirePermissions("workforce.verify")
  approve(
    @CurrentUser() currentUser: CurrentUserPayload,
    @CurrentOrganizationDecorator() context: CurrentOrganization,
    @Param("professionalId", ParseUUIDPipe) professionalId: string,
    @Param("id", ParseUUIDPipe) id: string,
  ): Promise<PublicRegistration> {
    return this.registrationsService.verify(
      id,
      professionalId,
      context.organizationId,
      "approve",
      currentUser.id,
    );
  }

  @Post(":id/reject")
  @RequirePermissions("workforce.verify")
  reject(
    @CurrentUser() currentUser: CurrentUserPayload,
    @CurrentOrganizationDecorator() context: CurrentOrganization,
    @Param("professionalId", ParseUUIDPipe) professionalId: string,
    @Param("id", ParseUUIDPipe) id: string,
    @Body() body: { reason?: string },
  ): Promise<PublicRegistration> {
    return this.registrationsService.verify(
      id,
      professionalId,
      context.organizationId,
      "reject",
      currentUser.id,
      body.reason,
    );
  }

  @Delete(":id")
  @HttpCode(HttpStatus.NO_CONTENT)
  @RequirePermissions("workforce.self")
  async remove(
    @CurrentUser() currentUser: CurrentUserPayload,
    @CurrentOrganizationDecorator() context: CurrentOrganization,
    @Param("professionalId", ParseUUIDPipe) professionalId: string,
    @Param("id", ParseUUIDPipe) id: string,
  ): Promise<void> {
    const canUpdateAny = context.permissions.includes("workforce.update");
    await this.registrationsService.remove(
      id,
      professionalId,
      context.organizationId,
      currentUser.id,
      canUpdateAny,
    );
  }
}
