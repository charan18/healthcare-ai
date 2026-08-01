import { SetMetadata } from "@nestjs/common";
import type { PermissionKey } from "@hwp/types";

/**
 * Declares the permissions required to access a route.
 * Enforced by the global PermissionsGuard — authorization is
 * permission-based everywhere; role names never appear here.
 */
export const REQUIRED_PERMISSIONS_KEY = "requiredPermissions";
export const RequirePermissions = (
  ...permissions: PermissionKey[]
): ReturnType<typeof SetMetadata> =>
  SetMetadata(REQUIRED_PERMISSIONS_KEY, permissions);
