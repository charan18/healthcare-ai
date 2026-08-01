import { UnauthorizedException, type ExecutionContext } from "@nestjs/common";
import type { Reflector } from "@nestjs/core";
import type { PinoLogger } from "nestjs-pino";
import type { IdentityClaims } from "@hwp/types";

import { JwtAuthGuard } from "./jwt-auth.guard";

const CLAIMS: IdentityClaims = {
  providerUserId: "auth0|user-1",
  email: "nurse@example.com",
  emailVerified: true,
  firstName: "Nina",
  lastName: "Kaur",
  phone: null,
  avatarUrl: null,
  organizationSlug: null,
};

function httpContext(authorization?: string) {
  const request: { headers: Record<string, string>; currentUser?: unknown } = {
    headers: {},
  };
  if (authorization) {
    request.headers["authorization"] = authorization;
  }
  const context = {
    getHandler: () => ({}),
    getClass: () => ({}),
    switchToHttp: () => ({ getRequest: () => request }),
  } as unknown as ExecutionContext;
  return { context, request };
}

function build(options: { isPublic?: boolean } = {}) {
  const identityProvider = {
    verifyAccessToken: jest.fn().mockResolvedValue(CLAIMS),
  };
  const identitySync = {
    resolvePrincipal: jest.fn().mockResolvedValue({
      id: "user-1",
      email: "nurse@example.com",
    }),
  };
  const reflector = {
    getAllAndOverride: jest.fn().mockReturnValue(options.isPublic ?? false),
  } as unknown as Reflector;
  const logger = {
    setContext: jest.fn(),
    info: jest.fn(),
    warn: jest.fn(),
  } as unknown as PinoLogger;

  const guard = new JwtAuthGuard(
    identityProvider as never,
    identitySync as never,
    reflector,
    logger,
  );
  return { guard, identityProvider, identitySync };
}

describe("JwtAuthGuard", () => {
  it("allows public routes without a token", async () => {
    const { guard, identityProvider } = build({ isPublic: true });
    const { context } = httpContext();

    await expect(guard.canActivate(context)).resolves.toBe(true);
    expect(identityProvider.verifyAccessToken).not.toHaveBeenCalled();
  });

  it("rejects a missing bearer token", async () => {
    const { guard } = build();
    await expect(
      guard.canActivate(httpContext().context),
    ).rejects.toBeInstanceOf(UnauthorizedException);
  });

  it("rejects a non-bearer authorization header", async () => {
    const { guard } = build();
    await expect(
      guard.canActivate(httpContext("Basic abc123").context),
    ).rejects.toBeInstanceOf(UnauthorizedException);
  });

  it("verifies the token and attaches the principal", async () => {
    const { guard, identityProvider, identitySync } = build();
    const { context, request } = httpContext("Bearer valid-token");

    await expect(guard.canActivate(context)).resolves.toBe(true);
    expect(identityProvider.verifyAccessToken).toHaveBeenCalledWith(
      "valid-token",
    );
    expect(identitySync.resolvePrincipal).toHaveBeenCalledWith(CLAIMS);
    expect(request.currentUser).toEqual({
      id: "user-1",
      email: "nurse@example.com",
    });
  });

  it("propagates provider verification failures", async () => {
    const { guard, identityProvider } = build();
    identityProvider.verifyAccessToken.mockRejectedValue(
      new UnauthorizedException("Invalid or expired access token"),
    );

    await expect(
      guard.canActivate(httpContext("Bearer bad-token").context),
    ).rejects.toBeInstanceOf(UnauthorizedException);
  });
});
