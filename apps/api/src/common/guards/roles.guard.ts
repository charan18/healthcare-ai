import {
  type CanActivate,
  type ExecutionContext,
  ForbiddenException,
  Injectable,
} from "@nestjs/common";
import { Reflector } from "@nestjs/core";
import type { RoleKey } from "@hwp/types";

import { IS_PUBLIC_KEY } from "../decorators/public.decorator";
import { REQUIRED_ROLES_KEY } from "../decorators/roles.decorator";
import type { AuthenticatedRequest } from "../types/authenticated-request";

/**
 * Coarse role gate for exceptional routes where membership itself is
 * the rule. Feature authorization belongs in PermissionsGuard — check
 * permissions, not role names.
 *
 * Roles come from the resolved organization context (validated
 * membership), never from the token.
 */
@Injectable()
export class RolesGuard implements CanActivate {
  constructor(private readonly reflector: Reflector) {}

  canActivate(context: ExecutionContext): boolean {
    const isPublic = this.reflector.getAllAndOverride<boolean>(IS_PUBLIC_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);
    if (isPublic) {
      return true;
    }

    const required = this.reflector.getAllAndOverride<RoleKey[]>(
      REQUIRED_ROLES_KEY,
      [context.getHandler(), context.getClass()],
    );
    if (!required || required.length === 0) {
      return true;
    }

    const { organizationContext } = context
      .switchToHttp()
      .getRequest<AuthenticatedRequest>();
    if (!organizationContext) {
      throw new ForbiddenException(
        "An active organization is required for this action",
      );
    }
    const hasRole = organizationContext.roles.some((role) =>
      required.includes(role),
    );
    if (!hasRole) {
      throw new ForbiddenException("Insufficient role");
    }
    return true;
  }
}
