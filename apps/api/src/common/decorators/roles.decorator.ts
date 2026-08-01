import { SetMetadata } from "@nestjs/common";
import type { RoleKey } from "@hwp/types";

/**
 * Coarse role gate for exceptional cases (e.g. platform-only routes).
 * Prefer RequirePermissions for all feature authorization.
 */
export const REQUIRED_ROLES_KEY = "requiredRoles";
export const Roles = (...roles: RoleKey[]): ReturnType<typeof SetMetadata> =>
  SetMetadata(REQUIRED_ROLES_KEY, roles);
