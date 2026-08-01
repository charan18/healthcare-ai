# Security Baseline

Applied from Sprint 0 and extended every sprint. Aligned with OWASP ASVS
level 2 expectations for a healthcare platform handling personal data.

## Transport & headers

- HTTPS terminated at the edge (nginx / cloud load balancer); `X-Forwarded-Proto`
  honoured.
- `helmet` sets secure headers (HSTS, X-Content-Type-Options, frame denial, …).
- CORS is an explicit allowlist (`CORS_ORIGINS`), credentials-scoped.

## Input handling

- Every request body is validated by `class-validator` DTOs through the global
  `ValidationPipe` with `whitelist: true` and `forbidNonWhitelisted: true`
  — unknown fields are rejected, never silently stored.
- Prisma parameterizes all queries (SQL-injection safe by construction); raw
  SQL is confined to health checks and requires review.

## Output handling

- Single `ApiErrorResponse` envelope; stack traces and internal details are
  logged, never returned. Production responses carry only error codes and
  safe messages.

## Rate limiting

- Global `ThrottlerGuard` (configurable via `THROTTLE_TTL_MS` / `THROTTLE_LIMIT`).
- Stricter per-route limits will be applied to auth and code-based
  check-in endpoints in later sprints.

## Logging & audit

- Structured JSON logs (pino) with request correlation ids.
- Authorization headers and cookies are redacted at the logger; the shared
  `redactSecrets` utility covers application-level payloads.
- Audit columns (`created_by`, `updated_by`) and an append-only audit log
  arrive with the Identity sprint (Sprint 1).

## Secrets

- No secrets in the repository: `.env` is git-ignored, `.env.example`
  documents required variables with placeholders only.
- Boot-time Zod validation fails fast on missing/invalid configuration.

## Dependency & supply chain

- Single `pnpm-lock.yaml`; CI installs with `--frozen-lockfile`.
- Docker images run as non-root users.
