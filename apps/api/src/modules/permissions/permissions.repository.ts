import { Injectable } from "@nestjs/common";
import type { PermissionKey } from "@hwp/types";

import { PrismaService } from "../../infrastructure/prisma/prisma.service";

/** Database access for permission resolution. No business logic. */
@Injectable()
export class PermissionsRepository {
  constructor(private readonly prisma: PrismaService) {}

  /** All permission keys granted to a role. */
  async findPermissionKeysForRole(roleId: string): Promise<PermissionKey[]> {
    const rows = await this.prisma.rolePermission.findMany({
      where: {
        deletedAt: null,
        roleId,
        permission: { deletedAt: null },
        role: { deletedAt: null },
      },
      select: { permission: { select: { key: true } } },
      distinct: ["permissionId"],
    });
    return rows.map((row) => row.permission.key as PermissionKey);
  }

  /** Full catalog (roles/permissions listing endpoints). */
  async findAll(): Promise<
    { key: PermissionKey; description: string | null }[]
  > {
    const rows = await this.prisma.permission.findMany({
      where: { deletedAt: null },
      select: { key: true, description: true },
      orderBy: { key: "asc" },
    });
    return rows.map((row) => ({
      key: row.key as PermissionKey,
      description: row.description,
    }));
  }
}
