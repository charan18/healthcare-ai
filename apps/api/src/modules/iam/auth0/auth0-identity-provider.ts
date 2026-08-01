import { UnauthorizedException } from "@nestjs/common";
import { createRemoteJWKSet, jwtVerify, type JWTVerifyGetKey } from "jose";
import type { IdentityClaims } from "@hwp/types";

import type { IdentityProvider } from "../interfaces/identity-provider.interface";
import type { Auth0ClaimsMapper } from "./auth0-claims.mapper";

export interface Auth0ProviderConfig {
  /** Expected `iss`, e.g. "https://tenant.us.auth0.com/" (trailing slash). */
  issuer: string;
  /** Expected `aud` — the Auth0 API identifier. */
  audience: string;
  /** Leeway (seconds) for `exp`/`iat` clock skew. */
  clockToleranceSeconds: number;
}

/**
 * Auth0 implementation of the identity provider port.
 *
 * Verifies RS256 access tokens against the tenant's JWKS endpoint with
 * issuer, audience and expiry validation (jose handles JWKS caching
 * and kid rotation). The JWKS resolver is injectable so tests can
 * substitute a local key set — no network, no mocking of internals.
 */
export class Auth0IdentityProvider implements IdentityProvider {
  private readonly jwks: JWTVerifyGetKey;

  constructor(
    private readonly config: Auth0ProviderConfig,
    private readonly claimsMapper: Auth0ClaimsMapper,
    jwks?: JWTVerifyGetKey,
  ) {
    this.jwks =
      jwks ??
      createRemoteJWKSet(new URL(".well-known/jwks.json", this.config.issuer));
  }

  async verifyAccessToken(token: string): Promise<IdentityClaims> {
    try {
      const { payload } = await jwtVerify(token, this.jwks, {
        issuer: this.config.issuer,
        audience: this.config.audience,
        clockTolerance: this.config.clockToleranceSeconds,
        algorithms: ["RS256"],
      });
      return this.claimsMapper.map(payload);
    } catch (error) {
      // Mapping failures are already HTTP-shaped; verification failures
      // are collapsed into a single 401 — details never leak to clients.
      if (error instanceof UnauthorizedException) {
        throw error;
      }
      throw new UnauthorizedException("Invalid or expired access token");
    }
  }
}
