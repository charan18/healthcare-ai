import { z } from "zod";

/**
 * Boot-time environment validation.
 *
 * The process refuses to start when configuration is invalid —
 * misconfiguration must never reach production traffic.
 */
const envSchema = z.object({
  NODE_ENV: z
    .enum(["development", "test", "production"])
    .default("development"),
  PORT: z.coerce.number().int().min(1).max(65535).default(4000),

  DATABASE_URL: z
    .string()
    .url()
    .refine((value) => value.startsWith("postgres"), {
      message: "DATABASE_URL must be a PostgreSQL connection string",
    }),

  REDIS_HOST: z.string().min(1).default("localhost"),
  REDIS_PORT: z.coerce.number().int().min(1).max(65535).default(6379),
  REDIS_PASSWORD: z
    .string()
    .optional()
    .transform((value) => (value === "" ? undefined : value)),

  CORS_ORIGINS: z
    .string()
    .default("http://localhost:3000")
    .transform((value) =>
      value
        .split(",")
        .map((origin) => origin.trim())
        .filter(Boolean),
    ),

  LOG_LEVEL: z
    .enum(["fatal", "error", "warn", "info", "debug", "trace"])
    .default("info"),

  THROTTLE_TTL_MS: z.coerce.number().int().positive().default(60_000),
  THROTTLE_LIMIT: z.coerce.number().int().positive().default(100),

  // ---- Identity provider (Auth0 — ADR-0005) ----
  // Authentication is fully delegated; the API only verifies tokens.
  AUTH0_ISSUER_URL: z
    .string()
    .url()
    .transform((value) => (value.endsWith("/") ? value : `${value}/`)),
  AUTH0_AUDIENCE: z
    .string()
    .min(1, "AUTH0_AUDIENCE (API identifier) is required"),
  AUTH0_CLAIMS_NAMESPACE: z
    .string()
    .min(1)
    .default("https://hwp.blueorbit.dev"),

  // ---- First-login provisioning ----
  IAM_AUTO_PROVISION: z
    .enum(["true", "false"])
    .default("false")
    .transform((value) => value === "true"),
  IAM_DEFAULT_ROLE_KEY: z.string().min(1).default("HEALTHCARE_PROFESSIONAL"),

  // ---- Invitations (ADR-0006) ----
  // Used to build invitation acceptance links; no e-mail is sent yet.
  WEB_BASE_URL: z.string().url().default("http://localhost:3000"),
  INVITATION_TTL_HOURS: z.coerce.number().int().positive().default(72),

  // ---- Organization founding (ADR-0007) ----
  // When false, only SYSTEM-scope users can create organizations
  // (platform provisioning — no automatic founder membership).
  ALLOW_SELF_SERVICE_ORGANIZATIONS: z
    .enum(["true", "false"])
    .default("true")
    .transform((value) => value === "true"),

  // ---- Seeding (development only) ----
  SEED_ADMIN_EMAIL: z.string().email().optional(),
});

export type Environment = z.infer<typeof envSchema>;

/** @nestjs/config `validate` hook — throws on invalid environment. */
export function validateEnvironment(
  config: Record<string, unknown>,
): Environment {
  const parsed = envSchema.safeParse(config);
  if (!parsed.success) {
    const issues = parsed.error.issues
      .map((issue) => `  - ${issue.path.join(".")}: ${issue.message}`)
      .join("\n");
    throw new Error(`Invalid environment configuration:\n${issues}`);
  }
  return parsed.data;
}
