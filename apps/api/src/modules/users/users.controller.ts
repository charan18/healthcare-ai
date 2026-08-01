import {
  Body,
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Patch,
  Query,
} from "@nestjs/common";
import type { CurrentOrganization, Paginated, PublicUser } from "@hwp/types";

import { CurrentOrganization as CurrentOrganizationDecorator } from "../../common/decorators/current-organization.decorator";
import { CurrentUser } from "../../common/decorators/current-user.decorator";
import { RequirePermissions } from "../../common/decorators/permissions.decorator";
import type { CurrentUser as CurrentUserPayload } from "@hwp/types";
import { ListUsersQueryDto } from "./dto/list-users-query.dto";
import { UpdateUserDto } from "./dto/update-user.dto";
import { UsersService } from "./users.service";

/**
 * User endpoints. HTTP only — no business logic.
 *
 * Organization-scoped routes read the organization exclusively from the
 * resolved context (validated membership), never from client input.
 */
@Controller({ path: "users", version: "1" })
export class UsersController {
  constructor(private readonly usersService: UsersService) {}

  /** Profile — available with or without an organization context. */
  @Get("me")
  getMe(
    @CurrentUser() currentUser: CurrentUserPayload,
    @CurrentOrganizationDecorator({ optional: true })
    context: CurrentOrganization | null,
  ): Promise<PublicUser> {
    return this.usersService.getMe(currentUser.id, context);
  }

  @Get()
  @RequirePermissions("user.read")
  listUsers(
    @CurrentOrganizationDecorator() context: CurrentOrganization,
    @Query() query: ListUsersQueryDto,
  ): Promise<Paginated<PublicUser>> {
    return this.usersService.listUsers(context.organizationId, query);
  }

  @Get(":id")
  @RequirePermissions("user.read")
  getUser(
    @CurrentOrganizationDecorator() context: CurrentOrganization,
    @Param("id", ParseUUIDPipe) id: string,
  ): Promise<PublicUser> {
    return this.usersService.getUser(context.organizationId, id);
  }

  @Patch(":id")
  @RequirePermissions("user.update")
  updateUser(
    @CurrentUser() currentUser: CurrentUserPayload,
    @CurrentOrganizationDecorator() context: CurrentOrganization,
    @Param("id", ParseUUIDPipe) id: string,
    @Body() dto: UpdateUserDto,
  ): Promise<PublicUser> {
    return this.usersService.updateUser(
      context.organizationId,
      id,
      dto,
      currentUser.id,
    );
  }
}
