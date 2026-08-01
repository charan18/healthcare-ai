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
import type { PublicSpecialty } from "@hwp/types";

import { CurrentUser } from "../../../common/decorators/current-user.decorator";
import { RequirePermissions } from "../../../common/decorators/permissions.decorator";
import type { CurrentUser as CurrentUserPayload } from "@hwp/types";
import { CreateSpecialtyDto } from "./dto/create-specialty.dto";
import { UpdateSpecialtyDto } from "./dto/update-specialty.dto";
import { SpecialtiesService } from "./specialties.service";

/**
 * Specialty catalog endpoints.
 * Specialties are global catalog items shared across professions.
 */
@Controller({ path: "specialties", version: "1" })
export class SpecialtiesController {
  constructor(private readonly specialtiesService: SpecialtiesService) {}

  @Get()
  @RequirePermissions("specialty.read")
  findAll(): Promise<PublicSpecialty[]> {
    return this.specialtiesService.findAll();
  }

  @Get(":id")
  @RequirePermissions("specialty.read")
  findOne(@Param("id", ParseUUIDPipe) id: string): Promise<PublicSpecialty> {
    return this.specialtiesService.findById(id);
  }

  @Post()
  @RequirePermissions("specialty.manage")
  create(
    @CurrentUser() currentUser: CurrentUserPayload,
    @Body() dto: CreateSpecialtyDto,
  ): Promise<PublicSpecialty> {
    return this.specialtiesService.create(dto, currentUser.id);
  }

  @Patch(":id")
  @RequirePermissions("specialty.manage")
  update(
    @CurrentUser() currentUser: CurrentUserPayload,
    @Param("id", ParseUUIDPipe) id: string,
    @Body() dto: UpdateSpecialtyDto,
  ): Promise<PublicSpecialty> {
    return this.specialtiesService.update(id, dto, currentUser.id);
  }

  @Delete(":id")
  @HttpCode(HttpStatus.NO_CONTENT)
  @RequirePermissions("specialty.manage")
  async remove(
    @CurrentUser() currentUser: CurrentUserPayload,
    @Param("id", ParseUUIDPipe) id: string,
  ): Promise<void> {
    await this.specialtiesService.remove(id, currentUser.id);
  }
}
