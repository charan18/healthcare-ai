import { UsersRepository } from "./users.repository";

function build() {
  const prisma = {
    user: {
      findFirst: jest.fn().mockResolvedValue(null),
      findMany: jest.fn().mockResolvedValue([]),
      count: jest.fn().mockResolvedValue(0),
      update: jest.fn(),
      updateMany: jest.fn(),
      create: jest.fn(),
    },
    organization: {
      findFirst: jest.fn().mockResolvedValue(null),
    },
    membership: {
      create: jest.fn(),
    },
    $transaction: jest.fn().mockResolvedValue([[], 0]),
  };
  const repository = new UsersRepository(prisma as never);
  return { repository, prisma };
}

describe("UsersRepository", () => {
  it("findByEmail lowercases and excludes soft-deleted rows", async () => {
    const { repository, prisma } = build();
    await repository.findByEmail("Nurse@Example.com");

    expect(prisma.user.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          email: "nurse@example.com",
          deletedAt: null,
        }),
      }),
    );
  });

  it("findByIdInOrganization enforces the organization boundary via membership", async () => {
    const { repository, prisma } = build();
    await repository.findByIdInOrganization("org-1", "user-9");

    expect(prisma.user.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          id: "user-9",
          deletedAt: null,
          memberships: { some: { organizationId: "org-1", deletedAt: null } },
        }),
      }),
    );
  });

  it("findManyInOrganization scopes listing and search to the organization", async () => {
    const { repository, prisma } = build();
    prisma.$transaction.mockResolvedValue([[], 0]);
    await repository.findManyInOrganization("org-1", {
      page: 2,
      pageSize: 10,
      search: "nina",
    });

    const [findManyArgs] = prisma.user.findMany.mock.calls[0] as [
      { where: Record<string, unknown>; skip: number; take: number },
    ];
    expect(findManyArgs.where).toMatchObject({
      deletedAt: null,
      memberships: { some: { organizationId: "org-1", deletedAt: null } },
    });
    expect(findManyArgs.skip).toBe(10);
    expect(findManyArgs.take).toBe(10);
  });

  it("provisionFromIdentity creates the account and membership atomically", async () => {
    const { repository, prisma } = build();
    const created = { id: "user-9" };
    prisma.$transaction.mockImplementation(
      async (callback: (tx: unknown) => unknown) => callback(prisma),
    );
    prisma.user.create.mockResolvedValue(created);
    prisma.user.findFirst.mockResolvedValue({ id: "user-9", memberships: [] });

    await repository.provisionFromIdentity(
      {
        providerUserId: "auth0|user-9",
        email: "nina@example.com",
        emailVerified: true,
        firstName: "Nina",
        lastName: "Kaur",
        phone: null,
        avatarUrl: null,
        organizationSlug: "city-general",
      },
      "org-1",
      "role-1",
    );

    expect(prisma.membership.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        userId: "user-9",
        organizationId: "org-1",
        roles: { create: [{ roleId: "role-1" }] },
        status: "ACTIVE",
      }),
    });
  });

  it("findActiveOrganizationIdBySlug only resolves active organizations", async () => {
    const { repository, prisma } = build();
    await repository.findActiveOrganizationIdBySlug("city-general");

    expect(prisma.organization.findFirst).toHaveBeenCalledWith({
      where: { slug: "city-general", status: "ACTIVE", deletedAt: null },
      select: { id: true },
    });
  });

  it("createInvited stores the account as INVITED with a lowercased email", async () => {
    const { repository, prisma } = build();
    prisma.user.create.mockResolvedValue({ id: "user-9" });

    await repository.createInvited({
      email: "New@Example.com",
      firstName: "new",
    });

    expect(prisma.user.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        email: "new@example.com",
        status: "INVITED",
      }),
    });
  });
});
