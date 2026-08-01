# Healthcare Workforce Platform

**Blue Orbit Innovation Labs** — the healthcare workforce operating system.

Hospitals publish open shifts; verified healthcare professionals accept them
in minutes. The MVP is the shift marketplace; the architecture is built to
grow into attendance, AI rota, leave, compliance, credential management,
payroll export, reporting, analytics, forecasting and mobile apps without
major refactoring.

## Overview

|              |                                                                          |
| ------------ | ------------------------------------------------------------------------ |
| Architecture | Modular monolith (Clean Architecture, DDD, SOLID)                        |
| Monorepo     | Turborepo + pnpm workspaces                                              |
| Backend      | NestJS · TypeScript (strict) · Prisma · PostgreSQL · Redis               |
| Frontend     | Next.js (App Router) · React · Tailwind CSS · shadcn/ui · TanStack Query |
| Market       | India first — internationalization-ready, UK / Middle East / global next |
| API contract | URI-versioned (`/api/v1`), shared typed envelopes (`@hwp/types`)         |

Key properties: multi-tenant with strict tenant isolation, authentication
delegated to Auth0 (Universal Login, PKCE, RS256/JWKS verification —
no credentials are ever stored), permission-based authorization (RBAC)
owned entirely by the platform, replaceable infrastructure (storage,
notifications, queues), structured logging with request correlation,
and a mobile-ready API (no browser-only behaviour).

Current status: **Sprint 4 complete** — workforce management is live
(ADR-0008): profession-driven healthcare professional profiles, credentialing,
availability, and a formal verification state machine. Professions and their
rules are data, not code — adding a new profession requires only a seed record.
Twelve new workforce permissions extend the RBAC matrix. Multi-tenant isolation
is enforced at both the guard and repository layer. Authentication runs on Auth0
behind a provider-agnostic port (ADR-0005). See [docs/sprints](docs/sprints/).

## Technology

**Backend** — NestJS, Prisma ORM, PostgreSQL 16, Redis 7, jose (JWT/JWKS),
class-validator, helmet, @nestjs/throttler, nestjs-pino, @nestjs/terminus,
Zod (environment validation).

**Frontend** — Next.js 15 (App Router), React 19, @auth0/nextjs-auth0,
Tailwind CSS, shadcn/ui, TanStack Query, axios, next-themes (dark mode).

**Identity** — Auth0 (Universal Login, Authorization Code + PKCE).

**Tooling** — TypeScript strict, ESLint, Prettier, Husky, lint-staged,
commitlint (conventional commits), Jest + Supertest + Vitest, GitHub
Actions, Docker.

## Folder structure

```
├── apps/
│   ├── api/                    # NestJS API (modular monolith)
│   │   ├── prisma/             # Schema & migrations
│   │   ├── src/
│   │   │   ├── common/         # Global filters, interceptors
│   │   │   ├── config/         # Env validation (Zod)
│   │   │   ├── infrastructure/ # Adapters: prisma, redis, logger
│   │   │   └── modules/        # Feature modules (health, …)
│   │   └── test/               # e2e tests
│   └── web/                    # Next.js web app
│       └── src/
│           ├── app/            # App Router pages
│           ├── components/     # UI + providers
│           └── lib/            # api client, utils
├── packages/
│   ├── tsconfig/               # Shared TS configs
│   ├── eslint-config/          # Shared ESLint configs
│   ├── types/                  # API contract, enums (@hwp/types)
│   ├── utils/                  # Shared pure utilities (@hwp/utils)
│   └── api-client/             # Typed axios client (@hwp/api-client)
├── infra/
│   ├── docker/                 # docker-compose.yml
│   ├── nginx/                  # Reverse proxy config
│   └── scripts/                # setup.sh, reset-db.sh
├── docs/
│   ├── architecture/           # System architecture
│   ├── api/                    # API conventions
│   ├── database/               # DB conventions
│   ├── deployment/             # Docker deployment
│   ├── security/               # Security baseline
│   ├── decisions/              # ADRs
│   └── sprints/                # Sprint records
└── .github/workflows/          # CI
```

`apps/mobile` and `apps/docs` are planned (React Native + Expo); the API is
already mobile-ready.

## Requirements

- Node.js ≥ 20.11 (see `.nvmrc`)
- pnpm ≥ 9 (`corepack enable` provides the pinned version)
- Docker + Docker Compose

## Installation

```bash
git clone <repo> && cd healthcare-workforce-platform
corepack enable
./infra/scripts/setup.sh
```

The setup script copies env files, installs dependencies, starts
PostgreSQL/Redis, generates the Prisma client and applies migrations.

Auth0 must be configured before sign-in works — see
[docs/iam/auth0-setup-guide.md](docs/iam/auth0-setup-guide.md).

Manual alternative:

```bash
cp apps/api/.env.example apps/api/.env
cp apps/web/.env.example apps/web/.env
pnpm install
pnpm docker:up        # or start only infra services, see below
pnpm db:generate && pnpm db:push
```

## Environment variables

See `apps/api/.env.example` and `apps/web/.env.example` for the complete,
commented list. The API validates its environment with Zod at boot and
refuses to start on invalid configuration. No secrets are ever committed —
`.env` is git-ignored.

Key variables:

| Variable                                                   | App       | Purpose                                            |
| ---------------------------------------------------------- | --------- | -------------------------------------------------- |
| `DATABASE_URL`                                             | api       | PostgreSQL connection string                       |
| `REDIS_HOST` / `REDIS_PORT`                                | api       | Redis cache (permissions)                          |
| `CORS_ORIGINS`                                             | api       | Comma-separated allowed origins                    |
| `LOG_LEVEL`                                                | api       | pino level (fatal…trace)                           |
| `THROTTLE_*`                                               | api       | Global rate limiting                               |
| `AUTH0_ISSUER_URL`                                         | api       | Auth0 tenant issuer (token verification)           |
| `AUTH0_AUDIENCE`                                           | api + web | Auth0 API identifier                               |
| `AUTH0_CLAIMS_NAMESPACE`                                   | api       | Namespace for custom claims (organization slug)    |
| `IAM_AUTO_PROVISION`                                       | api       | Auto-provision unknown identities (default false)  |
| `WEB_BASE_URL`                                             | api       | Web app URL for invitation links                   |
| `INVITATION_TTL_HOURS`                                     | api       | Invitation token lifetime (default 72)             |
| `ALLOW_SELF_SERVICE_ORGANIZATIONS`                         | api       | Self-service org founding on/off (default true)    |
| `AUTH0_DOMAIN` / `AUTH0_CLIENT_ID` / `AUTH0_CLIENT_SECRET` | web       | Regular Web Application credentials                |
| `AUTH0_SECRET`                                             | web       | Session-cookie encryption (`openssl rand -hex 32`) |
| `APP_BASE_URL`                                             | web       | Public app URL (callback/logout)                   |
| `NEXT_PUBLIC_API_URL`                                      | web       | API base URL (inlined at build time)               |

## Docker

```bash
pnpm docker:up     # full stack: postgres, redis, api, web
pnpm docker:logs   # follow logs
pnpm docker:down   # stop
```

Details: [docs/deployment/docker.md](docs/deployment/docker.md).

## Running locally

Backing services in Docker, apps with hot reload:

```bash
docker compose -f infra/docker/docker-compose.yml up -d postgres redis
pnpm dev
```

### Running the backend

```bash
pnpm dev:api       # http://localhost:4000 — health at /api/v1/health
```

### Running the frontend

```bash
pnpm dev:web       # http://localhost:3000 — live status at /health
```

### Running the database

```bash
pnpm db:generate   # generate the Prisma client
pnpm db:migrate    # create/apply migrations (dev)
pnpm db:push       # push schema without a migration (dev only)
pnpm db:seed       # seed permissions, roles, platform + demo accounts (idempotent)
pnpm db:studio     # Prisma Studio
infra/scripts/reset-db.sh   # destructive local reset
```

### Seeded development accounts

After `pnpm db:seed`, these credential-free accounts exist:

| Account                     | Role           | Tenant                |
| --------------------------- | -------------- | --------------------- |
| `admin@blueorbit.local`     | Super Admin    | Platform              |
| `admin@citygeneral.example` | Hospital Admin | City General Hospital |
| `hr@citygeneral.example`    | HR             | City General Hospital |

Accounts hold no passwords — authentication is Auth0's job. Create users
with the same email addresses in your Auth0 tenant (email verified),
then sign in at `http://localhost:3000` → **Sign in** (Universal Login).
On first login the identity is linked to the seeded account by verified
email automatically. Details:
[docs/iam/auth0-setup-guide.md](docs/iam/auth0-setup-guide.md).

## Testing

```bash
pnpm test                          # unit tests (all workspaces)
pnpm --filter=@hwp/api test:e2e    # API end-to-end tests
```

## Linting & formatting

```bash
pnpm lint
pnpm typecheck
pnpm format         # write
pnpm format:check   # check
```

Husky runs lint-staged on pre-commit and commitlint on commit messages
(conventional commits: `feat(api): …`, `fix(web): …`).

## CI/CD

GitHub Actions (`.github/workflows/ci.yml`) on every push/PR to `main` and
`develop`:

1. **quality** — install (frozen lockfile) → Prisma generate → lint →
   typecheck → unit tests
2. **e2e** — API e2e tests against Postgres/Redis service containers
3. **build** — full monorepo build (gated on quality)

## Deployment

Multi-stage Docker images per app (turbo-pruned, non-root runners) behind
nginx or a cloud load balancer; migrations applied with
`prisma migrate deploy` before rollout. See
[docs/deployment/docker.md](docs/deployment/docker.md).

## Branch strategy

- `main` — production-ready, protected, releases tagged from here.
- `develop` — integration branch for the current sprint.
- `feat/<scope>-<summary>` — short-lived feature branches, PR into
  `develop` with green CI and review.

## Troubleshooting

| Symptom                                                                   | Fix                                                                                          |
| ------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------- |
| `pnpm: command not found`                                                 | `corepack enable`                                                                            |
| Typecheck fails with `Module '"@prisma/client"' has no exported member …` | Stale generated client after a schema change — run `pnpm db:generate`, then re-run typecheck |
| API fails to boot with “Invalid environment configuration”                | Check `apps/api/.env` against `.env.example`; the message lists every invalid variable       |
| Prisma can't reach the database                                           | Ensure Postgres is up: `docker compose -f infra/docker/docker-compose.yml ps`                |
| Port already in use (3000/4000/5432/6379)                                 | Stop the conflicting process or change the port in `.env` / compose                          |
| Web status page shows “API unreachable”                                   | Start the API (`pnpm dev:api`) and verify `NEXT_PUBLIC_API_URL`                              |
| Sign-in redirects back to the landing page                                | Auth0 env mismatch in `apps/web/.env` — see docs/iam/troubleshooting.md                      |
| API returns 401 with a valid Auth0 session                                | `AUTH0_AUDIENCE`/`AUTH0_ISSUER_URL` mismatch — see docs/iam/troubleshooting.md               |
| Stale dependencies after pulling                                          | `pnpm install` (lockfile changed)                                                            |

## Contributing

1. Branch from `develop`, follow conventional commits.
2. Keep the architecture rules: business logic in services, database in
   repositories, HTTP in controllers, adapters in infrastructure.
3. Update docs and this README with any behaviour change.
4. CI must be green: lint, typecheck, tests, build.

## Documentation

- [Architecture](docs/architecture/overview.md)
- [IAM](docs/iam/README.md) — flows, Auth0 setup, troubleshooting, security
- [API](docs/api/overview.md) · [Database](docs/database/conventions.md)
- [Security baseline](docs/security/baseline.md)
- [Deployment](docs/deployment/docker.md)
- [Decision records](docs/decisions/) · [Sprint records](docs/sprints/)
