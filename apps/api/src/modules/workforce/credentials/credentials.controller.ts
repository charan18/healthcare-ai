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
import type { PublicCredential } from "@hwp/types";

import { CurrentUser } from "../../../common/decorators/current-user.decorator";
import { RequirePermissions } from "../../../common/decorators/permissions.decorator";
import type { CurrentUser as CurrentUserPayload } from "@hwp/types";
import { CreateCredentialDto } from "./dto/create-credential.dto";
import { UpdateCredentialDto } from "./dto/update-credential.dto";
import { CredentialsService } from "./credentials.service";

/**
 * Credential catalog endpoints.
 * Credentials are global catalog items — not organization-scoped.
 */
@Controller({ path: "credentials", version: "1" })
export class CredentialsController {
  constructor(private readonly credentialsService: CredentialsService) {}

  @Get()
  @RequirePermissions("credential.read")
  findAll(): Promise<PublicCredential[]> {
    return this.credentialsService.findAll();
  }

  @Get(":id")
  @RequirePermissions("credential.read")
  findOne(@Param("id", ParseUUIDPipe) id: string): Promise<PublicCredential> {
    return this.credentialsService.findById(id);
  }

  @Post()
  @RequirePermissions("credential.manage")
  create(
    @CurrentUser() currentUser: CurrentUserPayload,
    @Body() dto: CreateCredentialDto,
  ): Promise<PublicCredential> {
    return this.credentialsService.create(dto, currentUser.id);
  }

  @Patch(":id")
  @RequirePermissions("credential.manage")
  update(
    @CurrentUser() currentUser: CurrentUserPayload,
    @Param("id", ParseUUIDPipe) id: string,
    @Body() dto: UpdateCredentialDto,
  ): Promise<PublicCredential> {
    return this.credentialsService.update(id, dto, currentUser.id);
  }

  @Delete(":id")
  @HttpCode(HttpStatus.NO_CONTENT)
  @RequirePermissions("credential.manage")
  async remove(
    @CurrentUser() currentUser: CurrentUserPayload,
    @Param("id", ParseUUIDPipe) id: string,
  ): Promise<void> {
    await this.credentialsService.remove(id, currentUser.id);
  }
}
