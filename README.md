# Healthcare Workforce Platform

**Blue Orbit Innovation Labs** — the healthcare workforce operating system.

Hospitals publish open shifts; verified healthcare professionals accept them
in minutes. The MVP is the shift marketplace; the architecture is built to grow
into attendance, AI rota, leave, compliance, credential management, payroll
export, reporting, analytics and mobile apps without major refactoring.

Current status: **Sprint M in progress** — repository maturity and engineering
standards. Sprint 4 (workforce) is complete. See [docs/product/ROADMAP.md](docs/product/ROADMAP.md).

---

## Tech stack

|              |                                                                          |
| ------------ | ------------------------------------------------------------------------ |
| Architecture | Modular monolith (Clean Architecture, DDD, SOLID)                        |
| Monorepo     | Turborepo + pnpm workspaces                                              |
| Backend      | NestJS · TypeScript (strict) · Prisma · PostgreSQL · Redis               |
| Frontend     | Next.js (App Router) · React · Tailwind CSS · shadcn/ui · TanStack Query |
| Auth         | Auth0 (Universal Login, PKCE, RS256/JWKS) — no credentials stored        |
| Market       | India first — internationalization-ready, UK / Middle East / global next |

---

## Quick start

**Requirements:** Node.js ≥ 20.11 (`.nvmrc`), pnpm ≥ 9 (`corepack enable`),
Docker + Docker Compose.

```bash
git clone <repo> && cd healthcare-workforce-platform
corepack enable
./infra/scripts/setup.sh    # copies .env, installs, starts DB, seeds
```

Then configure Auth0 and run:

```bash
pnpm dev        # http://localhost:3000 (web) · http://localhost:4000 (api)
```

Full setup guide (including Auth0): [docs/deployment/local-development.md](docs/deployment/local-development.md)

---

## Repository layout

```
apps/
  api/          NestJS API (modular monolith)
  web/          Next.js 15 web app
packages/
  types/        Shared API contracts + enums (@hwp/types)
  utils/        Pure shared utilities (@hwp/utils)
  api-client/   Typed Axios HTTP client (@hwp/api-client)
  eslint-config/  Shared ESLint config
  tsconfig/     Shared TypeScript configs
infra/
  docker/       docker-compose.yml
  nginx/        Reverse proxy config
  scripts/      setup.sh, reset-db.sh
docs/           All documentation → see docs/README_INDEX.md
.github/        PR template, CODEOWNERS, issue templates, CI
```

Details: [docs/architecture/folder-structure.md](docs/architecture/folder-structure.md)

---

## Development commands

```bash
pnpm dev             # start all apps with hot reload
pnpm dev:api         # API only (http://localhost:4000)
pnpm dev:web         # web only (http://localhost:3000)

pnpm db:generate     # regenerate Prisma client
pnpm db:migrate      # create + apply migration
pnpm db:seed         # seed permissions, roles, demo accounts (idempotent)
pnpm db:studio       # Prisma Studio

pnpm test            # all unit tests
pnpm --filter=@hwp/api test:e2e   # API e2e tests

pnpm lint
pnpm typecheck
pnpm format
pnpm build
```

---

## Documentation

**[docs/README_INDEX.md](docs/README_INDEX.md)** — complete documentation index.

Quick links:

- [Architecture overview](docs/architecture/overview.md)
- [Local development (full guide)](docs/deployment/local-development.md)
- [API reference](docs/api/overview.md)
- [Coding guidelines](docs/AI_DEVELOPMENT_GUIDELINES.md)
- [Architecture lock](docs/ARCHITECTURE_LOCK.md)
- [Product specification](docs/product/PRODUCT_SPECIFICATION.md)
- [Roadmap](docs/product/ROADMAP.md)
- [ADRs](docs/adr/)
- [Sprint records](docs/sprints/)
