import { UnauthorizedException } from "@nestjs/common";
import type { ConfigService } from "@nestjs/config";

import { Auth0ClaimsMapper } from "./auth0-claims.mapper";

const NAMESPACE = "https://hwp.blueorbit.dev";

function build(): Auth0ClaimsMapper {
  const config = { get: () => NAMESPACE } as unknown as ConfigService;
  return new Auth0ClaimsMapper(config as never);
}

describe("Auth0ClaimsMapper", () => {
  it("maps standard OIDC claims onto the identity contract", () => {
    const claims = build().map({
      sub: "auth0|abc123",
      email: "Nurse@Example.com",
      email_verified: true,
      given_name: "Nina",
      family_name: "Kaur",
      phone_number: "+91-9000000000",
      picture: "https://cdn.example.com/p.png",
    });

    expect(claims).toEqual({
      providerUserId: "auth0|abc123",
      email: "nurse@example.com",
      emailVerified: true,
      firstName: "Nina",
      lastName: "Kaur",
      phone: "+91-9000000000",
      avatarUrl: "https://cdn.example.com/p.png",
      organizationSlug: null,
    });
  });

  it("reads platform claims only from the configured namespace", () => {
    const claims = build().map({
      sub: "auth0|abc123",
      email: "nurse@example.com",
      organization_slug: "ignore-me",
      [`${NAMESPACE}/organization_slug`]: "city-general-hospital",
    });

    expect(claims.organizationSlug).toBe("city-general-hospital");
  });

  it("falls back to the display name when given/family names are absent", () => {
    const claims = build().map({
      sub: "auth0|abc123",
      email: "nurse@example.com",
      name: "Nina Kaur",
    });

    expect(claims.firstName).toBe("Nina");
    expect(claims.lastName).toBe("Kaur");
  });

  it("defaults emailVerified to false when the claim is absent", () => {
    const claims = build().map({
      sub: "auth0|abc123",
      email: "nurse@example.com",
    });
    expect(claims.emailVerified).toBe(false);
  });

  it("rejects a payload without a subject", () => {
    expect(() => build().map({ email: "nurse@example.com" })).toThrow(
      UnauthorizedException,
    );
  });

  it("rejects a payload without an email", () => {
    expect(() => build().map({ sub: "auth0|abc123" })).toThrow(
      UnauthorizedException,
    );
  });
});
