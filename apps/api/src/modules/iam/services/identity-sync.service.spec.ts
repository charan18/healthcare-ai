import { ForbiddenException, UnauthorizedException } from "@nestjs/common";
import type { ConfigService } from "@nestjs/config";
import type { PinoLogger } from "nestjs-pino";
import type { IdentityClaims } from "@hwp/types";

import { IdentitySyncService } from "./identity-sync.service";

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

function userRow(overrides: Record<string, unknown> = {}) {
  return {
    id: "user-1",
    auth0UserId: "auth0|user-1",
    email: "nurse@example.com",
    status: "ACTIVE",
    memberships: [],
    ...overrides,
  };
}

function build(
  options: {
    autoProvision?: boolean;
    repository?: Record<string, unknown>;
  } = {},
) {
  const usersRepository = {
    findByAuth0UserId: jest.fn().mockResolvedValue(null),
    findByEmail: jest.fn().mockResolvedValue(null),
    applyIdentitySync: jest.fn().mockResolvedValue(userRow()),
    findActiveOrganizationIdBySlug: jest.fn().mockResolvedValue("org-1"),
    provisionFromIdentity: jest.fn().mockResolvedValue(userRow()),
    ...options.repository,
  };
  const rolesRepository = {
    findIdByKey: jest.fn().mockResolvedValue("role-1"),
  };
  const config = {
    get: (key: string) =>
      key === "IAM_AUTO_PROVISION"
        ? (options.autoProvision ?? false)
        : "HEALTHCARE_PROFESSIONAL",
  } as unknown as ConfigService;
  const logger = {
    setContext: jest.fn(),
    info: jest.fn(),
    warn: jest.fn(),
  } as unknown as PinoLogger;

  const service = new IdentitySyncService(
    usersRepository as never,
    rolesRepository as never,
    config as never,
    logger,
  );
  return { service, usersRepository, rolesRepository };
}

describe("IdentitySyncService", () => {
  it("synchronizes a known identity and returns the minimal principal", async () => {
    const { service, usersRepository } = build({
      repository: { findByAuth0UserId: jest.fn().mockResolvedValue(userRow()) },
    });
    const principal = await service.resolvePrincipal(CLAIMS);

    expect(usersRepository.applyIdentitySync).toHaveBeenCalledWith(
      "user-1",
      CLAIMS,
    );
    expect(principal).toEqual({ id: "user-1", email: "nurse@example.com" });
  });

  it("allows an invited account to authenticate (invitation acceptance)", async () => {
    const { service } = build({
      repository: {
        findByAuth0UserId: jest
          .fn()
          .mockResolvedValue(userRow({ status: "INVITED" })),
        applyIdentitySync: jest
          .fn()
          .mockResolvedValue(userRow({ status: "INVITED" })),
      },
    });
    const principal = await service.resolvePrincipal(CLAIMS);
    expect(principal.id).toBe("user-1");
  });

  it("links a pre-provisioned account by verified email", async () => {
    const { service, usersRepository } = build({
      repository: {
        findByEmail: jest
          .fn()
          .mockResolvedValue(userRow({ auth0UserId: null })),
      },
    });
    await service.resolvePrincipal(CLAIMS);

    expect(usersRepository.applyIdentitySync).toHaveBeenCalledWith(
      "user-1",
      CLAIMS,
    );
  });

  it("refuses to link when the provider email is unverified", async () => {
    const { service } = build({
      repository: {
        findByEmail: jest
          .fn()
          .mockResolvedValue(userRow({ auth0UserId: null })),
      },
    });
    await expect(
      service.resolvePrincipal({ ...CLAIMS, emailVerified: false }),
    ).rejects.toBeInstanceOf(UnauthorizedException);
  });

  it("rejects an unknown identity when auto-provisioning is disabled", async () => {
    const { service } = build();
    await expect(service.resolvePrincipal(CLAIMS)).rejects.toBeInstanceOf(
      ForbiddenException,
    );
  });

  it("rejects an unknown identity without an organization claim even when enabled", async () => {
    const { service } = build({ autoProvision: true });
    await expect(service.resolvePrincipal(CLAIMS)).rejects.toBeInstanceOf(
      ForbiddenException,
    );
  });

  it("auto-provisions a first-login user with the default role", async () => {
    const claims = { ...CLAIMS, organizationSlug: "city-general-hospital" };
    const { service, usersRepository, rolesRepository } = build({
      autoProvision: true,
    });

    const principal = await service.resolvePrincipal(claims);

    expect(usersRepository.findActiveOrganizationIdBySlug).toHaveBeenCalledWith(
      "city-general-hospital",
    );
    expect(rolesRepository.findIdByKey).toHaveBeenCalledWith(
      "HEALTHCARE_PROFESSIONAL",
    );
    expect(usersRepository.provisionFromIdentity).toHaveBeenCalledWith(
      claims,
      "org-1",
      "role-1",
    );
    expect(principal.id).toBe("user-1");
  });

  it("rejects auto-provisioning into an unknown organization", async () => {
    const { service } = build({
      autoProvision: true,
      repository: {
        findActiveOrganizationIdBySlug: jest.fn().mockResolvedValue(null),
      },
    });
    await expect(
      service.resolvePrincipal({ ...CLAIMS, organizationSlug: "missing" }),
    ).rejects.toBeInstanceOf(ForbiddenException);
  });

  it("rejects a suspended account", async () => {
    const { service } = build({
      repository: {
        findByAuth0UserId: jest.fn().mockResolvedValue(userRow()),
        applyIdentitySync: jest
          .fn()
          .mockResolvedValue(userRow({ status: "SUSPENDED" })),
      },
    });
    await expect(service.resolvePrincipal(CLAIMS)).rejects.toBeInstanceOf(
      UnauthorizedException,
    );
  });

  it("rejects a deactivated account", async () => {
    const { service } = build({
      repository: {
        findByAuth0UserId: jest.fn().mockResolvedValue(userRow()),
        applyIdentitySync: jest
          .fn()
          .mockResolvedValue(userRow({ status: "DEACTIVATED" })),
      },
    });
    await expect(service.resolvePrincipal(CLAIMS)).rejects.toBeInstanceOf(
      UnauthorizedException,
    );
  });
});
