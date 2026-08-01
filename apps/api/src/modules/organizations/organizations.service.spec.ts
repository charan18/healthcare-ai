import {
  ConflictException,
  ForbiddenException,
  NotFoundException,
  UnprocessableEntityException,
} from "@nestjs/common";
import type { ConfigService } from "@nestjs/config";

import { DOMAIN_EVENTS } from "../../common/events/domain-events";
import { OrganizationsService } from "./organizations.service";

function organizationRow(overrides: Record<string, unknown> = {}) {
  return {
    id: "org-1",
    name: "City General Hospital",
    slug: "city-general-hospital",
    registrationNumber: "CGH-2026-0001",
    email: "info@citygeneral.example",
    phone: null,
    address: null,
    status: "ACTIVE",
    createdAt: new Date("2026-01-01T00:00:00Z"),
    updatedAt: new Date("2026-01-01T00:00:00Z"),
    deletedAt: null,
    ...overrides,
  };
}

function settingsRow(overrides: Record<string, unknown> = {}) {
  return {
    id: "settings-1",
    organizationId: "org-1",
    timezone: "UTC",
    currency: "USD",
    weekStart: 1,
    shiftApprovalRequired: false,
    notificationDefaults: {},
    createdAt: new Date("2026-01-01T00:00:00Z"),
    updatedAt: new Date("2026-01-01T00:00:00Z"),
    ...overrides,
  };
}

function build(
  overrides: {
    organizations?: Record<string, unknown>;
    memberships?: Record<string, unknown>;
    transactionError?: unknown;
    env?: Record<string, unknown>;
  } = {},
) {
  const organizationsRepository = {
    create: jest.fn().mockResolvedValue(organizationRow()),
    createSettings: jest.fn().mockResolvedValue(settingsRow()),
    findSettings: jest.fn().mockResolvedValue(settingsRow()),
    updateSettings: jest
      .fn()
      .mockResolvedValue(settingsRow({ timezone: "Europe/Berlin" })),
    findBySlug: jest.fn().mockResolvedValue(null),
    findById: jest.fn().mockResolvedValue(organizationRow()),
    findManyForUser: jest.fn().mockResolvedValue([organizationRow()]),
    findManyPaginated: jest.fn().mockResolvedValue([1, [organizationRow()]]),
    update: jest.fn().mockResolvedValue(organizationRow({ name: "Renamed" })),
    softRemove: jest.fn().mockResolvedValue(undefined),
    ...overrides.organizations,
  };
  const membershipsRepository = {
    findOrganizationRoleByKey: jest
      .fn()
      .mockResolvedValue({ id: "role-admin" }),
    create: jest.fn().mockResolvedValue({ id: "membership-1" }),
    ...overrides.memberships,
  };
  const prisma = {
    $transaction: jest.fn(async (callback: (tx: unknown) => unknown) => {
      if (overrides.transactionError) {
        throw overrides.transactionError;
      }
      return callback({ __tx: true });
    }),
  };
  const config = {
    get: (key: string) =>
      key === "ALLOW_SELF_SERVICE_ORGANIZATIONS"
        ? (overrides.env?.["ALLOW_SELF_SERVICE_ORGANIZATIONS"] ?? true)
        : undefined,
  } as unknown as ConfigService;
  const events = { publish: jest.fn().mockResolvedValue(undefined) };

  const service = new OrganizationsService(
    organizationsRepository as never,
    membershipsRepository as never,
    prisma as never,
    config as never,
    events as never,
  );
  return { service, organizationsRepository, membershipsRepository, events };
}

describe("OrganizationsService.create", () => {
  it("creates the organization, its settings and the founder membership atomically", async () => {
    const { service, organizationsRepository, membershipsRepository, events } =
      build();
    const result = await service.create(
      { name: "City General Hospital", slug: "city-general-hospital" },
      "user-1",
      false,
    );

    expect(organizationsRepository.create).toHaveBeenCalledWith(
      expect.objectContaining({
        slug: "city-general-hospital",
        createdBy: "user-1",
      }),
      expect.anything(),
    );
    expect(organizationsRepository.createSettings).toHaveBeenCalledWith(
      "org-1",
      "user-1",
      expect.anything(),
    );
    expect(membershipsRepository.create).toHaveBeenCalledWith(
      expect.objectContaining({
        userId: "user-1",
        organizationId: "org-1",
        roleIds: ["role-admin"],
        status: "ACTIVE",
      }),
      expect.anything(),
    );
    expect(result.slug).toBe("city-general-hospital");
    expect(events.publish).toHaveBeenCalledWith(
      expect.objectContaining({
        name: DOMAIN_EVENTS.ORGANIZATION_CREATED,
        metadata: expect.objectContaining({ founderMembership: true }),
      }),
    );
  });

  it("rejects a duplicate slug with a conflict", async () => {
    const { service } = build({
      organizations: {
        findBySlug: jest.fn().mockResolvedValue(organizationRow()),
      },
    });
    await expect(
      service.create(
        { name: "Copy", slug: "city-general-hospital" },
        "user-1",
        false,
      ),
    ).rejects.toBeInstanceOf(ConflictException);
  });

  it("forbids founding when self-service is disabled and the caller lacks system access", async () => {
    const { service, organizationsRepository } = build({
      env: { ALLOW_SELF_SERVICE_ORGANIZATIONS: false },
    });
    await expect(
      service.create({ name: "Nope", slug: "nope" }, "user-1", false),
    ).rejects.toBeInstanceOf(ForbiddenException);
    expect(organizationsRepository.create).not.toHaveBeenCalled();
  });

  it("provisions without a founder membership when self-service is disabled (system access)", async () => {
    const { service, organizationsRepository, membershipsRepository } = build({
      env: { ALLOW_SELF_SERVICE_ORGANIZATIONS: false },
    });
    const result = await service.create(
      { name: "Provisioned", slug: "provisioned" },
      "platform-1",
      true,
    );

    expect(result.slug).toBe("city-general-hospital");
    expect(organizationsRepository.create).toHaveBeenCalled();
    expect(organizationsRepository.createSettings).toHaveBeenCalled();
    expect(membershipsRepository.create).not.toHaveBeenCalled();
    expect(
      membershipsRepository.findOrganizationRoleByKey,
    ).not.toHaveBeenCalled();
  });
});

describe("OrganizationsService administration", () => {
  it("lists the caller's own organizations", async () => {
    const { service, organizationsRepository } = build();
    const result = await service.listMine("user-1");
    expect(organizationsRepository.findManyForUser).toHaveBeenCalledWith(
      "user-1",
    );
    expect(result).toHaveLength(1);
    expect(result[0]?.slug).toBe("city-general-hospital");
  });

  it("lists the platform directory paginated", async () => {
    const { service, organizationsRepository } = build();
    const result = await service.listAll({ page: 2, pageSize: 10 });
    expect(organizationsRepository.findManyPaginated).toHaveBeenCalledWith({
      skip: 10,
      take: 10,
    });
    expect(result.totalPages).toBe(1);
  });

  it("throws NotFound when getting a missing organization", async () => {
    const { service } = build({
      organizations: { findById: jest.fn().mockResolvedValue(null) },
    });
    await expect(service.getById("org-9")).rejects.toBeInstanceOf(
      NotFoundException,
    );
  });

  it("updates organization details and publishes the event", async () => {
    const { service, organizationsRepository, events } = build();
    const result = await service.update("org-1", { name: "Renamed" }, "user-1");
    expect(organizationsRepository.update).toHaveBeenCalledWith(
      "org-1",
      expect.objectContaining({ name: "Renamed", updatedBy: "user-1" }),
    );
    expect(result.name).toBe("Renamed");
    expect(events.publish).toHaveBeenCalledWith(
      expect.objectContaining({
        name: DOMAIN_EVENTS.ORGANIZATION_UPDATED,
        metadata: { changedFields: ["name"] },
      }),
    );
  });

  it("soft-deletes an organization and publishes the event", async () => {
    const { service, organizationsRepository, events } = build();
    await service.remove("org-1", "user-1");
    expect(organizationsRepository.softRemove).toHaveBeenCalledWith(
      "org-1",
      "user-1",
    );
    expect(events.publish).toHaveBeenCalledWith(
      expect.objectContaining({ name: DOMAIN_EVENTS.ORGANIZATION_DEACTIVATED }),
    );
  });

  it("throws NotFound when deleting a missing organization", async () => {
    const { service } = build({
      organizations: { findById: jest.fn().mockResolvedValue(null) },
    });
    await expect(service.remove("org-9", "user-1")).rejects.toBeInstanceOf(
      NotFoundException,
    );
  });
});

describe("OrganizationsService settings", () => {
  it("returns the organization settings", async () => {
    const { service } = build();
    const settings = await service.getSettings("org-1");
    expect(settings).toMatchObject({
      organizationId: "org-1",
      timezone: "UTC",
      currency: "USD",
      weekStart: 1,
      shiftApprovalRequired: false,
    });
  });

  it("throws NotFound when settings are missing", async () => {
    const { service } = build({
      organizations: { findSettings: jest.fn().mockResolvedValue(null) },
    });
    await expect(service.getSettings("org-9")).rejects.toBeInstanceOf(
      NotFoundException,
    );
  });

  it("updates settings and publishes the event", async () => {
    const { service, organizationsRepository, events } = build();
    const settings = await service.updateSettings(
      "org-1",
      { timezone: "Europe/Berlin", weekStart: 1, shiftApprovalRequired: true },
      "user-1",
    );
    expect(organizationsRepository.updateSettings).toHaveBeenCalledWith(
      "org-1",
      expect.objectContaining({
        timezone: "Europe/Berlin",
        shiftApprovalRequired: true,
        updatedBy: "user-1",
      }),
    );
    expect(settings.timezone).toBe("Europe/Berlin");
    expect(events.publish).toHaveBeenCalledWith(
      expect.objectContaining({
        name: DOMAIN_EVENTS.ORGANIZATION_SETTINGS_UPDATED,
        metadata: {
          changedFields: ["timezone", "weekStart", "shiftApprovalRequired"],
        },
      }),
    );
  });

  it("rejects an unknown IANA timezone", async () => {
    const { service, organizationsRepository } = build();
    await expect(
      service.updateSettings("org-1", { timezone: "Not/A_Timezone" }, "user-1"),
    ).rejects.toBeInstanceOf(UnprocessableEntityException);
    expect(organizationsRepository.updateSettings).not.toHaveBeenCalled();
  });
});
