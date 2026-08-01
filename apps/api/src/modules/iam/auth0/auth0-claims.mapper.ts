import { Injectable, UnauthorizedException } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import type { JWTPayload } from "jose";
import type { IdentityClaims } from "@hwp/types";

import type { Environment } from "../../../config/env.validation";

/**
 * Maps a *verified* Auth0 JWT payload onto the provider-agnostic
 * `IdentityClaims` contract.
 *
 * Pure translation — no I/O and no vendor claim names leak past this
 * point. Standard OIDC claims (`email`, `given_name`, …) are read when
 * present; platform claims (`organization_slug`) are read exclusively from
 * the configured namespace (`AUTH0_CLAIMS_NAMESPACE`), which an Auth0
 * Action populates at token issuance.
 */
@Injectable()
export class Auth0ClaimsMapper {
  private readonly namespace: string;

  constructor(config: ConfigService<Environment, true>) {
    this.namespace = config.get("AUTH0_CLAIMS_NAMESPACE", { infer: true });
  }

  map(payload: JWTPayload): IdentityClaims {
    const providerUserId = payload.sub;
    if (!providerUserId) {
      throw new UnauthorizedException("Token is missing the subject claim");
    }

    const email =
      this.stringClaim(payload, "email") ??
      this.stringClaim(payload, this.namespaced("email"));
    if (!email) {
      throw new UnauthorizedException("Token is missing the email claim");
    }

    const name = this.stringClaim(payload, "name");
    const [nameFirst, ...nameRest] = name?.split(/\s+/) ?? [];

    return {
      providerUserId,
      email: email.toLowerCase(),
      emailVerified:
        this.booleanClaim(payload, "email_verified") ??
        this.booleanClaim(payload, this.namespaced("email_verified")) ??
        false,
      firstName:
        this.stringClaim(payload, "given_name") ??
        this.stringClaim(payload, this.namespaced("first_name")) ??
        nameFirst ??
        null,
      lastName:
        this.stringClaim(payload, "family_name") ??
        this.stringClaim(payload, this.namespaced("last_name")) ??
        (nameRest.length > 0 ? nameRest.join(" ") : null),
      phone: this.stringClaim(payload, "phone_number") ?? null,
      avatarUrl: this.stringClaim(payload, "picture") ?? null,
      organizationSlug:
        this.stringClaim(payload, this.namespaced("organization_slug")) ?? null,
    };
  }

  private namespaced(claim: string): string {
    return `${this.namespace}/${claim}`;
  }

  private stringClaim(payload: JWTPayload, key: string): string | undefined {
    const value: unknown = payload[key];
    return typeof value === "string" && value.length > 0 ? value : undefined;
  }

  private booleanClaim(payload: JWTPayload, key: string): boolean | undefined {
    const value: unknown = payload[key];
    return typeof value === "boolean" ? value : undefined;
  }
}
