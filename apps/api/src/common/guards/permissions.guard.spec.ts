import { ForbiddenException, type ExecutionContext } from "@nestjs/common";
import type { Reflector } from "@nestjs/core";
import type { CurrentOrganization } from "@hwp/types";

import { PermissionsGuard } from "./permissions.guard";

function organizationContext(permissions: string[]): CurrentOrganization {
  return {
    organizationId: "org-1",
    organizationSlug: "city-general",
    organizationName: "City General",
    membershipId: "membership-1",
    roles: ["HOSPITAL_ADMIN"],
    permissions: permissions as CurrentOrganization["permissions"],
    hasSystemAccess: false,
  };
}

function contextWith(
  organizationContext?: CurrentOrganization | null,
): ExecutionContext {
  return {
    getHandler: () => ({}),
    getClass: () => ({}),
    switchToHttp: () => ({
      getRequest: () => ({
        currentUser: { id: "u1", email: "a@b.c" },
        organizationContext,
      }),
    }),
  } as unknown as ExecutionContext;
}

function build(options: { isPublic?: boolean; required?: string[] }) {
  const reflector = {
    getAllAndOverride: jest.fn((key: string) => {
      if (key === "isPublic") return options.isPublic ?? false;
      if (key === "requiredPermissions") return options.required;
      return undefined;
    }),
  } as unknown as Reflector;

  return new PermissionsGuard(reflector);
}

describe("PermissionsGuard", () => {
  it("allows public routes without any checks", () => {
    expect(build({ isPublic: true }).canActivate(contextWith())).toBe(true);
  });

  it("allows authenticated routes with no permission metadata", () => {
    expect(build({ required: undefined }).canActivate(contextWith(null))).toBe(
      true,
    );
  });

  it("allows when every required permission is granted by the context", () => {
    const guard = build({ required: ["user.read", "user.update"] });
    expect(
      guard.canActivate(
        contextWith(
          organizationContext(["user.read", "user.update", "shift.read"]),
        ),
      ),
    ).toBe(true);
  });

  it("denies when any required permission is missing", () => {
    const guard = build({ required: ["user.read", "organization.delete"] });
    expect(() =>
      guard.canActivate(contextWith(organizationContext(["user.read"]))),
    ).toThrow(ForbiddenException);
  });

  it("denies when there is no organization context at all", () => {
    const guard = build({ required: ["user.read"] });
    expect(() => guard.canActivate(contextWith(null))).toThrow(
      ForbiddenException,
    );
  });
});
