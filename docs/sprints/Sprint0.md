# Sprint 0 — Repository Foundation (complete)

## Delivered

- Turborepo + pnpm monorepo (`apps/api`, `apps/web`, `packages/*`).
- TypeScript strict mode everywhere via shared `@hwp/tsconfig`.
- ESLint + Prettier + Husky + lint-staged + commitlint (conventional commits).
- NestJS API foundation:
  - Zod boot-time environment validation (fails fast).
  - Structured logging (nestjs-pino) with `x-request-id` correlation and
    secret redaction.
  - Global exception filter, validation pipe, response envelope
    interceptor, logging interceptor.
  - Rate limiting (Throttler), helmet, compression, CORS allowlist.
  - URI-versioned API: `/api/v1`.
  - Prisma + PostgreSQL module, Redis module (BullMQ connection ready).
  - `GET /api/v1/health` — database + Redis liveness/readiness.
  - Unit tests (config validation, response envelope, utils) and e2e
    health tests with infrastructure fakes.
- Next.js web foundation: App Router, Tailwind, shadcn/ui primitives,
  next-themes dark mode, TanStack Query, shared `@hwp/api-client`,
  landing page + live system-status page.
- Shared packages: `@hwp/types` (API contract + enums), `@hwp/utils`,
  `@hwp/api-client` (typed axios client for web + future mobile).
- Docker Compose (PostgreSQL, Redis, Mailpit, API, Web) + multi-stage
  Dockerfiles (turbo prune, non-root runners).
- nginx reverse-proxy config, setup/reset scripts.
- GitHub Actions CI: lint → typecheck → unit tests → e2e (with service
  containers) → build.
- Documentation: architecture, ADRs 0001–0003, security baseline, API
  overview, database conventions, Docker deployment.

## Verified

- `pnpm lint`, `pnpm typecheck`, `pnpm test`, `pnpm test:e2e`,
  `pnpm build` — all green (see CI).

## Next — Sprint 1: Identity

Users, roles, permissions, JWT + refresh-token rotation, RBAC guards,
password hashing (argon2), tenants table, audit logging.
