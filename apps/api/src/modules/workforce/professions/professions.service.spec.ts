import { ConflictException, NotFoundException } from "@nestjs/common";
import { Prisma } from "@prisma/client";

import { DOMAIN_EVENTS } from "../../../common/events/domain-events";
import { ProfessionsService } from "./professions.service";

const PROFESSION_ID = "f0000000-0000-4000-8000-000000000001";
const ACTOR_ID = "f0000000-0000-4000-8000-000000000002";
const CREDENTIAL_ID = "f0000000-0000-4000-8000-000000000003";
const SKILL_ID = "f0000000-0000-4000-8000-000000000004";

function professionRow(overrides: Record<string, unknown> = {}) {
  return {
    id: PROFESSION_ID,
    key: "NURSE",
    name: "Nurse",
    description: null,
    isActive: true,
    createdAt: new Date("2026-01-01T00:00:00Z"),
    updatedAt: new Date("2026-01-01T00:00:00Z"),
    deletedAt: null,
    createdBy: ACTOR_ID,
    updatedBy: null,
    ...overrides,
  };
}

function configurationRow(overrides: Record<string, unknown> = {}) {
  return {
    professionId: PROFESSION_ID,
    requiresRegistration: true,
    requiresVerification: true,
    defaultShiftDuration: 480,
    createdAt: new Date("2026-01-01T00:00:00Z"),
    updatedAt: new Date("2026-01-01T00:00:00Z"),
    createdBy: ACTOR_ID,
    updatedBy: null,
    ...overrides,
  };
}

function professionWithRelations(overrides: Record<string, unknown> = {}) {
  return {
    ...professionRow(),
    configuration: configurationRow(),
    defaultCredentials: [],
    defaultSkills: [],
    ...overrides,
  };
}

function build(
  overrides: {
    professionsRepository?: Record<string, unknown>;
    transactionError?: unknown;
  } = {},
) {
  const professionsRepository = {
    findByKey: jest.fn().mockResolvedValue(null),
    findById: jest.fn().mockResolvedValue(professionWithRelations()),
    findAll: jest.fn().mockResolvedValue([professionWithRelations()]),
    create: jest.fn().mockResolvedValue(professionRow()),
    upsertConfiguration: jest.fn().mockResolvedValue(configurationRow()),
    syncDefaultCredentials: jest.fn().mockResolvedValue(undefined),
    syncDefaultSkills: jest.fn().mockResolvedValue(undefined),
    update: jest.fn().mockResolvedValue(professionRow()),
    softRemove: jest.fn().mockResolvedValue(undefined),
    ...overrides.professionsRepository,
  };
  const prisma = {
    $transaction: jest.fn(async (callback: (tx: unknown) => unknown) => {
      if (overrides.transactionError) {
        throw overrides.transactionError;
      }
      return callback({ __tx: true });
    }),
  };
  const events = { publish: jest.fn().mockResolvedValue(undefined) };

  const service = new ProfessionsService(
    professionsRepository as never,
    prisma as never,
    events as never,
  );
  return { service, professionsRepository, prisma, events };
}

describe("ProfessionsService.create", () => {
  it("creates the profession with configuration atomically and publishes PROFESSION_CREATED", async () => {
    const { service, professionsRepository, events } = build();

    const result = await service.create(
      {
        key: "NURSE",
        name: "Nurse",
        requiresRegistration: true,
        requiresVerification: true,
        defaultShiftDuration: 480,
      },
      ACTOR_ID,
    );

    expect(professionsRepository.findByKey).toHaveBeenCalledWith("NURSE");
    expect(professionsRepository.create).toHaveBeenCalledWith(
      expect.objectContaining({
        key: "NURSE",
        name: "Nurse",
        createdBy: ACTOR_ID,
      }),
      expect.anything(),
    );
    expect(professionsRepository.upsertConfiguration).toHaveBeenCalledWith(
      PROFESSION_ID,
      expect.objectContaining({
        requiresRegistration: true,
        requiresVerification: true,
        defaultShiftDuration: 480,
      }),
      expect.anything(),
    );
    expect(events.publish).toHaveBeenCalledWith(
      expect.objectContaining({
        name: DOMAIN_EVENTS.PROFESSION_CREATED,
        actorId: ACTOR_ID,
        organizationId: null,
        targetId: PROFESSION_ID,
        metadata: expect.objectContaining({ key: "NURSE" }),
      }),
    );
    expect(result.id).toBe(PROFESSION_ID);
    expect(result.key).toBe("NURSE");
    expect(result.configuration?.requiresRegistration).toBe(true);
  });

  it("syncs defaultCredentialIds and defaultSkillIds when provided", async () => {
    const { service, professionsRepository } = build();

    await service.create(
      {
        key: "DOCTOR",
        name: "Doctor",
        defaultCredentialIds: [CREDENTIAL_ID],
        defaultSkillIds: [SKILL_ID],
      },
      ACTOR_ID,
    );

    expect(professionsRepository.syncDefaultCredentials).toHaveBeenCalledWith(
      PROFESSION_ID,
      [CREDENTIAL_ID],
      expect.anything(),
    );
    expect(professionsRepository.syncDefaultSkills).toHaveBeenCalledWith(
      PROFESSION_ID,
      [SKILL_ID],
      expect.anything(),
    );
  });

  it("does not call syncDefaultCredentials when defaultCredentialIds is empty", async () => {
    const { service, professionsRepository } = build();

    await service.create(
      { key: "PHYSIO", name: "Physiotherapist", defaultCredentialIds: [] },
      ACTOR_ID,
    );

    expect(professionsRepository.syncDefaultCredentials).not.toHaveBeenCalled();
  });

  it("uses defaults when requiresRegistration, requiresVerification and defaultShiftDuration are omitted", async () => {
    const { service, professionsRepository } = build();

    await service.create({ key: "RADIOL", name: "Radiologist" }, ACTOR_ID);

    expect(professionsRepository.upsertConfiguration).toHaveBeenCalledWith(
      PROFESSION_ID,
      expect.objectContaining({
        requiresRegistration: true,
        requiresVerification: true,
        defaultShiftDuration: 480,
      }),
      expect.anything(),
    );
  });

  it("rejects a duplicate profession key with ConflictException", async () => {
    const { service } = build({
      professionsRepository: {
        findByKey: jest.fn().mockResolvedValue(professionWithRelations()),
      },
    });

    await expect(
      service.create({ key: "NURSE", name: "Duplicate" }, ACTOR_ID),
    ).rejects.toBeInstanceOf(ConflictException);
  });

  it("re-wraps a Prisma P2002 error as ConflictException", async () => {
    const p2002 = new Prisma.PrismaClientKnownRequestError(
      "unique constraint",
      {
        code: "P2002",
        clientVersion: "5.0.0",
      },
    );
    const { service } = build({ transactionError: p2002 });

    await expect(
      service.create({ key: "NURSE_RACE", name: "Race" }, ACTOR_ID),
    ).rejects.toBeInstanceOf(ConflictException);
  });
});

describe("ProfessionsService.update", () => {
  it("updates the profession and its configuration, publishes PROFESSION_UPDATED", async () => {
    const { service, professionsRepository, events } = build({
      professionsRepository: {
        findById: jest.fn().mockResolvedValue(professionWithRelations()),
        update: jest
          .fn()
          .mockResolvedValue(professionRow({ name: "Senior Nurse" })),
      },
    });

    const result = await service.update(
      PROFESSION_ID,
      {
        name: "Senior Nurse",
        requiresRegistration: false,
        defaultShiftDuration: 360,
      },
      ACTOR_ID,
    );

    expect(professionsRepository.update).toHaveBeenCalledWith(
      PROFESSION_ID,
      expect.objectContaining({ name: "Senior Nurse", updatedBy: ACTOR_ID }),
      expect.anything(),
    );
    expect(professionsRepository.upsertConfiguration).toHaveBeenCalledWith(
      PROFESSION_ID,
      expect.objectContaining({
        requiresRegistration: false,
        defaultShiftDuration: 360,
      }),
      expect.anything(),
    );
    expect(events.publish).toHaveBeenCalledWith(
      expect.objectContaining({
        name: DOMAIN_EVENTS.PROFESSION_UPDATED,
        actorId: ACTOR_ID,
        organizationId: null,
        targetId: PROFESSION_ID,
      }),
    );
    expect(result.id).toBe(PROFESSION_ID);
  });

  it("uses existing configuration values when not provided in the update DTO", async () => {
    const { service, professionsRepository } = build({
      professionsRepository: {
        findById: jest.fn().mockResolvedValue(
          professionWithRelations({
            configuration: configurationRow({
              requiresRegistration: false,
              requiresVerification: false,
              defaultShiftDuration: 720,
            }),
          }),
        ),
        update: jest.fn().mockResolvedValue(professionRow()),
      },
    });

    await service.update(PROFESSION_ID, { name: "Updated Name" }, ACTOR_ID);

    expect(professionsRepository.upsertConfiguration).toHaveBeenCalledWith(
      PROFESSION_ID,
      expect.objectContaining({
        requiresRegistration: false,
        requiresVerification: false,
        defaultShiftDuration: 720,
      }),
      expect.anything(),
    );
  });

  it("syncs defaultCredentialIds when provided in update DTO", async () => {
    const { service, professionsRepository } = build({
      professionsRepository: {
        findById: jest.fn().mockResolvedValue(professionWithRelations()),
        update: jest.fn().mockResolvedValue(professionRow()),
      },
    });

    await service.update(
      PROFESSION_ID,
      { defaultCredentialIds: [CREDENTIAL_ID] },
      ACTOR_ID,
    );

    expect(professionsRepository.syncDefaultCredentials).toHaveBeenCalledWith(
      PROFESSION_ID,
      [CREDENTIAL_ID],
      expect.anything(),
    );
  });

  it("throws NotFoundException when the profession does not exist", async () => {
    const { service } = build({
      professionsRepository: {
        findById: jest.fn().mockResolvedValue(null),
      },
    });

    await expect(
      service.update(PROFESSION_ID, { name: "Ghost" }, ACTOR_ID),
    ).rejects.toBeInstanceOf(NotFoundException);
  });
});

describe("ProfessionsService.findAll / findById", () => {
  it("returns all active professions", async () => {
    const { service } = build();
    const results = await service.findAll();
    expect(results).toHaveLength(1);
    expect(results[0]?.key).toBe("NURSE");
  });

  it("returns a profession by id", async () => {
    const { service } = build();
    const result = await service.findById(PROFESSION_ID);
    expect(result.id).toBe(PROFESSION_ID);
    expect(result.defaultCredentialIds).toEqual([]);
    expect(result.defaultSkillIds).toEqual([]);
  });

  it("throws NotFoundException when profession not found by id", async () => {
    const { service } = build({
      professionsRepository: { findById: jest.fn().mockResolvedValue(null) },
    });
    await expect(service.findById("missing-id")).rejects.toBeInstanceOf(
      NotFoundException,
    );
  });
});
