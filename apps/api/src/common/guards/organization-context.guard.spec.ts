import {
  BadRequestException,
  ForbiddenException,
  NotFoundException,
  type ExecutionContext,
} from "@nestjs/common";
import type { Reflector } from "@nestjs/core";

import type { MembershipsRepository } from "../../modules/memberships/memberships.repository";
import type { OrganizationsRepository } from "../../modules/organizations/organizations.repository";
import { OrganizationContextGuard } from "./organization-context.guard";

const ORG_A = "11111111-1111-1111-1111-111111111111";
const ORG_B = "22222222-2222-2222-2222-222222222222";

interface RoleSpec {
  key: string;
  scope?: "SYSTEM" | "ORGANIZATION";
  permissions?: string[];
}

interface RecordOptions {
  organizationId?: string;
  slug?: string;
  status?: "ACTIVE" | "SUSPENDED";
  /** Shortcut for a single role — ignored when `roles` is provided. */
  roleKey?: string;
  scope?: "SYSTEM" | "ORGANIZATION";
  permissions?: string[];
  /** Multi-role membership (ADR-0007). */
  roles?: RoleSpec[];
  joinedAt?: Date;
  organizationStatus?: "ACTIVE" | "SUSPENDED";
  organizationDeleted?: boolean;
}

function membershipRecord(options: RecordOptions = {}) {
  const {
    organizationId = ORG_A,
    slug = "hospital-a",
    status = "ACTIVE",
    roleKey = "HOSPITAL_ADMIN",
    scope = "ORGANIZATION",
    permissions = ["organization.read"],
    roles,
    joinedAt = new Date("2026-01-01T00:00:00.000Z"),
    organizationStatus = "ACTIVE",
    organizationDeleted = false,
  } = options;
  const roleSpecs: RoleSpec[] = roles ?? [{ key: roleKey, scope, permissions }];
  return {
    id: `membership-${organizationId.slice(0, 4)}`,
    organizationId,
    status,
    joinedAt,
    organization: {
      id: organizationId,
      slug,
      name: `Org ${slug}`,
      status: organizationStatus,
      deletedAt: organizationDeleted ? new Date() : null,
    },
    roles: roleSpecs.map((spec) => ({
      role: {
        key: spec.key,
        scope: spec.scope ?? "ORGANIZATION",
        rolePermissions: (spec.permissions ?? []).map((key) => ({
          deletedAt: null,
          permission: { key, deletedAt: null },
        })),
      },
    })),
  };
}

interface RequestShape {
  currentUser: { id: string; email: string };
  organizationContext?: unknown;
  headers: Record<string, string>;
  params?: Record<string, string>;
}

function httpContext(request: RequestShape): ExecutionContext {
  return {
    getHandler: () => ({}),
    getClass: () => ({}),
    switchToHttp: () => ({ getRequest: () => request }),
  } as unknown as ExecutionContext;
}

function build(options: {
  isPublic?: boolean;
  records?: ReturnType<typeof membershipRecord>[];
  organization?: { id: string; slug: string; name: string } | null;
}) {
  const reflector = {
    getAllAndOverride: jest.fn().mockReturnValue(options.isPublic ?? false),
  } as unknown as Reflector;
  const membershipsRepository = {
    findForUser: jest.fn().mockResolvedValue(options.records ?? []),
  } as unknown as MembershipsRepository;
  const organizationsRepository = {
    findActiveById: jest.fn().mockResolvedValue(options.organization ?? null),
  } as unknown as OrganizationsRepository;

  const guard = new OrganizationContextGuard(
    reflector,
    membershipsRepository,
    organizationsRepository,
  );
  return { guard, organizationsRepository };
}

function request(overrides: Partial<RequestShape> = {}): RequestShape {
  return {
    currentUser: { id: "user-1", email: "nina@example.com" },
    headers: {},
    ...overrides,
  };
}

describe("OrganizationContextGuard", () => {
  it("skips public routes", async () => {
    const { guard } = build({ isPublic: true });
    await expect(guard.canActivate(httpContext(request()))).resolves.toBe(true);
  });

  it("attaches a null context when the user has no memberships", async () => {
    const { guard } = build({ records: [] });
    const req = request();
    await expect(guard.canActivate(httpContext(req))).resolves.toBe(true);
    expect(req.organizationContext).toBeNull();
  });

  it("uses the single active membership as the default context", async () => {
    const { guard } = build({ records: [membershipRecord()] });
    const req = request();
    await guard.canActivate(httpContext(req));
    expect(req.organizationContext).toMatchObject({
      organizationId: ORG_A,
      organizationSlug: "hospital-a",
      roles: ["HOSPITAL_ADMIN"],
      permissions: ["organization.read"],
      hasSystemAccess: false,
    });
  });

  it("defaults to the earliest joined membership when several exist", async () => {
    const { guard } = build({
      records: [
        membershipRecord({
          organizationId: ORG_B,
          slug: "hospital-b",
          joinedAt: new Date("2026-02-01"),
        }),
        membershipRecord({
          organizationId: ORG_A,
          slug: "hospital-a",
          joinedAt: new Date("2026-01-01"),
        }),
      ],
    });
    const req = request();
    await guard.canActivate(httpContext(req));
    expect(req.organizationContext).toMatchObject({ organizationId: ORG_A });
  });

  it("selects the organization named by the x-organization-id header", async () => {
    const { guard } = build({
      records: [
        membershipRecord({ organizationId: ORG_A, slug: "hospital-a" }),
        membershipRecord({
          organizationId: ORG_B,
          slug: "hospital-b",
          roleKey: "READ_ONLY",
          permissions: ["organization.read", "shift.read"],
        }),
      ],
    });
    const req = request({ headers: { "x-organization-id": ORG_B } });
    await guard.canActivate(httpContext(req));
    expect(req.organizationContext).toMatchObject({
      organizationId: ORG_B,
      roles: ["READ_ONLY"],
    });
  });

  it("selects the organization named by the :orgId route parameter", async () => {
    const { guard } = build({
      records: [
        membershipRecord({ organizationId: ORG_A, slug: "hospital-a" }),
        membershipRecord({ organizationId: ORG_B, slug: "hospital-b" }),
      ],
    });
    const req = request({ params: { orgId: ORG_B } });
    await guard.canActivate(httpContext(req));
    expect(req.organizationContext).toMatchObject({ organizationId: ORG_B });
  });

  it("rejects a header that names an organization the user is not a member of", async () => {
    const { guard } = build({ records: [membershipRecord()] });
    const req = request({ headers: { "x-organization-id": ORG_B } });
    await expect(guard.canActivate(httpContext(req))).rejects.toBeInstanceOf(
      ForbiddenException,
    );
  });

  it("rejects conflicting header and route parameter for regular members", async () => {
    const { guard } = build({
      records: [
        membershipRecord({ organizationId: ORG_A, slug: "hospital-a" }),
        membershipRecord({ organizationId: ORG_B, slug: "hospital-b" }),
      ],
    });
    const req = request({
      headers: { "x-organization-id": ORG_A },
      params: { orgId: ORG_B },
    });
    await expect(guard.canActivate(httpContext(req))).rejects.toBeInstanceOf(
      ForbiddenException,
    );
  });

  it("rejects a malformed organization header", async () => {
    const { guard } = build({ records: [membershipRecord()] });
    const req = request({ headers: { "x-organization-id": "not-a-uuid" } });
    await expect(guard.canActivate(httpContext(req))).rejects.toBeInstanceOf(
      BadRequestException,
    );
  });

  it("rejects access through a suspended membership", async () => {
    const { guard } = build({
      records: [
        membershipRecord({ organizationId: ORG_A }),
        membershipRecord({
          organizationId: ORG_B,
          slug: "hospital-b",
          status: "SUSPENDED",
        }),
      ],
    });
    const req = request({ headers: { "x-organization-id": ORG_B } });
    await expect(guard.canActivate(httpContext(req))).rejects.toBeInstanceOf(
      ForbiddenException,
    );
  });

  it("yields no context for memberships in suspended organizations", async () => {
    const { guard } = build({
      records: [membershipRecord({ organizationStatus: "SUSPENDED" })],
    });
    const req = request();
    await guard.canActivate(httpContext(req));
    expect(req.organizationContext).toBeNull();
  });

  it("grants cross-organization context to SYSTEM-scope access without a membership", async () => {
    const { guard, organizationsRepository } = build({
      records: [
        membershipRecord({
          organizationId: ORG_A,
          slug: "platform",
          roleKey: "PLATFORM_ADMIN",
          scope: "SYSTEM",
          permissions: ["organization.read", "organization.delete"],
        }),
      ],
      organization: { id: ORG_B, slug: "hospital-b", name: "Hospital B" },
    });
    const req = request({ params: { orgId: ORG_B } });
    await guard.canActivate(httpContext(req));
    expect(organizationsRepository.findActiveById).toHaveBeenCalledWith(ORG_B);
    expect(req.organizationContext).toMatchObject({
      organizationId: ORG_B,
      membershipId: null,
      roles: ["PLATFORM_ADMIN"],
      hasSystemAccess: true,
    });
  });

  it("unions membership and system permissions in the context", async () => {
    const { guard } = build({
      records: [
        membershipRecord({
          organizationId: ORG_A,
          slug: "platform",
          roleKey: "PLATFORM_ADMIN",
          scope: "SYSTEM",
          permissions: ["organization.delete"],
        }),
        membershipRecord({
          organizationId: ORG_B,
          slug: "hospital-b",
          roleKey: "SCHEDULER",
          permissions: ["shift.create"],
        }),
      ],
    });
    const req = request({ headers: { "x-organization-id": ORG_B } });
    await guard.canActivate(httpContext(req));
    expect(req.organizationContext).toMatchObject({
      roles: ["SCHEDULER", "PLATFORM_ADMIN"],
      permissions: ["shift.create", "organization.delete"],
      hasSystemAccess: true,
    });
  });

  it("unions the roles and permissions of a multi-role membership (ADR-0007)", async () => {
    const { guard } = build({
      records: [
        membershipRecord({
          roles: [
            {
              key: "HOSPITAL_ADMIN",
              permissions: ["organization.update", "member.read"],
            },
            { key: "SCHEDULER", permissions: ["shift.create", "member.read"] },
          ],
        }),
      ],
    });
    const req = request();
    await guard.canActivate(httpContext(req));
    expect(req.organizationContext).toMatchObject({
      roles: ["HOSPITAL_ADMIN", "SCHEDULER"],
      permissions: ["organization.update", "member.read", "shift.create"],
      hasSystemAccess: false,
    });
  });

  it("grants system access when any role of a membership is SYSTEM-scoped", async () => {
    const { guard, organizationsRepository } = build({
      records: [
        membershipRecord({
          organizationId: ORG_A,
          slug: "platform",
          roles: [
            {
              key: "PLATFORM_ADMIN",
              scope: "SYSTEM",
              permissions: ["organization.delete"],
            },
            { key: "READ_ONLY", permissions: ["organization.read"] },
          ],
        }),
      ],
      organization: { id: ORG_B, slug: "hospital-b", name: "Hospital B" },
    });
    const req = request({ params: { orgId: ORG_B } });
    await guard.canActivate(httpContext(req));
    expect(organizationsRepository.findActiveById).toHaveBeenCalledWith(ORG_B);
    expect(req.organizationContext).toMatchObject({
      organizationId: ORG_B,
      membershipId: null,
      hasSystemAccess: true,
    });
  });

  it("returns 404 for a system user targeting an unknown organization", async () => {
    const { guard } = build({
      records: [
        membershipRecord({
          organizationId: ORG_A,
          slug: "platform",
          roleKey: "PLATFORM_ADMIN",
          scope: "SYSTEM",
        }),
      ],
      organization: null,
    });
    const req = request({ params: { orgId: ORG_B } });
    await expect(guard.canActivate(httpContext(req))).rejects.toBeInstanceOf(
      NotFoundException,
    );
  });
});
