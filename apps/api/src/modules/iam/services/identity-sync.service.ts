import {
  ForbiddenException,
  Injectable,
  InternalServerErrorException,
  UnauthorizedException,
} from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { PinoLogger } from "nestjs-pino";
import type { CurrentUser, IdentityClaims } from "@hwp/types";

import type { Environment } from "../../../config/env.validation";
import { RolesRepository } from "../../roles/roles.repository";
import {
  UsersRepository,
  type UserWithMemberships,
} from "../../users/users.repository";

/**
 * Identity synchronization (ADR-0005, ADR-0006).
 *
 * The identity provider authenticates; this service reconciles every
 * verified identity with the platform-owned User record:
 *
 *   1. Known identity (`auth0UserId` match) → sync profile + lastLoginAt.
 *   2. Pre-provisioned account (verified-email match) → link the
 *      identity and sync the profile.
 *   3. Unknown identity → auto-provisioned only when IAM_AUTO_PROVISION
 *      is enabled AND the token carries an `organization_slug` claim;
 *      otherwise rejected. Accounts created by the invitation flow
 *      activate when the invitation is accepted — never here.
 *
 * The principal is deliberately minimal (`id`, `email`): organization,
 * role and permission context is resolved per request by the
 * OrganizationContextGuard. No business logic ever runs inside the
 * identity provider; nothing here trusts unverified client claims.
 */
@Injectable()
export class IdentitySyncService {
  constructor(
    private readonly usersRepository: UsersRepository,
    private readonly rolesRepository: RolesRepository,
    private readonly config: ConfigService<Environment, true>,
    private readonly logger: PinoLogger,
  ) {
    this.logger.setContext(IdentitySyncService.name);
  }

  async resolvePrincipal(claims: IdentityClaims): Promise<CurrentUser> {
    const user = await this.resolveUser(claims);

    // INVITED accounts may authenticate (to accept their invitation)
    // but hold no organization context until they do. Suspended and
    // deactivated accounts are rejected outright.
    if (user.status === "SUSPENDED" || user.status === "DEACTIVATED") {
      throw new UnauthorizedException("Account is not active");
    }

    return { id: user.id, email: user.email };
  }

  private async resolveUser(
    claims: IdentityClaims,
  ): Promise<UserWithMemberships> {
    const byIdentity = await this.usersRepository.findByAuth0UserId(
      claims.providerUserId,
    );
    if (byIdentity) {
      const user = await this.usersRepository.applyIdentitySync(
        byIdentity.id,
        claims,
      );
      this.logger.info({ userId: user.id }, "Identity synchronized");
      return user;
    }

    const byEmail = await this.usersRepository.findByEmail(claims.email);
    if (byEmail) {
      // Linking requires proof of email ownership at the provider —
      // otherwise anyone could claim a pre-provisioned account.
      if (!claims.emailVerified) {
        throw new UnauthorizedException(
          "Email address is not verified at the identity provider",
        );
      }
      const user = await this.usersRepository.applyIdentitySync(
        byEmail.id,
        claims,
      );
      this.logger.info(
        { userId: user.id },
        "Identity linked to pre-provisioned account",
      );
      return user;
    }

    if (
      this.config.get("IAM_AUTO_PROVISION", { infer: true }) &&
      claims.organizationSlug
    ) {
      const organizationId =
        await this.usersRepository.findActiveOrganizationIdBySlug(
          claims.organizationSlug,
        );
      if (!organizationId) {
        throw new ForbiddenException(
          "No active organization matches the identity",
        );
      }
      const roleId = await this.rolesRepository.findIdByKey(
        this.config.get("IAM_DEFAULT_ROLE_KEY", { infer: true }),
      );
      if (!roleId) {
        // Misconfiguration must fail loudly — never silently skip roles.
        throw new InternalServerErrorException(
          "Default provisioning role is not configured",
        );
      }
      const user = await this.usersRepository.provisionFromIdentity(
        claims,
        organizationId,
        roleId,
      );
      this.logger.info(
        { userId: user.id, organizationId },
        "Account provisioned on first login",
      );
      return user;
    }

    throw new ForbiddenException(
      "No account is provisioned for this identity. Contact your administrator.",
    );
  }
}
