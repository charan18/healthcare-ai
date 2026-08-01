import {
  ConflictException,
  ForbiddenException,
  NotFoundException,
  UnprocessableEntityException,
} from "@nestjs/common";
import { Prisma } from "@prisma/client";

import { DOMAIN_EVENTS } from "../../../common/events/domain-events";
import { RegistrationsService } from "./registrations.service";

const ORG_ID = "f0000000-0000-4000-8000-000000000001";
const PROF_ID = "f0000000-0000-4000-8000-000000000002";
const USER_ID = "f0000000-0000-4000-8000-000000000003";
const ACTOR_ID = "f0000000-0000-4000-8000-000000000004";
const AUTHORITY_ID = "f0000000-0000-4000-8000-000000000005";
const REG_ID = "f0000000-0000-4000-8000-000000000006";

function professionalRow(overrides: Record<string, unknown> = {}) {
  return {
    id: PROF_ID,
    userId: USER_ID,
    organizationId: ORG_ID,
    ...overrides,
  };
}

function registrationRow(overrides: Record<string, unknown> = {}) {
  return {
    id: REG_ID,
    professionalId: PROF_ID,
    authorityId: AUTHORITY_ID,
    registrationNumber: "NMC-2026-001",
    issueDate: new Date("2025-01-01T00:00:00Z"),
    expiryDate: new Date("2027-01-01T00:00:00Z"),
    verificationStatus: "DRAFT" as const,
    verifiedAt: null,
    verifiedBy: null,
    createdAt: new Date("2026-01-01T00:00:00Z"),
    updatedAt: new Date("2026-01-01T00:00:00Z"),
    deletedAt: null,
    createdBy: ACTOR_ID,
    updatedBy: null,
    authority: { id: AUTHORITY_ID, name: "Nursing and Midwifery Council" },
    ...overrides,
  };
}

function build(
  overrides: {
    registrationsRepository?: Record<string, unknown>;
    professionalsRepository?: Record<string, unknown>;
  } = {},
) {
  const professionalsRepository = {
    findById: jest.fn().mockResolvedValue(professionalRow()),
    ...overrides.professionalsRepository,
  };
  const registrationsRepository = {
    create: jest.fn().mockResolvedValue(registrationRow()),
    findAllForProfessional: jest.fn().mockResolvedValue([registrationRow()]),
    findById: jest.fn().mockResolvedValue(registrationRow()),
    findByAuthorityAndNumber: jest.fn().mockResolvedValue(null),
    update: jest.fn().mockResolvedValue(registrationRow()),
    softRemove: jest.fn().mockResolvedValue(undefined),
    ...overrides.registrationsRepository,
  };
  const events = { publish: jest.fn().mockResolvedValue(undefined) };

  const service = new RegistrationsService(
    registrationsRepository as never,
    professionalsRepository as never,
    events as never,
  );
  return { service, registrationsRepository, professionalsRepository, events };
}

describe("RegistrationsService.create", () => {
  it("creates a registration and publishes REGISTRATION_ADDED when the caller owns the profile", async () => {
    const { service, registrationsRepository, events } = build();

    const result = await service.create(
      PROF_ID,
      ORG_ID,
      {
        authorityId: AUTHORITY_ID,
        registrationNumber: "NMC-2026-001",
        issueDate: "2025-01-01",
        expiryDate: "2027-01-01",
      },
      USER_ID,
      false,
    );

    expect(
      registrationsRepository.findByAuthorityAndNumber,
    ).toHaveBeenCalledWith(AUTHORITY_ID, "NMC-2026-001");
    expect(registrationsRepository.create).toHaveBeenCalledWith(
      expect.objectContaining({
        professionalId: PROF_ID,
        authorityId: AUTHORITY_ID,
        registrationNumber: "NMC-2026-001",
        createdBy: USER_ID,
      }),
    );
    expect(events.publish).toHaveBeenCalledWith(
      expect.objectContaining({
        name: DOMAIN_EVENTS.REGISTRATION_ADDED,
        actorId: USER_ID,
        organizationId: ORG_ID,
        targetId: REG_ID,
      }),
    );
    expect(result.registrationNumber).toBe("NMC-2026-001");
    expect(result.authorityName).toBe("Nursing and Midwifery Council");
  });

  it("allows an admin with canUpdateAny to create on behalf of any professional", async () => {
    const { service, registrationsRepository } = build();

    await service.create(
      PROF_ID,
      ORG_ID,
      {
        authorityId: AUTHORITY_ID,
        registrationNumber: "ADMIN-001",
        issueDate: "2025-01-01",
      },
      ACTOR_ID,
      true,
    );

    expect(registrationsRepository.create).toHaveBeenCalled();
  });

  it("throws ForbiddenException when the caller does not own the profile and canUpdateAny is false", async () => {
    const { service } = build({
      professionalsRepository: {
        findById: jest
          .fn()
          .mockResolvedValue(professionalRow({ userId: "someone-else" })),
      },
    });

    await expect(
      service.create(
        PROF_ID,
        ORG_ID,
        {
          authorityId: AUTHORITY_ID,
          registrationNumber: "NMC-2026-002",
          issueDate: "2025-01-01",
        },
        ACTOR_ID,
        false,
      ),
    ).rejects.toBeInstanceOf(ForbiddenException);
  });

  it("throws ConflictException when the registration number already exists with that authority", async () => {
    const { service } = build({
      registrationsRepository: {
        findByAuthorityAndNumber: jest
          .fn()
          .mockResolvedValue(registrationRow()),
      },
    });

    await expect(
      service.create(
        PROF_ID,
        ORG_ID,
        {
          authorityId: AUTHORITY_ID,
          registrationNumber: "NMC-2026-001",
          issueDate: "2025-01-01",
        },
        USER_ID,
        false,
      ),
    ).rejects.toBeInstanceOf(ConflictException);
  });

  it("throws NotFoundException when the professional is not found in the organization", async () => {
    const { service } = build({
      professionalsRepository: {
        findById: jest.fn().mockResolvedValue(null),
      },
    });

    await expect(
      service.create(
        PROF_ID,
        ORG_ID,
        {
          authorityId: AUTHORITY_ID,
          registrationNumber: "X",
          issueDate: "2025-01-01",
        },
        USER_ID,
        false,
      ),
    ).rejects.toBeInstanceOf(NotFoundException);
  });

  it("re-wraps a Prisma P2002 error as ConflictException", async () => {
    const p2002 = new Prisma.PrismaClientKnownRequestError(
      "unique constraint",
      {
        code: "P2002",
        clientVersion: "5.0.0",
      },
    );
    const { service } = build({
      registrationsRepository: {
        findByAuthorityAndNumber: jest.fn().mockResolvedValue(null),
        create: jest.fn().mockRejectedValue(p2002),
      },
    });

    await expect(
      service.create(
        PROF_ID,
        ORG_ID,
        {
          authorityId: AUTHORITY_ID,
          registrationNumber: "NMC-RACE",
          issueDate: "2025-01-01",
        },
        USER_ID,
        false,
      ),
    ).rejects.toBeInstanceOf(ConflictException);
  });
});

describe("RegistrationsService.verify", () => {
  it("approves a valid registration and publishes REGISTRATION_VERIFIED", async () => {
    const { service, registrationsRepository, events } = build({
      registrationsRepository: {
        findById: jest
          .fn()
          .mockResolvedValue(
            registrationRow({ expiryDate: new Date(Date.now() + 86_400_000) }),
          ),
        update: jest.fn().mockResolvedValue(
          registrationRow({
            verificationStatus: "VERIFIED",
            verifiedBy: ACTOR_ID,
          }),
        ),
      },
    });

    const result = await service.verify(
      REG_ID,
      PROF_ID,
      ORG_ID,
      "approve",
      ACTOR_ID,
    );

    expect(registrationsRepository.update).toHaveBeenCalledWith(
      REG_ID,
      expect.objectContaining({
        verificationStatus: "VERIFIED",
        verifiedBy: ACTOR_ID,
      }),
    );
    expect(events.publish).toHaveBeenCalledWith(
      expect.objectContaining({
        name: DOMAIN_EVENTS.REGISTRATION_VERIFIED,
        metadata: expect.objectContaining({ action: "approved" }),
      }),
    );
    expect(result.verificationStatus).toBe("VERIFIED");
  });

  it("rejects an attempt to approve an expired registration with UnprocessableEntityException", async () => {
    const { service } = build({
      registrationsRepository: {
        findById: jest
          .fn()
          .mockResolvedValue(
            registrationRow({ expiryDate: new Date("2020-01-01T00:00:00Z") }),
          ),
      },
    });

    await expect(
      service.verify(REG_ID, PROF_ID, ORG_ID, "approve", ACTOR_ID),
    ).rejects.toBeInstanceOf(UnprocessableEntityException);
  });

  it("rejects a registration and publishes REGISTRATION_VERIFIED with rejected action", async () => {
    const { service, registrationsRepository, events } = build({
      registrationsRepository: {
        findById: jest.fn().mockResolvedValue(registrationRow()),
        update: jest
          .fn()
          .mockResolvedValue(
            registrationRow({ verificationStatus: "REJECTED" }),
          ),
      },
    });

    const result = await service.verify(
      REG_ID,
      PROF_ID,
      ORG_ID,
      "reject",
      ACTOR_ID,
      "Document mismatch",
    );

    expect(registrationsRepository.update).toHaveBeenCalledWith(
      REG_ID,
      expect.objectContaining({ verificationStatus: "REJECTED" }),
    );
    expect(events.publish).toHaveBeenCalledWith(
      expect.objectContaining({
        name: DOMAIN_EVENTS.REGISTRATION_VERIFIED,
        metadata: expect.objectContaining({
          action: "rejected",
          reason: "Document mismatch",
        }),
      }),
    );
    expect(result.verificationStatus).toBe("REJECTED");
  });

  it("throws NotFoundException when the registration does not exist", async () => {
    const { service } = build({
      registrationsRepository: {
        findById: jest.fn().mockResolvedValue(null),
      },
    });

    await expect(
      service.verify(REG_ID, PROF_ID, ORG_ID, "approve", ACTOR_ID),
    ).rejects.toBeInstanceOf(NotFoundException);
  });

  it("can approve a registration with no expiry date (open-ended registration)", async () => {
    const { service, events } = build({
      registrationsRepository: {
        findById: jest
          .fn()
          .mockResolvedValue(registrationRow({ expiryDate: null })),
        update: jest.fn().mockResolvedValue(
          registrationRow({
            verificationStatus: "VERIFIED",
            expiryDate: null,
          }),
        ),
      },
    });

    await service.verify(REG_ID, PROF_ID, ORG_ID, "approve", ACTOR_ID);

    expect(events.publish).toHaveBeenCalledWith(
      expect.objectContaining({
        name: DOMAIN_EVENTS.REGISTRATION_VERIFIED,
        metadata: expect.objectContaining({ action: "approved" }),
      }),
    );
  });
});

describe("RegistrationsService.findAll / findOne", () => {
  it("returns all registrations for a professional in the organization", async () => {
    const { service } = build();
    const results = await service.findAll(PROF_ID, ORG_ID);
    expect(results).toHaveLength(1);
    expect(results[0]?.id).toBe(REG_ID);
  });

  it("returns a single registration by id", async () => {
    const { service } = build();
    const result = await service.findOne(REG_ID, PROF_ID, ORG_ID);
    expect(result.id).toBe(REG_ID);
  });

  it("throws NotFoundException for a missing registration in findOne", async () => {
    const { service } = build({
      registrationsRepository: {
        findById: jest.fn().mockResolvedValue(null),
      },
    });
    await expect(
      service.findOne(REG_ID, PROF_ID, ORG_ID),
    ).rejects.toBeInstanceOf(NotFoundException);
  });
});
