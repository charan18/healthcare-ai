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
import type { CurrentOrganization, PublicProfessionalSkill } from "@hwp/types";

import { CurrentOrganization as CurrentOrganizationDecorator } from "../../../common/decorators/current-organization.decorator";
import { CurrentUser } from "../../../common/decorators/current-user.decorator";
import { RequirePermissions } from "../../../common/decorators/permissions.decorator";
import type { CurrentUser as CurrentUserPayload } from "@hwp/types";
import { AddProfessionalSkillDto } from "./dto/add-professional-skill.dto";
import { ProfessionalSkillsService } from "./professional-skills.service";

/**
 * Professional skill attachment endpoints.
 * Nested under organizations/:orgId/professionals/:professionalId/skills.
 */
@Controller({
  path: "organizations/:orgId/professionals/:professionalId/skills",
  version: "1",
})
export class ProfessionalSkillsController {
  constructor(
    private readonly professionalSkillsService: ProfessionalSkillsService,
  ) {}

  @Post()
  @RequirePermissions("workforce.self")
  add(
    @CurrentUser() currentUser: CurrentUserPayload,
    @CurrentOrganizationDecorator() context: CurrentOrganization,
    @Param("professionalId", ParseUUIDPipe) professionalId: string,
    @Body() dto: AddProfessionalSkillDto,
  ): Promise<PublicProfessionalSkill> {
    const canUpdateAny = context.permissions.includes("workforce.update");
    return this.professionalSkillsService.add(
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
  ): Promise<PublicProfessionalSkill[]> {
    return this.professionalSkillsService.findAll(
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
    await this.professionalSkillsService.remove(
      id,
      professionalId,
      context.organizationId,
      currentUser.id,
      canUpdateAny,
    );
  }
}
