import { validateEnvironment } from "./env.validation";

const validEnv = {
  NODE_ENV: "test",
  PORT: "4000",
  DATABASE_URL: "postgresql://user:pass@localhost:5432/hwp",
  REDIS_HOST: "localhost",
  REDIS_PORT: "6379",
  AUTH0_ISSUER_URL: "https://tenant.us.auth0.com/",
  AUTH0_AUDIENCE: "https://api.hwp.blueorbit.dev",
};

describe("validateEnvironment", () => {
  it("parses and coerces a valid environment", () => {
    const env = validateEnvironment({ ...validEnv });
    expect(env.PORT).toBe(4000);
    expect(env.REDIS_PORT).toBe(6379);
    expect(env.CORS_ORIGINS).toEqual(["http://localhost:3000"]);
    expect(env.LOG_LEVEL).toBe("info");
  });

  it("splits comma-separated CORS origins", () => {
    const env = validateEnvironment({
      ...validEnv,
      CORS_ORIGINS: "https://a.example.com, https://b.example.com",
    });
    expect(env.CORS_ORIGINS).toEqual([
      "https://a.example.com",
      "https://b.example.com",
    ]);
  });

  it("rejects a non-PostgreSQL DATABASE_URL", () => {
    expect(() =>
      validateEnvironment({
        ...validEnv,
        DATABASE_URL: "mysql://localhost/db",
      }),
    ).toThrow("Invalid environment configuration");
  });

  it("rejects an out-of-range port", () => {
    expect(() => validateEnvironment({ ...validEnv, PORT: "99999" })).toThrow(
      "Invalid environment configuration",
    );
  });

  it("rejects a missing Auth0 issuer", () => {
    const env = { ...validEnv } as Record<string, unknown>;
    delete env["AUTH0_ISSUER_URL"];
    expect(() => validateEnvironment(env)).toThrow(
      "Invalid environment configuration",
    );
  });

  it("rejects a missing Auth0 audience", () => {
    const env = { ...validEnv } as Record<string, unknown>;
    delete env["AUTH0_AUDIENCE"];
    expect(() => validateEnvironment(env)).toThrow(
      "Invalid environment configuration",
    );
  });

  it("normalizes the issuer URL to a trailing slash", () => {
    const env = validateEnvironment({
      ...validEnv,
      AUTH0_ISSUER_URL: "https://tenant.us.auth0.com",
    });
    expect(env.AUTH0_ISSUER_URL).toBe("https://tenant.us.auth0.com/");
  });

  it("applies identity and provisioning defaults", () => {
    const env = validateEnvironment({ ...validEnv });
    expect(env.AUTH0_CLAIMS_NAMESPACE).toBe("https://hwp.blueorbit.dev");
    expect(env.IAM_AUTO_PROVISION).toBe(false);
    expect(env.IAM_DEFAULT_ROLE_KEY).toBe("HEALTHCARE_PROFESSIONAL");
  });

  it("parses IAM_AUTO_PROVISION as a strict boolean string", () => {
    expect(
      validateEnvironment({ ...validEnv, IAM_AUTO_PROVISION: "true" })
        .IAM_AUTO_PROVISION,
    ).toBe(true);
    expect(() =>
      validateEnvironment({ ...validEnv, IAM_AUTO_PROVISION: "yes" }),
    ).toThrow("Invalid environment configuration");
  });
});
