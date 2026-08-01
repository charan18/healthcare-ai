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
import type { PublicProfession } from "@hwp/types";

import { CurrentUser } from "../../../common/decorators/current-user.decorator";
import { RequirePermissions } from "../../../common/decorators/permissions.decorator";
import type { CurrentUser as CurrentUserPayload } from "@hwp/types";
import { CreateProfessionDto } from "./dto/create-profession.dto";
import { UpdateProfessionDto } from "./dto/update-profession.dto";
import { ProfessionsService } from "./professions.service";

/**
 * Profession catalog endpoints. All mutations require profession.manage
 * (Hospital Admin / Platform Admin). Reads require profession.read.
 */
@Controller({ path: "professions", version: "1" })
export class ProfessionsController {
  constructor(private readonly professionsService: ProfessionsService) {}

  @Get()
  @RequirePermissions("profession.read")
  findAll(): Promise<PublicProfession[]> {
    return this.professionsService.findAll();
  }

  @Get(":id")
  @RequirePermissions("profession.read")
  findOne(@Param("id", ParseUUIDPipe) id: string): Promise<PublicProfession> {
    return this.professionsService.findById(id);
  }

  @Post()
  @RequirePermissions("profession.manage")
  create(
    @CurrentUser() currentUser: CurrentUserPayload,
    @Body() dto: CreateProfessionDto,
  ): Promise<PublicProfession> {
    return this.professionsService.create(dto, currentUser.id);
  }

  @Patch(":id")
  @RequirePermissions("profession.manage")
  update(
    @CurrentUser() currentUser: CurrentUserPayload,
    @Param("id", ParseUUIDPipe) id: string,
    @Body() dto: UpdateProfessionDto,
  ): Promise<PublicProfession> {
    return this.professionsService.update(id, dto, currentUser.id);
  }

  @Delete(":id")
  @HttpCode(HttpStatus.NO_CONTENT)
  @RequirePermissions("profession.manage")
  async remove(
    @CurrentUser() currentUser: CurrentUserPayload,
    @Param("id", ParseUUIDPipe) id: string,
  ): Promise<void> {
    await this.professionsService.remove(id, currentUser.id);
  }
}
