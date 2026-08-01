# Monorepo Folder Structure

## Top-level layout

```
healthcare-workforce-platform/
├── apps/
│   ├── api/                    NestJS API (modular monolith)
│   └── web/                    Next.js 15 web app
├── packages/
│   ├── types/                  Shared API contracts + enums (@hwp/types)
│   ├── utils/                  Pure shared utilities (@hwp/utils)
│   ├── api-client/             Typed Axios HTTP client (@hwp/api-client)
│   ├── eslint-config/          Shared ESLint configuration
│   └── tsconfig/               Shared TypeScript configurations
├── infra/
│   ├── docker/                 docker-compose.yml (full stack + backing services)
│   ├── nginx/                  Reverse proxy configuration
│   └── scripts/                setup.sh, reset-db.sh
├── docs/                       All documentation (see docs/README_INDEX.md)
├── .github/                    PR template, CODEOWNERS, issue templates, CI
├── turbo.json                  Turborepo task pipeline
├── pnpm-workspace.yaml         pnpm workspace configuration
└── package.json                Root scripts, shared dev dependencies
```

---

## `apps/api/` — NestJS API

```
apps/api/
├── prisma/
│   ├── schema.prisma           Single Prisma schema (all models)
│   ├── migrations/             One folder per migration (timestamped)
│   └── seed.ts                 Idempotent seed (permissions, roles, demo data)
├── src/
│   ├── main.ts                 Entry point (bootstrap)
│   ├── app.module.ts           Root module (imports all feature modules)
│   ├── app.setup.ts            Global middleware, pipes, interceptors, filters
│   ├── common/
│   │   ├── decorators/         @CurrentUser, @CurrentOrganization, @Public,
│   │   │                       @RequirePermissions, @Roles
│   │   ├── events/             DomainEventBus port, EventEmitter2 adapter,
│   │   │                       domain-events.ts catalog
│   │   ├── filters/            HttpExceptionFilter → ApiErrorResponse envelope
│   │   ├── guards/             JwtAuthGuard, OrganizationContextGuard,
│   │   │                       PermissionsGuard, RolesGuard
│   │   ├── interceptors/       ResponseInterceptor (ApiResponse), LoggingInterceptor
│   │   └── types/              Internal shared types (not for packages/)
│   ├── config/
│   │   └── env.validation.ts   Zod schema; API refuses to boot on bad config
│   ├── infrastructure/
│   │   ├── prisma/             PrismaService + module
│   │   ├── redis/              RedisService + module (ioredis)
│   │   └── logger/             nestjs-pino setup, redactSecrets
│   └── modules/
│       ├── health/             GET /api/v1/health (liveness + readiness)
│       ├── iam/                JwtAuthGuard, IdentityProvider port, Auth0 adapter,
│       │                       IdentitySyncService, Auth0ClaimsMapper
│       ├── users/              User profile CRUD
│       ├── organizations/      Org CRUD, settings
│       ├── memberships/        Invitations, role assignment, member lifecycle
│       ├── permissions/        Permission catalog (read-only API)
│       ├── roles/              Role catalog (read-only API)
│       ├── audit/              AuditService port, PrismaAuditService, listener
│       └── workforce/          Healthcare professional profiles + sub-modules
│           ├── professionals/
│           ├── registrations/
│           ├── verification/
│           ├── professions/
│           ├── specialties/
│           ├── credentials/
│           ├── skills/
│           ├── professional-credentials/
│           ├── professional-skills/
│           ├── documents/
│           ├── availability/
│           └── storage/        StorageProvider port + LocalStorageProvider
└── test/
    ├── helpers/                In-memory Prisma, JWKS, identity helpers
    ├── seed-state.ts           Test data builders
    └── *.e2e-spec.ts           End-to-end test suites
```

---

## `apps/web/` — Next.js 15 App

```
apps/web/
└── src/
    ├── app/                    App Router pages and layouts
    │   ├── (auth)/             Auth0 SDK routes (/auth/*)
    │   ├── (protected)/        Authenticated pages (account, org, workforce)
    │   └── page.tsx            Landing page
    ├── components/             Shared UI components (shadcn/ui based)
    └── lib/                    API client instance, auth helpers, utilities
```

---

## `packages/` — Shared Packages

| Package         | Name                 | Content                                                                                             |
| --------------- | -------------------- | --------------------------------------------------------------------------------------------------- |
| `types`         | `@hwp/types`         | `ApiResponse`, `Paginated`, enums (`VerificationStatus`, `EmploymentType`, …), permission constants |
| `utils`         | `@hwp/utils`         | Pure utilities: date helpers, slug generator, `redactSecrets`                                       |
| `api-client`    | `@hwp/api-client`    | Typed Axios client; token injection via caller-provided function                                    |
| `eslint-config` | `@hwp/eslint-config` | Shared ESLint rule sets (base, Next.js, NestJS)                                                     |
| `tsconfig`      | `@hwp/tsconfig`      | `base.json`, `nestjs.json`, `nextjs.json`, `library.json`                                           |

### Rules for `packages/`

- Business modules, controllers, services and repositories stay in `apps/api/`.
- `packages/` is for code shared between two or more apps or between an app and
  a future SDK consumer.
- No UI package today — shadcn/ui is used directly in `apps/web/`. A shared UI
  package is a future concern (when `apps/mobile` arrives).
- `packages/api-client` will be renamed to `packages/sdk` when `apps/mobile`
  lands (ADR-0009).

---

## Planned additions

| Path            | When          | Purpose                                    |
| --------------- | ------------- | ------------------------------------------ |
| `apps/mobile/`  | Mobile sprint | React Native / Expo app                    |
| `apps/docs/`    | Docs sprint   | Public developer documentation site        |
| `packages/sdk/` | Mobile sprint | Renamed from `api-client`, broadened scope |
