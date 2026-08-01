import { Module } from "@nestjs/common";

import { Auth0Module } from "./auth0/auth0.module";
import { IdentitySyncService } from "./services/identity-sync.service";

/**
 * Identity & Access Management (ADR-0005).
 *
 * Authentication is delegated to the external identity provider behind
 * the IDENTITY_PROVIDER port; authorization (roles, permissions,
 * tenant isolation) stays in the platform's own modules, which never
 * depend on a vendor SDK.
 */
@Module({
  imports: [Auth0Module],
  providers: [IdentitySyncService],
  exports: [Auth0Module, IdentitySyncService],
})
export class IamModule {}
