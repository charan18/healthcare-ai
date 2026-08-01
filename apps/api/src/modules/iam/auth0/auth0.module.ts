import { Module } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";

import type { Environment } from "../../../config/env.validation";
import { IDENTITY_PROVIDER } from "../iam.constants";
import type { IdentityProvider } from "../interfaces/identity-provider.interface";
import { Auth0ClaimsMapper } from "./auth0-claims.mapper";
import { Auth0IdentityProvider } from "./auth0-identity-provider";

/**
 * Auth0 wiring for the IAM module. Everything vendor-specific lives in
 * this folder; the rest of the application only ever sees the
 * IDENTITY_PROVIDER token and the IdentityProvider port.
 */
@Module({
  providers: [
    Auth0ClaimsMapper,
    {
      provide: IDENTITY_PROVIDER,
      inject: [ConfigService, Auth0ClaimsMapper],
      useFactory: (
        config: ConfigService<Environment, true>,
        claimsMapper: Auth0ClaimsMapper,
      ): IdentityProvider =>
        new Auth0IdentityProvider(
          {
            issuer: config.get("AUTH0_ISSUER_URL", { infer: true }),
            audience: config.get("AUTH0_AUDIENCE", { infer: true }),
            clockToleranceSeconds: 30,
          },
          claimsMapper,
        ),
    },
  ],
  exports: [IDENTITY_PROVIDER],
})
export class Auth0Module {}
