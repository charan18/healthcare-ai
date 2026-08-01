import { createParamDecorator, type ExecutionContext } from "@nestjs/common";
import type { CurrentUser as CurrentUserPayload } from "@hwp/types";

import type { AuthenticatedRequest } from "../types/authenticated-request";

/**
 * Injects the authenticated principal resolved by the JwtAuthGuard.
 * Works identically for web and mobile clients (bearer tokens).
 */
export const CurrentUser = createParamDecorator(
  (_data: unknown, ctx: ExecutionContext): CurrentUserPayload => {
    const request = ctx.switchToHttp().getRequest<AuthenticatedRequest>();
    return request.currentUser;
  },
);
