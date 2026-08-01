import { Controller, Get, Param, ParseUUIDPipe } from "@nestjs/common";
import type { PermissionKey, PublicRole } from "@hwp/types";

import { RequirePermissions } from "../../common/decorators/permissions.decorator";
import { RolesService } from "./roles.service";

/** Role & permission catalog endpoints. HTTP only. */
@Controller({ path: "roles", version: "1" })
export class RolesController {
  constructor(private readonly rolesService: RolesService) {}

  @Get()
  @RequirePermissions("role.read")
  listRoles(): Promise<PublicRole[]> {
    return this.rolesService.listRoles();
  }

  @Get(":roleId/permissions")
  @RequirePermissions("role.read")
  listRolePermissions(
    @Param("roleId", ParseUUIDPipe) roleId: string,
  ): Promise<PermissionKey[]> {
    return this.rolesService.listRolePermissions(roleId);
  }
}
