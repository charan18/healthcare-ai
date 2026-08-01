import { Injectable, NotFoundException } from "@nestjs/common";
import type { PermissionKey, PublicRole, RoleKey, RoleScope } from "@hwp/types";

import { PermissionsService } from "../permissions/permissions.service";
import { RolesRepository, type RoleWithPermissions } from "./roles.repository";

/**
 * Role & permission-catalog queries. Roles are data (seeded from
 * @hwp/types); authorization itself is always permission-based.
 */
@Injectable()
export class RolesService {
  constructor(
    private readonly rolesRepository: RolesRepository,
    private readonly permissionsService: PermissionsService,
  ) {}

  async listRoles(): Promise<PublicRole[]> {
    const roles = await this.rolesRepository.findAllWithPermissions();
    return roles.map((role) => this.toPublicRole(role));
  }

  async listRolePermissions(roleId: string): Promise<PermissionKey[]> {
    const role = await this.rolesRepository.findByIdWithPermissions(roleId);
    if (!role) {
      throw new NotFoundException("Role not found");
    }
    return [...(await this.permissionsService.getPermissionsForRole(roleId))];
  }

  async listPermissionCatalog() {
    const permissions = await this.permissionsService.listCatalog();
    return permissions.map((permission) => ({
      key: permission.key as PermissionKey,
      description: permission.description ?? "",
    }));
  }

  private toPublicRole(role: RoleWithPermissions): PublicRole {
    return {
      id: role.id,
      key: role.key as RoleKey,
      name: role.name,
      description: role.description,
      scope: role.scope as RoleScope,
      permissions: this.permissionKeys(role),
    };
  }

  private permissionKeys(role: RoleWithPermissions): PermissionKey[] {
    return role.rolePermissions.map((rp) => rp.permission.key as PermissionKey);
  }
}
