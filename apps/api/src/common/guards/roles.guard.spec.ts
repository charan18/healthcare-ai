import { ForbiddenException, type ExecutionContext } from "@nestjs/common";
import type { Reflector } from "@nestjs/core";
import type { CurrentOrganization } from "@hwp/types";

import { RolesGuard } from "./roles.guard";

function build(options: { isPublic?: boolean; required?: string[] }) {
  const reflector = {
    getAllAndOverride: jest.fn((key: string) => {
      if (key === "isPublic") return options.isPublic ?? false;
      if (key === "requiredRoles") return options.required;
      return undefined;
    }),
  } as unknown as Reflector;
  return new RolesGuard(reflector);
}

function contextWith(roles?: string[]): ExecutionContext {
  const organizationContext: CurrentOrganization | null =
    roles === undefined
      ? null
      : {
          organizationId: "org-1",
          organizationSlug: "city-general",
          organizationName: "City General",
          membershipId: "membership-1",
          roles: roles as CurrentOrganization["roles"],
          permissions: [],
          hasSystemAccess: false,
        };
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

describe("RolesGuard", () => {
  it("allows public routes", () => {
    expect(build({ isPublic: true }).canActivate(contextWith())).toBe(true);
  });

  it("allows when the context holds a required role", () => {
    const guard = build({ required: ["PLATFORM_ADMIN"] });
    expect(
      guard.canActivate(contextWith(["PLATFORM_ADMIN", "HOSPITAL_ADMIN"])),
    ).toBe(true);
  });

  it("denies when no required role matches", () => {
    const guard = build({ required: ["PLATFORM_ADMIN"] });
    expect(() => guard.canActivate(contextWith(["HOSPITAL_ADMIN"]))).toThrow(
      ForbiddenException,
    );
  });

  it("denies when there is no organization context", () => {
    const guard = build({ required: ["PLATFORM_ADMIN"] });
    expect(() => guard.canActivate(contextWith())).toThrow(ForbiddenException);
  });
});
