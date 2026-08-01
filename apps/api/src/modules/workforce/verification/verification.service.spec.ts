import {
  ForbiddenException,
  NotFoundException,
  UnprocessableEntityException,
} from "@nestjs/common";

import { DOMAIN_EVENTS } from "../../../common/events/domain-events";
import { VerificationService } from "./verification.service";

const ORG_ID = "f0000000-0000-4000-8000-000000000001";
const PROF_ID = "f0000000-0000-4000-8000-000000000002";
const USER_ID = "f0000000-0000-4000-8000-000000000003";
const ACTOR_ID = "f0000000-0000-4000-8000-000000000004";

function professionalRow(overrides: Record<string, unknown> = {}) {
  return {
    id: PROF_ID,
    userId: USER_ID,
    organizationId: ORG_ID,
    professionId: "f0000000-0000-4000-8000-000000000005",
    specialtyId: null,
    employmentType: "FULL_TIME",
    experienceYears: 3,
    bio: null,
    profilePhoto: null,
    verificationStatus: "DRAFT" as const,
    status: "ACTIVE",
    createdAt: new Date("2026-01-01T00:00:00Z"),
    updatedAt: new Date("2026-01-01T00:00:00Z"),
    deletedAt: null,
    profession: {
      id: "f0000000-0000-4000-8000-000000000005",
      key: "NURSE",
      name: "Nurse",
    },
    specialty: null,
    registrations: [],
    credentials: [],
    skills: [],
    documents: [],
    availability: null,
    user: {
      email: "nurse@example.com",
      firstName: "Jane",
      lastName: "Smith",
      avatarUrl: null,
    },
    ...overrides,
  };
}

function publicDetail(overrides: Record<string, unknown> = {}) {
  return {
    id: PROF_ID,
    userId: USER_ID,
    organizationId: ORG_ID,
    email: "nurse@example.com",
    firstName: "Jane",
    lastName: "Smith",
    avatarUrl: null,
    professionId: "f0000000-0000-4000-8000-000000000005",
    professionKey: "NURSE",
    professionName: "Nurse",
    specialtyId: null,
    specialtyKey: null,
    specialtyName: null,
    employmentType: "FULL_TIME",
    experienceYears: 3,
    bio: null,
    profilePhoto: null,
    verificationStatus: "SUBMITTED",
    status: "ACTIVE",
    availabilityStatus: null,
    credentialCount: 0,
    skillCount: 0,
    registrationCount: 0,
    createdAt: "2026-01-01T00:00:00.000Z",
    updatedAt: "2026-01-01T00:00:00.000Z",
    registrations: [],
    credentials: [],
    skills: [],
    documents: [],
    availability: null,
    ...overrides,
  };
}

function build(
  overrides: {
    professionalsRepository?: Record<string, unknown>;
    professionalsService?: Record<string, unknown>;
  } = {},
) {
  const professionalsRepository = {
    findById: jest.fn().mockResolvedValue(professionalRow()),
    update: jest.fn().mockResolvedValue(professionalRow()),
    ...overrides.professionalsRepository,
  };
  const professionalsService = {
    toPublicDetail: jest.fn().mockReturnValue(publicDetail()),
    ...overrides.professionalsService,
  };
  const events = { publish: jest.fn().mockResolvedValue(undefined) };

  const service = new VerificationService(
    professionalsRepository as never,
    professionalsService as never,
    events as never,
  );
  return { service, professionalsRepository, professionalsService, events };
}

describe("VerificationService.submit", () => {
  it("transitions DRAFT → SUBMITTED and publishes VERIFICATION_SUBMITTED", async () => {
    const { service, professionalsRepository, events } = build();

    const result = await service.submit(PROF_ID, ORG_ID, USER_ID, false);

    expect(professionalsRepository.update).toHaveBeenCalledWith(
      PROF_ID,
      expect.objectContaining({
        verificationStatus: "SUBMITTED",
        updatedBy: USER_ID,
      }),
    );
    expect(events.publish).toHaveBeenCalledWith(
      expect.objectContaining({
        name: DOMAIN_EVENTS.VERIFICATION_SUBMITTED,
        actorId: USER_ID,
        organizationId: ORG_ID,
        targetId: PROF_ID,
      }),
    );
    expect(result.id).toBe(PROF_ID);
  });

  it("allows re-submit from REJECTED status", async () => {
    const { service, professionalsRepository } = build({
      professionalsRepository: {
        findById: jest
          .fn()
          .mockResolvedValue(
            professionalRow({ verificationStatus: "REJECTED" }),
          ),
        update: jest
          .fn()
          .mockResolvedValue(
            professionalRow({ verificationStatus: "SUBMITTED" }),
          ),
      },
    });

    await service.submit(PROF_ID, ORG_ID, USER_ID, false);

    expect(professionalsRepository.update).toHaveBeenCalledWith(
      PROF_ID,
      expect.objectContaining({ verificationStatus: "SUBMITTED" }),
    );
  });

  it("rejects submit from VERIFIED status with UnprocessableEntityException", async () => {
    const { service } = build({
      professionalsRepository: {
        findById: jest
          .fn()
          .mockResolvedValue(
            professionalRow({ verificationStatus: "VERIFIED" }),
          ),
      },
    });

    await expect(
      service.submit(PROF_ID, ORG_ID, USER_ID, false),
    ).rejects.toBeInstanceOf(UnprocessableEntityException);
  });

  it("rejects submit from SUBMITTED status with UnprocessableEntityException", async () => {
    const { service } = build({
      professionalsRepository: {
        findById: jest
          .fn()
          .mockResolvedValue(
            professionalRow({ verificationStatus: "SUBMITTED" }),
          ),
      },
    });

    await expect(
      service.submit(PROF_ID, ORG_ID, USER_ID, false),
    ).rejects.toBeInstanceOf(UnprocessableEntityException);
  });

  it("enforces self-only rule: another user without canVerifyOrUpdateAny gets ForbiddenException", async () => {
    const { service } = build({
      professionalsRepository: {
        findById: jest
          .fn()
          .mockResolvedValue(professionalRow({ userId: USER_ID })),
      },
    });

    await expect(
      service.submit(PROF_ID, ORG_ID, ACTOR_ID, false),
    ).rejects.toBeInstanceOf(ForbiddenException);
  });

  it("bypasses the self-only rule when canVerifyOrUpdateAny is true", async () => {
    const { service, professionalsRepository } = build({
      professionalsRepository: {
        findById: jest
          .fn()
          .mockResolvedValue(professionalRow({ userId: USER_ID })),
        update: jest
          .fn()
          .mockResolvedValue(
            professionalRow({ verificationStatus: "SUBMITTED" }),
          ),
      },
    });

    await service.submit(PROF_ID, ORG_ID, ACTOR_ID, true);

    expect(professionalsRepository.update).toHaveBeenCalledWith(
      PROF_ID,
      expect.objectContaining({ verificationStatus: "SUBMITTED" }),
    );
  });

  it("throws NotFoundException when the professional does not exist", async () => {
    const { service } = build({
      professionalsRepository: { findById: jest.fn().mockResolvedValue(null) },
    });

    await expect(
      service.submit(PROF_ID, ORG_ID, USER_ID, false),
    ).rejects.toBeInstanceOf(NotFoundException);
  });
});

describe("VerificationService.approve", () => {
  it("transitions SUBMITTED → VERIFIED and publishes VERIFICATION_APPROVED", async () => {
    const { service, professionalsRepository, events } = build({
      professionalsRepository: {
        findById: jest
          .fn()
          .mockResolvedValue(
            professionalRow({ verificationStatus: "SUBMITTED" }),
          ),
        update: jest
          .fn()
          .mockResolvedValue(
            professionalRow({ verificationStatus: "VERIFIED" }),
          ),
      },
    });

    const result = await service.approve(PROF_ID, ORG_ID, ACTOR_ID);

    expect(professionalsRepository.update).toHaveBeenCalledWith(
      PROF_ID,
      expect.objectContaining({ verificationStatus: "VERIFIED" }),
    );
    expect(events.publish).toHaveBeenCalledWith(
      expect.objectContaining({ name: DOMAIN_EVENTS.VERIFICATION_APPROVED }),
    );
    expect(result.id).toBe(PROF_ID);
  });

  it("transitions UNDER_REVIEW → VERIFIED", async () => {
    const { service, professionalsRepository } = build({
      professionalsRepository: {
        findById: jest
          .fn()
          .mockResolvedValue(
            professionalRow({ verificationStatus: "UNDER_REVIEW" }),
          ),
        update: jest
          .fn()
          .mockResolvedValue(
            professionalRow({ verificationStatus: "VERIFIED" }),
          ),
      },
    });

    await service.approve(PROF_ID, ORG_ID, ACTOR_ID);

    expect(professionalsRepository.update).toHaveBeenCalledWith(
      PROF_ID,
      expect.objectContaining({ verificationStatus: "VERIFIED" }),
    );
  });

  it("rejects approve from DRAFT status with UnprocessableEntityException", async () => {
    const { service } = build({
      professionalsRepository: {
        findById: jest
          .fn()
          .mockResolvedValue(professionalRow({ verificationStatus: "DRAFT" })),
      },
    });

    await expect(
      service.approve(PROF_ID, ORG_ID, ACTOR_ID),
    ).rejects.toBeInstanceOf(UnprocessableEntityException);
  });
});

describe("VerificationService.reject", () => {
  it("transitions SUBMITTED → REJECTED and includes reason in metadata", async () => {
    const { service, professionalsRepository, events } = build({
      professionalsRepository: {
        findById: jest
          .fn()
          .mockResolvedValue(
            professionalRow({ verificationStatus: "SUBMITTED" }),
          ),
        update: jest
          .fn()
          .mockResolvedValue(
            professionalRow({ verificationStatus: "REJECTED" }),
          ),
      },
    });

    await service.reject(PROF_ID, ORG_ID, ACTOR_ID, "Insufficient documents");

    expect(professionalsRepository.update).toHaveBeenCalledWith(
      PROF_ID,
      expect.objectContaining({ verificationStatus: "REJECTED" }),
    );
    expect(events.publish).toHaveBeenCalledWith(
      expect.objectContaining({
        name: DOMAIN_EVENTS.VERIFICATION_REJECTED,
        actorId: ACTOR_ID,
        metadata: { reason: "Insufficient documents" },
      }),
    );
  });

  it("rejects reject from VERIFIED status with UnprocessableEntityException", async () => {
    const { service } = build({
      professionalsRepository: {
        findById: jest
          .fn()
          .mockResolvedValue(
            professionalRow({ verificationStatus: "VERIFIED" }),
          ),
      },
    });

    await expect(
      service.reject(PROF_ID, ORG_ID, ACTOR_ID, "Wrong"),
    ).rejects.toBeInstanceOf(UnprocessableEntityException);
  });

  it("transitions UNDER_REVIEW → REJECTED", async () => {
    const { service, professionalsRepository } = build({
      professionalsRepository: {
        findById: jest
          .fn()
          .mockResolvedValue(
            professionalRow({ verificationStatus: "UNDER_REVIEW" }),
          ),
        update: jest
          .fn()
          .mockResolvedValue(
            professionalRow({ verificationStatus: "REJECTED" }),
          ),
      },
    });

    await service.reject(PROF_ID, ORG_ID, ACTOR_ID, "Expired credential");

    expect(professionalsRepository.update).toHaveBeenCalledWith(
      PROF_ID,
      expect.objectContaining({ verificationStatus: "REJECTED" }),
    );
  });
});
