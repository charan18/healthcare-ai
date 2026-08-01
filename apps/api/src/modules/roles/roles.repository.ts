import { Injectable } from "@nestjs/common";
import type { Prisma } from "@prisma/client";

import { PrismaService } from "../../infrastructure/prisma/prisma.service";

export type RoleWithPermissions = Prisma.RoleGetPayload<{
  include: { rolePermissions: { include: { permission: true } } };
}>;

const roleWithPermissionsInclude = {
  rolePermissions: {
    where: { deletedAt: null, permission: { deletedAt: null } },
    include: { permission: true },
  },
} satisfies Prisma.RoleInclude;

/** Database access for roles. No business logic. */
@Injectable()
export class RolesRepository {
  constructor(private readonly prisma: PrismaService) {}

  /** All roles with their granted permissions (role administration). */
  async findAllWithPermissions(): Promise<RoleWithPermissions[]> {
    return this.prisma.role.findMany({
      where: { deletedAt: null },
      include: roleWithPermissionsInclude,
      orderBy: [{ scope: "asc" }, { key: "asc" }],
    });
  }

  async findByIdWithPermissions(
    id: string,
  ): Promise<RoleWithPermissions | null> {
    return this.prisma.role.findFirst({
      where: { id, deletedAt: null },
      include: roleWithPermissionsInclude,
    });
  }

  /** Internal id of a role by its stable key (provisioning). */
  async findIdByKey(key: string): Promise<string | null> {
    const role = await this.prisma.role.findFirst({
      where: { key, deletedAt: null },
      select: { id: true },
    });
    return role?.id ?? null;
  }
}
