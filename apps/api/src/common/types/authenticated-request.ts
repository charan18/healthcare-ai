import type { Request } from "express";
import type { CurrentOrganization, CurrentUser } from "@hwp/types";

/**
 * Express request after the guard chain has run:
 * JwtAuthGuard attaches `currentUser`; OrganizationContextGuard
 * attaches `organizationContext` (null when the user has no active
 * organization for this request).
 */
export interface AuthenticatedRequest extends Request {
  currentUser: CurrentUser;
  organizationContext: CurrentOrganization | null;
}
