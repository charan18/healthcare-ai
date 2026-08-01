import {
  createParamDecorator,
  ForbiddenException,
  type ExecutionContext,
} from "@nestjs/common";
import type { CurrentOrganization as CurrentOrganizationPayload } from "@hwp/types";

import type { AuthenticatedRequest } from "../types/authenticated-request";

interface CurrentOrganizationOptions {
  /** Endpoints that also serve users without an organization (profile, org switcher). */
  optional?: boolean;
}

/**
 * Injects the resolved organization context (ADR-0006).
 *
 * The context is produced by the OrganizationContextGuard from a
 * validated membership — never from raw client input. Using this
 * decorator declares that the endpoint requires an active
 * organization; requests without one fail with 403 unless
 * `{ optional: true }` is passed (then `null` is returned).
 */
export const CurrentOrganization = createParamDecorator(
  (
    options: CurrentOrganizationOptions | undefined,
    context: ExecutionContext,
  ): CurrentOrganizationPayload | null => {
    const request = context.switchToHttp().getRequest<AuthenticatedRequest>();
    if (!request.organizationContext && !options?.optional) {
      throw new ForbiddenException(
        "An active organization is required for this action",
      );
    }
    return request.organizationContext;
  },
);
