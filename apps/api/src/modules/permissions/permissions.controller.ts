import { Controller, Get } from "@nestjs/common";
import type { PublicPermission } from "@hwp/types";

import { RequirePermissions } from "../../common/decorators/permissions.decorator";
import { PermissionsService } from "./permissions.service";

/** Permission catalog endpoint. HTTP only. */
@Controller({ path: "permissions", version: "1" })
export class PermissionsController {
  constructor(private readonly permissionsService: PermissionsService) {}

  @Get()
  @RequirePermissions("role.read")
  listCatalog(): Promise<PublicPermission[]> {
    return this.permissionsService.listCatalog();
  }
}
