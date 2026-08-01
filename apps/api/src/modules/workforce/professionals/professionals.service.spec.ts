import {
  ConflictException,
  ForbiddenException,
  NotFoundException,
} from "@nestjs/common";
import { Prisma } from "@prisma/client";

import { DOMAIN_EVENTS } from "../../../common/events/domain-events";
import { ProfessionalsService } from "./professionals.service";

const ORG_ID = "f0000000-0000-4000-8000-000000000001";
const PROF_ID = "f0000000-0000-4000-8000-000000000002";
const USER_ID = "f0000000-0000-4000-8000-000000000003";
const ACTOR_ID = "f0000000-0000-4000-8000-000000000004";
const PROFESSION_ID = "f0000000-0000-4000-8000-000000000005";

function professionalRow(overrides: Record<string, unknown> = {}) {
  return {
    id: PROF_ID,
    userId: USER_ID,
    organizationId: ORG_ID,
    professionId: PROFESSION_ID,
    specialtyId: null,
    employmentType: "FULL_TIME" as const,
    experienceYears: 3,
    bio: null,
    profilePhoto: null,
    verificationStatus: "DRAFT" as const,
    status: "ACTIVE" as const,
    createdAt: new Date("2026-01-01T00:00:00Z"),
    updatedAt: new Date("2026-01-01T00:00:00Z"),
    deletedAt: null,
    createdBy: ACTOR_ID,
    updatedBy: null,
    ...overrides,
  };
}

function withRelations(overrides: Record<string, unknown> = {}) {
  return {
    ...professionalRow(),
    profession: { id: PROFESSION_ID, key: "NURSE", name: "Nurse" },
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

function summaryRow(overrides: Record<string, unknown> = {}) {
  return {
    ...professionalRow(),
    profession: { id: PROFESSION_ID, key: "NURSE", name: "Nurse" },
    specialty: null,
    user: {
      email: "nurse@example.com",
      firstName: "Jane",
      lastName: "Smith",
      avatarUrl: null,
    },
    _count: { credentials: 0, skills: 0, registrations: 0 },
    availability: null,
    ...overrides,
  };
}

function build(
  overrides: {
    professionalsRepository?: Record<string, unknown>;
  } = {},
) {
  const professionalsRepository = {
    findByUserAndOrg: jest.fn().mockResolvedValue(null),
    create: jest.fn().mockResolvedValue(professionalRow()),
    findById: jest.fn().mockResolvedValue(withRelations()),
    findManyPaginated: jest.fn().mockResolvedValue([1, [summaryRow()]]),
    update: jest.fn().mockResolvedValue(professionalRow()),
    softRemove: jest.fn().mockResolvedValue(undefined),
    ...overrides.professionalsRepository,
  };
  const events = { publish: jest.fn().mockResolvedValue(undefined) };

  const service = new ProfessionalsService(
    professionalsRepository as never,
    events as never,
  );
  return { service, professionalsRepository, events };
}

describe("ProfessionalsService.create", () => {
  it("creates a professional profile, publishes the event and returns public summary", async () => {
    const { service, professionalsRepository, events } = build();

    const result = await service.create(
      ORG_ID,
      {
        userId: USER_ID,
        professionId: PROFESSION_ID,
        employmentType: "FULL_TIME",
      },
      ACTOR_ID,
    );

    expect(professionalsRepository.findByUserAndOrg).toHaveBeenCalledWith(
      USER_ID,
      ORG_ID,
    );
    expect(professionalsRepository.create).toHaveBeenCalledWith(
      expect.objectContaining({
        userId: USER_ID,
        organizationId: ORG_ID,
        professionId: PROFESSION_ID,
        employmentType: "FULL_TIME",
        createdBy: ACTOR_ID,
      }),
    );
    expect(events.publish).toHaveBeenCalledWith(
      expect.objectContaining({
        name: DOMAIN_EVENTS.HEALTHCARE_PROFESSIONAL_CREATED,
        actorId: ACTOR_ID,
        organizationId: ORG_ID,
        targetId: PROF_ID,
        metadata: expect.objectContaining({ userId: USER_ID }),
      }),
    );
    expect(result.id).toBe(PROF_ID);
    expect(result.professionKey).toBe("NURSE");
  });

  it("rejects a duplicate profile for the same user in the same organization", async () => {
    const { service } = build({
      professionalsRepository: {
        findByUserAndOrg: jest.fn().mockResolvedValue(professionalRow()),
      },
    });

    await expect(
      service.create(
        ORG_ID,
        {
          userId: USER_ID,
          professionId: PROFESSION_ID,
          employmentType: "FULL_TIME",
        },
        ACTOR_ID,
      ),
    ).rejects.toBeInstanceOf(ConflictException);
  });

  it("re-wraps a Prisma P2002 unique constraint error as ConflictException", async () => {
    const p2002 = new Prisma.PrismaClientKnownRequestError(
      "unique constraint",
      {
        code: "P2002",
        clientVersion: "5.0.0",
      },
    );
    const { service } = build({
      professionalsRepository: {
        findByUserAndOrg: jest.fn().mockResolvedValue(null),
        create: jest.fn().mockRejectedValue(p2002),
      },
    });

    await expect(
      service.create(
        ORG_ID,
        {
          userId: USER_ID,
          professionId: PROFESSION_ID,
          employmentType: "FULL_TIME",
        },
        ACTOR_ID,
      ),
    ).rejects.toBeInstanceOf(ConflictException);
  });
});

describe("ProfessionalsService.update", () => {
  it("allows a professional to update their own profile when canUpdateAny is false", async () => {
    const { service, professionalsRepository, events } = build();

    await service.update(
      PROF_ID,
      ORG_ID,
      { bio: "Experienced nurse" },
      USER_ID,
      false,
    );

    expect(professionalsRepository.update).toHaveBeenCalledWith(
      PROF_ID,
      expect.objectContaining({ bio: "Experienced nurse", updatedBy: USER_ID }),
    );
    expect(events.publish).toHaveBeenCalledWith(
      expect.objectContaining({
        name: DOMAIN_EVENTS.HEALTHCARE_PROFESSIONAL_UPDATED,
      }),
    );
  });

  it("allows an admin to update another professional's profile when canUpdateAny is true", async () => {
    const { service, professionalsRepository } = build();

    await service.update(
      PROF_ID,
      ORG_ID,
      { experienceYears: 5 },
      ACTOR_ID,
      true,
    );

    expect(professionalsRepository.update).toHaveBeenCalledWith(
      PROF_ID,
      expect.objectContaining({ experienceYears: 5 }),
    );
  });

  it("forbids updating another professional's profile when canUpdateAny is false", async () => {
    const { service } = build({
      professionalsRepository: {
        findById: jest
          .fn()
          .mockResolvedValue(withRelations({ userId: "other-user" })),
      },
    });

    await expect(
      service.update(PROF_ID, ORG_ID, { bio: "Hack" }, ACTOR_ID, false),
    ).rejects.toBeInstanceOf(ForbiddenException);
  });

  it("throws NotFoundException when the professional does not exist in the organization", async () => {
    const { service } = build({
      professionalsRepository: {
        findById: jest.fn().mockResolvedValue(null),
      },
    });

    await expect(
      service.update(PROF_ID, ORG_ID, {}, USER_ID, false),
    ).rejects.toBeInstanceOf(NotFoundException);
  });
});

describe("ProfessionalsService.search", () => {
  it("returns paginated results with totalPages computed correctly", async () => {
    const { service } = build({
      professionalsRepository: {
        findManyPaginated: jest.fn().mockResolvedValue([45, [summaryRow()]]),
      },
    });

    const result = await service.search(ORG_ID, { page: 2, pageSize: 20 });

    expect(result.total).toBe(45);
    expect(result.page).toBe(2);
    expect(result.pageSize).toBe(20);
    expect(result.totalPages).toBe(3);
    expect(result.items).toHaveLength(1);
  });

  it("defaults to page 1 and pageSize 20 when query parameters are omitted", async () => {
    const { service, professionalsRepository } = build();

    const result = await service.search(ORG_ID, {});

    expect(professionalsRepository.findManyPaginated).toHaveBeenCalledWith(
      expect.objectContaining({ organizationId: ORG_ID, skip: 0, take: 20 }),
    );
    expect(result.page).toBe(1);
    expect(result.pageSize).toBe(20);
  });

  it("passes search and filter criteria to the repository", async () => {
    const { service, professionalsRepository } = build();

    await service.search(ORG_ID, {
      search: "jane",
      professionId: PROFESSION_ID,
      verificationStatus: "VERIFIED",
    });

    expect(professionalsRepository.findManyPaginated).toHaveBeenCalledWith(
      expect.objectContaining({
        search: "jane",
        professionId: PROFESSION_ID,
        verificationStatus: "VERIFIED",
      }),
    );
  });
});

describe("ProfessionalsService.remove", () => {
  it("soft-deletes the professional and publishes HEALTHCARE_PROFESSIONAL_DELETED", async () => {
    const { service, professionalsRepository, events } = build();

    const result = await service.remove(PROF_ID, ORG_ID, ACTOR_ID);

    expect(professionalsRepository.softRemove).toHaveBeenCalledWith(
      PROF_ID,
      ACTOR_ID,
    );
    expect(events.publish).toHaveBeenCalledWith(
      expect.objectContaining({
        name: DOMAIN_EVENTS.HEALTHCARE_PROFESSIONAL_DELETED,
        actorId: ACTOR_ID,
        targetId: PROF_ID,
      }),
    );
    expect(result.id).toBe(PROF_ID);
  });

  it("throws NotFoundException when the professional does not exist", async () => {
    const { service } = build({
      professionalsRepository: {
        findById: jest.fn().mockResolvedValue(null),
      },
    });

    await expect(
      service.remove(PROF_ID, ORG_ID, ACTOR_ID),
    ).rejects.toBeInstanceOf(NotFoundException);
  });
});

describe("ProfessionalsService.getDetail", () => {
  it("returns full profile detail when the professional exists", async () => {
    const { service } = build();
    const result = await service.getDetail(PROF_ID, ORG_ID);
    expect(result.id).toBe(PROF_ID);
    expect(result.registrations).toEqual([]);
    expect(result.credentials).toEqual([]);
    expect(result.skills).toEqual([]);
    expect(result.documents).toEqual([]);
    expect(result.availability).toBeNull();
  });

  it("throws NotFoundException when the professional is not in the organization", async () => {
    const { service } = build({
      professionalsRepository: {
        findById: jest.fn().mockResolvedValue(null),
      },
    });
    await expect(service.getDetail(PROF_ID, ORG_ID)).rejects.toBeInstanceOf(
      NotFoundException,
    );
  });
});
