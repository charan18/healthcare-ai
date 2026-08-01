import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Post,
} from "@nestjs/common";
import type {
  CurrentOrganization,
  PublicProfessionalCredential,
} from "@hwp/types";

import { CurrentOrganization as CurrentOrganizationDecorator } from "../../../common/decorators/current-organization.decorator";
import { CurrentUser } from "../../../common/decorators/current-user.decorator";
import { RequirePermissions } from "../../../common/decorators/permissions.decorator";
import type { CurrentUser as CurrentUserPayload } from "@hwp/types";
import { AddProfessionalCredentialDto } from "./dto/add-professional-credential.dto";
import { ProfessionalCredentialsService } from "./professional-credentials.service";

/**
 * Professional credential attachment endpoints.
 * Nested under organizations/:orgId/professionals/:professionalId/credentials.
 */
@Controller({
  path: "organizations/:orgId/professionals/:professionalId/credentials",
  version: "1",
})
export class ProfessionalCredentialsController {
  constructor(
    private readonly professionalCredentialsService: ProfessionalCredentialsService,
  ) {}

  @Post()
  @RequirePermissions("workforce.self")
  add(
    @CurrentUser() currentUser: CurrentUserPayload,
    @CurrentOrganizationDecorator() context: CurrentOrganization,
    @Param("professionalId", ParseUUIDPipe) professionalId: string,
    @Body() dto: AddProfessionalCredentialDto,
  ): Promise<PublicProfessionalCredential> {
    const canUpdateAny = context.permissions.includes("workforce.update");
    return this.professionalCredentialsService.add(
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
  ): Promise<PublicProfessionalCredential[]> {
    return this.professionalCredentialsService.findAll(
      professionalId,
      context.organizationId,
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
    await this.professionalCredentialsService.remove(
      id,
      professionalId,
      context.organizationId,
      currentUser.id,
      canUpdateAny,
    );
  }
}
