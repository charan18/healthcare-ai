import {
  Body,
  Controller,
  Delete,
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
  PublicHealthcareProfessional,
  PublicHealthcareProfessionalDetail,
} from "@hwp/types";

import { CurrentOrganization as CurrentOrganizationDecorator } from "../../../common/decorators/current-organization.decorator";
import { CurrentUser } from "../../../common/decorators/current-user.decorator";
import { RequirePermissions } from "../../../common/decorators/permissions.decorator";
import type { CurrentUser as CurrentUserPayload } from "@hwp/types";
import { CreateHealthcareProfessionalDto } from "./dto/create-healthcare-professional.dto";
import { SearchHealthcareProfessionalsQueryDto } from "./dto/search-healthcare-professionals-query.dto";
import { UpdateHealthcareProfessionalDto } from "./dto/update-healthcare-professional.dto";
import { ProfessionalsService } from "./professionals.service";

/**
 * Healthcare professional profile endpoints.
 *
 * The organizationId comes exclusively from the resolved CurrentOrganization
 * context — the `:orgId` in the URL is consumed by the
 * OrganizationContextGuard only, never by handlers.
 */
@Controller({ path: "organizations/:orgId/professionals", version: "1" })
export class ProfessionalsController {
  constructor(private readonly professionalsService: ProfessionalsService) {}

  @Post()
  @RequirePermissions("workforce.create")
  create(
    @CurrentUser() currentUser: CurrentUserPayload,
    @CurrentOrganizationDecorator() context: CurrentOrganization,
    @Body() dto: CreateHealthcareProfessionalDto,
  ): Promise<PublicHealthcareProfessional> {
    return this.professionalsService.create(
      context.organizationId,
      dto,
      currentUser.id,
    );
  }

  @Get()
  @RequirePermissions("workforce.read")
  search(
    @CurrentOrganizationDecorator() context: CurrentOrganization,
    @Query() query: SearchHealthcareProfessionalsQueryDto,
  ): Promise<Paginated<PublicHealthcareProfessional>> {
    return this.professionalsService.search(context.organizationId, query);
  }

  @Get(":professionalId")
  @RequirePermissions("workforce.read")
  getDetail(
    @CurrentOrganizationDecorator() context: CurrentOrganization,
    @Param("professionalId", ParseUUIDPipe) professionalId: string,
  ): Promise<PublicHealthcareProfessionalDetail> {
    return this.professionalsService.getDetail(
      professionalId,
      context.organizationId,
    );
  }

  @Patch(":professionalId")
  @RequirePermissions("workforce.self")
  update(
    @CurrentUser() currentUser: CurrentUserPayload,
    @CurrentOrganizationDecorator() context: CurrentOrganization,
    @Param("professionalId", ParseUUIDPipe) professionalId: string,
    @Body() dto: UpdateHealthcareProfessionalDto,
  ): Promise<PublicHealthcareProfessional> {
    const canUpdateAny = context.permissions.includes("workforce.update");
    return this.professionalsService.update(
      professionalId,
      context.organizationId,
      dto,
      currentUser.id,
      canUpdateAny,
    );
  }

  @Delete(":professionalId")
  @RequirePermissions("workforce.delete")
  remove(
    @CurrentUser() currentUser: CurrentUserPayload,
    @CurrentOrganizationDecorator() context: CurrentOrganization,
    @Param("professionalId", ParseUUIDPipe) professionalId: string,
  ): Promise<PublicHealthcareProfessional> {
    return this.professionalsService.remove(
      professionalId,
      context.organizationId,
      currentUser.id,
    );
  }
}
