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
import type { PublicRegistrationAuthority } from "@hwp/types";

import { CurrentUser } from "../../../common/decorators/current-user.decorator";
import { RequirePermissions } from "../../../common/decorators/permissions.decorator";
import type { CurrentUser as CurrentUserPayload } from "@hwp/types";
import { CreateRegistrationAuthorityDto } from "./dto/create-registration-authority.dto";
import { UpdateRegistrationAuthorityDto } from "./dto/update-registration-authority.dto";
import { RegistrationAuthoritiesService } from "./registration-authorities.service";

/**
 * Registration authority catalog endpoints.
 * Authorities are global catalog items — not scoped to an organization.
 */
@Controller({ path: "registration-authorities", version: "1" })
export class RegistrationAuthoritiesController {
  constructor(
    private readonly registrationAuthoritiesService: RegistrationAuthoritiesService,
  ) {}

  @Get()
  @RequirePermissions("profession.read")
  findAll(): Promise<PublicRegistrationAuthority[]> {
    return this.registrationAuthoritiesService.findAll();
  }

  @Get(":id")
  @RequirePermissions("profession.read")
  findOne(
    @Param("id", ParseUUIDPipe) id: string,
  ): Promise<PublicRegistrationAuthority> {
    return this.registrationAuthoritiesService.findById(id);
  }

  @Post()
  @RequirePermissions("profession.manage")
  create(
    @CurrentUser() currentUser: CurrentUserPayload,
    @Body() dto: CreateRegistrationAuthorityDto,
  ): Promise<PublicRegistrationAuthority> {
    return this.registrationAuthoritiesService.create(dto, currentUser.id);
  }

  @Patch(":id")
  @RequirePermissions("profession.manage")
  update(
    @CurrentUser() currentUser: CurrentUserPayload,
    @Param("id", ParseUUIDPipe) id: string,
    @Body() dto: UpdateRegistrationAuthorityDto,
  ): Promise<PublicRegistrationAuthority> {
    return this.registrationAuthoritiesService.update(id, dto, currentUser.id);
  }

  @Delete(":id")
  @HttpCode(HttpStatus.NO_CONTENT)
  @RequirePermissions("profession.manage")
  async remove(
    @CurrentUser() currentUser: CurrentUserPayload,
    @Param("id", ParseUUIDPipe) id: string,
  ): Promise<void> {
    await this.registrationAuthoritiesService.remove(id, currentUser.id);
  }
}
