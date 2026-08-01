import { UnauthorizedException } from "@nestjs/common";
import type { ConfigService } from "@nestjs/config";
import { createLocalJWKSet, exportJWK, generateKeyPair, SignJWT } from "jose";

import { Auth0ClaimsMapper } from "./auth0-claims.mapper";
import { Auth0IdentityProvider } from "./auth0-identity-provider";

const ISSUER = "https://tenant.us.auth0.com/";
const AUDIENCE = "https://api.hwp.blueorbit.dev";

type SigningKey = Awaited<ReturnType<typeof generateKeyPair>>["privateKey"];

describe("Auth0IdentityProvider", () => {
  let privateKey: SigningKey;
  let provider: Auth0IdentityProvider;

  async function sign(
    claims: Record<string, unknown>,
    options: {
      issuer?: string;
      audience?: string;
      expiresIn?: string;
      key?: SigningKey;
    } = {},
  ): Promise<string> {
    return new SignJWT(claims)
      .setProtectedHeader({ alg: "RS256", kid: "test-key" })
      .setSubject("auth0|user-1")
      .setIssuer(options.issuer ?? ISSUER)
      .setAudience(options.audience ?? AUDIENCE)
      .setIssuedAt()
      .setExpirationTime(options.expiresIn ?? "10m")
      .sign(options.key ?? privateKey);
  }

  beforeAll(async () => {
    const keyPair = await generateKeyPair("RS256");
    privateKey = keyPair.privateKey;

    const publicJwk = await exportJWK(keyPair.publicKey);
    publicJwk.kid = "test-key";
    publicJwk.alg = "RS256";
    publicJwk.use = "sig";

    const mapper = new Auth0ClaimsMapper({
      get: () => "https://hwp.blueorbit.dev",
    } as unknown as ConfigService as never);

    provider = new Auth0IdentityProvider(
      { issuer: ISSUER, audience: AUDIENCE, clockToleranceSeconds: 5 },
      mapper,
      createLocalJWKSet({ keys: [publicJwk] }),
    );
  });

  it("verifies a valid RS256 token and returns mapped claims", async () => {
    const token = await sign({
      email: "nurse@example.com",
      email_verified: true,
    });
    const claims = await provider.verifyAccessToken(token);

    expect(claims.providerUserId).toBe("auth0|user-1");
    expect(claims.email).toBe("nurse@example.com");
    expect(claims.emailVerified).toBe(true);
  });

  it("rejects a token signed by an unknown key", async () => {
    const otherKey = (await generateKeyPair("RS256")).privateKey;
    const token = await sign({ email: "nurse@example.com" }, { key: otherKey });
    await expect(provider.verifyAccessToken(token)).rejects.toBeInstanceOf(
      UnauthorizedException,
    );
  });

  it("rejects a wrong audience", async () => {
    const token = await sign(
      { email: "nurse@example.com" },
      { audience: "https://other.api" },
    );
    await expect(provider.verifyAccessToken(token)).rejects.toBeInstanceOf(
      UnauthorizedException,
    );
  });

  it("rejects a wrong issuer", async () => {
    const token = await sign(
      { email: "nurse@example.com" },
      { issuer: "https://evil.auth0.com/" },
    );
    await expect(provider.verifyAccessToken(token)).rejects.toBeInstanceOf(
      UnauthorizedException,
    );
  });

  it("rejects an expired token", async () => {
    const token = await sign(
      { email: "nurse@example.com" },
      { expiresIn: "-10m" },
    );
    await expect(provider.verifyAccessToken(token)).rejects.toBeInstanceOf(
      UnauthorizedException,
    );
  });

  it("rejects a malformed token", async () => {
    await expect(
      provider.verifyAccessToken("not-a-jwt"),
    ).rejects.toBeInstanceOf(UnauthorizedException);
  });

  it("propagates claim-mapping failures as 401s", async () => {
    const token = await sign({});
    await expect(provider.verifyAccessToken(token)).rejects.toBeInstanceOf(
      UnauthorizedException,
    );
  });
});
