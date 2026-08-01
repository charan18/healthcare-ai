import {
  type CanActivate,
  type ExecutionContext,
  Inject,
  Injectable,
  UnauthorizedException,
} from "@nestjs/common";
import { Reflector } from "@nestjs/core";
import type { Request } from "express";
import { PinoLogger } from "nestjs-pino";

import { IS_PUBLIC_KEY } from "../../../common/decorators/public.decorator";
import type { AuthenticatedRequest } from "../../../common/types/authenticated-request";
import { IDENTITY_PROVIDER } from "../iam.constants";
import type { IdentityProvider } from "../interfaces/identity-provider.interface";
import { IdentitySyncService } from "../services/identity-sync.service";

/**
 * Global authentication guard (ADR-0005).
 *
 * Verifies the Bearer access token through the identity provider port
 * (signature, issuer, audience, expiry), reconciles the identity with
 * the platform-owned user record, and attaches the authoritative
 * principal to the request. Roles and permissions are NEVER trusted
 * from the token. Routes opt out with @Public().
 */
@Injectable()
export class JwtAuthGuard implements CanActivate {
  constructor(
    @Inject(IDENTITY_PROVIDER)
    private readonly identityProvider: IdentityProvider,
    private readonly identitySync: IdentitySyncService,
    private readonly reflector: Reflector,
    private readonly logger: PinoLogger,
  ) {
    this.logger.setContext(JwtAuthGuard.name);
  }

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const isPublic = this.reflector.getAllAndOverride<boolean>(IS_PUBLIC_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);
    if (isPublic) {
      return true;
    }

    const request = context.switchToHttp().getRequest<Request>();
    const token = this.extractBearerToken(request);
    if (!token) {
      throw new UnauthorizedException("Missing bearer token");
    }

    const claims = await this.identityProvider
      .verifyAccessToken(token)
      .catch((error: unknown) => {
        // Log the failure class only — never the token or the header.
        this.logger.warn(
          { reason: error instanceof Error ? error.message : "unknown" },
          "JWT validation failed",
        );
        throw error;
      });

    const principal = await this.identitySync.resolvePrincipal(claims);
    (request as AuthenticatedRequest).currentUser = principal;
    this.logger.info({ userId: principal.id }, "Authentication success");
    return true;
  }

  private extractBearerToken(request: Request): string | null {
    const header = request.headers.authorization;
    if (!header || !header.startsWith("Bearer ")) {
      return null;
    }
    const token = header.slice("Bearer ".length).trim();
    return token.length > 0 ? token : null;
  }
}
