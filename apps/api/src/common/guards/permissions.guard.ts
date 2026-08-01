import {
  type CanActivate,
  type ExecutionContext,
  ForbiddenException,
  Injectable,
} from "@nestjs/common";
import { Reflector } from "@nestjs/core";
import type { PermissionKey } from "@hwp/types";

import { IS_PUBLIC_KEY } from "../decorators/public.decorator";
import { REQUIRED_PERMISSIONS_KEY } from "../decorators/permissions.decorator";
import type { AuthenticatedRequest } from "../types/authenticated-request";

/**
 * Global permission-based authorization guard.
 *
 * Routes declare requirements with @RequirePermissions(...). Effective
 * permissions come from the organization context resolved by the
 * OrganizationContextGuard (active membership roles ∪ SYSTEM-scope
 * roles) — never from the token and never from role names. When no
 * metadata is present the guard only requires an authenticated
 * principal (already enforced by JwtAuthGuard).
 */
@Injectable()
export class PermissionsGuard implements CanActivate {
  constructor(private readonly reflector: Reflector) {}

  canActivate(context: ExecutionContext): boolean {
    const isPublic = this.reflector.getAllAndOverride<boolean>(IS_PUBLIC_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);
    if (isPublic) {
      return true;
    }

    const required = this.reflector.getAllAndOverride<PermissionKey[]>(
      REQUIRED_PERMISSIONS_KEY,
      [context.getHandler(), context.getClass()],
    );
    if (!required || required.length === 0) {
      return true;
    }

    const { organizationContext } = context
      .switchToHttp()
      .getRequest<AuthenticatedRequest>();
    if (!organizationContext) {
      // Permissions only exist within an organization context — users
      // without one (e.g. not yet invited anywhere) cannot hold any.
      throw new ForbiddenException(
        "An active organization is required for this action",
      );
    }

    const granted = new Set(organizationContext.permissions);
    const missing = required.filter((permission) => !granted.has(permission));
    if (missing.length > 0) {
      throw new ForbiddenException("Insufficient permissions");
    }
    return true;
  }
}
