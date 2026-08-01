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
import type { PublicSkill } from "@hwp/types";

import { CurrentUser } from "../../../common/decorators/current-user.decorator";
import { RequirePermissions } from "../../../common/decorators/permissions.decorator";
import type { CurrentUser as CurrentUserPayload } from "@hwp/types";
import { CreateSkillDto } from "./dto/create-skill.dto";
import { UpdateSkillDto } from "./dto/update-skill.dto";
import { SkillsService } from "./skills.service";

/**
 * Skill catalog endpoints.
 * Skills are global catalog items — not organization-scoped.
 */
@Controller({ path: "skills", version: "1" })
export class SkillsController {
  constructor(private readonly skillsService: SkillsService) {}

  @Get()
  @RequirePermissions("skill.read")
  findAll(): Promise<PublicSkill[]> {
    return this.skillsService.findAll();
  }

  @Get(":id")
  @RequirePermissions("skill.read")
  findOne(@Param("id", ParseUUIDPipe) id: string): Promise<PublicSkill> {
    return this.skillsService.findById(id);
  }

  @Post()
  @RequirePermissions("skill.manage")
  create(
    @CurrentUser() currentUser: CurrentUserPayload,
    @Body() dto: CreateSkillDto,
  ): Promise<PublicSkill> {
    return this.skillsService.create(dto, currentUser.id);
  }

  @Patch(":id")
  @RequirePermissions("skill.manage")
  update(
    @CurrentUser() currentUser: CurrentUserPayload,
    @Param("id", ParseUUIDPipe) id: string,
    @Body() dto: UpdateSkillDto,
  ): Promise<PublicSkill> {
    return this.skillsService.update(id, dto, currentUser.id);
  }

  @Delete(":id")
  @HttpCode(HttpStatus.NO_CONTENT)
  @RequirePermissions("skill.manage")
  async remove(
    @CurrentUser() currentUser: CurrentUserPayload,
    @Param("id", ParseUUIDPipe) id: string,
  ): Promise<void> {
    await this.skillsService.remove(id, currentUser.id);
  }
}
