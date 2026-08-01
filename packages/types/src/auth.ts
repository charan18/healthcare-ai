import type { MembershipSummary } from "./organizations";
import type { PermissionKey, RoleKey } from "./permissions";

/**
 * Normalized identity claims produced by an IdentityProvider after
 * cryptographic access-token verification (ADR-0005).
 *
 * Provider-agnostic: Auth0 today; Clerk, WorkOS, Keycloak, Microsoft
 * Entra or Cognito tomorrow all map onto this contract. Business code
 * never sees provider-specific claim names.
 */
export interface IdentityClaims {
  /** Stable, unique user identifier at the identity provider (Auth0 `sub`). */
  providerUserId: string;
  /** Lowercased email address carried by the token. */
  email: string;
  /** Whether the provider has verified ownership of the email address. */
  emailVerified: boolean;
  firstName: string | null;
  lastName: string | null;
  phone: string | null;
  avatarUrl: string | null;
  /** Organization slug supplied via a namespaced custom claim, when present. */
  organizationSlug: string | null;
}

/**
 * Safe user representation — the platform owns this profile (the
 * identity provider only supplies `auth0UserId` on the User row).
 * Contains no credentials of any kind: none exist (ADR-0005).
 */
export interface PublicUser {
  id: string;
  email: string;
  firstName: string;
  lastName: string;
  phone: string | null;
  avatarUrl: string | null;
  status: "INVITED" | "ACTIVE" | "SUSPENDED" | "DEACTIVATED";
  lastLoginAt: string | null;
  /** Organizations the user belongs to, with the per-organization role. */
  memberships: MembershipSummary[];
  /** Effective roles in the ACTIVE organization context (request-scoped). */
  roles: RoleKey[];
  /** Effective permissions in the ACTIVE organization context (request-scoped). */
  permissions: PermissionKey[];
  createdAt: string;
  updatedAt: string;
}

/**
 * The authenticated principal attached to every request (ADR-0006).
 * Organization and role context live in CurrentOrganization — resolved
 * per request by the OrganizationContextGuard.
 */
export interface CurrentUser {
  id: string;
  email: string;
}
