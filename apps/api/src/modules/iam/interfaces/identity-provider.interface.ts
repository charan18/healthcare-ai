import type { IdentityClaims } from "@hwp/types";

/**
 * Identity provider port (ADR-0005).
 *
 * Business code — guards, services, modules — depends on this
 * interface, never on a vendor SDK. The current implementation is
 * `Auth0IdentityProvider`; replacing the vendor (Clerk, WorkOS,
 * Keycloak, Microsoft Entra, Cognito) means supplying another
 * implementation of this port, with zero changes downstream.
 */
export interface IdentityProvider {
  /**
   * Cryptographically verifies an access token and returns the
   * normalized identity claims.
   *
   * Implementations MUST validate the signature (asymmetric only),
   * issuer, audience and expiry, and MUST throw
   * `UnauthorizedException` on any verification failure. Client-side
   * claims are never trusted without this verification.
   */
  verifyAccessToken(token: string): Promise<IdentityClaims>;
}
