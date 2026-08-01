# Architecture Overview

## Style

The platform is a **modular monolith** — one deployable API, many strictly
bounded feature modules. This is a deliberate choice over microservices
(see [ADR-0001](../decisions/ADR-0001-modular-monolith.md)): the team gets
microservice-grade isolation without distributed-systems overhead, and modules
can be extracted into services later if scale ever demands it.

## Layers (Clean Architecture)

Each feature module under `apps/api/src/modules/<feature>` follows the same
internal structure:

```
modules/<feature>/
  <feature>.module.ts        # NestJS wiring (dependency injection)
  <feature>.controller.ts    # HTTP only — routing, DTOs, auth guards
  <feature>.service.ts       # Business logic only — no HTTP, no SQL
  <feature>.repository.ts    # Database only — Prisma queries
  dto/                       # Request/response DTOs (class-validator)
```

| Layer          | Depends on                               | Never depends on       |
| -------------- | ---------------------------------------- | ---------------------- |
| Controller     | Services                                 | Prisma, repositories   |
| Service        | Repositories                             | Express/Nest HTTP APIs |
| Repository     | PrismaService                            | HTTP, DTOs             |
| Infrastructure | Adapters (ioredis, S3 SDK, WhatsApp API) | Feature modules        |

Infrastructure lives in `src/infrastructure/` and is exposed through
provider tokens (`REDIS_CLIENT`, storage, notifications), so any adapter
can be swapped — e.g. Cloudflare R2 for another S3-compatible store, or one
WhatsApp provider for another — without touching feature modules.

## Request pipeline

```
Request
  → helmet (security headers)
  → compression
  → CORS allowlist
  → ThrottlerGuard (rate limiting)
  → pino-http (structured log + x-request-id correlation)
  → JwtAuthGuard (bearer token → authenticated principal; @Public bypass)
  → OrganizationContextGuard (memberships → CurrentOrganization, ADR-0006)
  → PermissionsGuard (@RequirePermissions ↔ context permissions)
  → RolesGuard (coarse gate for exceptional routes only)
  → ValidationPipe (class-validator, whitelist, forbid unknown)
  → Controller → Service → Repository
  → ResponseInterceptor (ApiResponse envelope)
  → LoggingInterceptor (duration)
Errors at any point → HttpExceptionFilter (ApiErrorResponse envelope)
```

## Feature modules

| Module                | Path                    | Scope                                                  | Sprint |
| --------------------- | ----------------------- | ------------------------------------------------------ | ------ |
| `IamModule`           | `modules/iam`           | Auth0 identity, JWT guard, auto-provisioning           | 1–2    |
| `UsersModule`         | `modules/users`         | User profiles                                          | 1–2    |
| `OrganizationsModule` | `modules/organizations` | Org CRUD, settings                                     | 3      |
| `MembershipsModule`   | `modules/memberships`   | Invitations, roles, member lifecycle                   | 3      |
| `PermissionsModule`   | `modules/permissions`   | Permission catalog                                     | 3      |
| `RolesModule`         | `modules/roles`         | Role catalog                                           | 3      |
| `AuditModule`         | `modules/audit`         | Append-only audit trail (event-sourced)                | 3      |
| `WorkforceModule`     | `modules/workforce`     | Professionals, credentials, availability, verification | 4      |
| `HealthModule`        | `modules/health`        | Liveness + readiness probes                            | 0      |

`WorkforceModule` is `@Global()` — `ProfessionalsRepository` and
`ProfessionalsService` are available to future shift/attendance modules
without explicit re-imports.

## Multi-tenancy

Single deployment, many hospitals; one user can belong to many
organizations with a different role in each (ADR-0006). Tenancy rules:

1. `Organization ↔ User` goes through the `Membership` pivot (one role
   per pair, unique). There is no way to query across organizations by
   accident: organization-scoped repository methods take the id from
   the **resolved context**, never from client input.
2. Every authenticated request resolves its organization context in the
   `OrganizationContextGuard` — `:orgId` parameter or
   `x-organization-id` header, validated against memberships; default
   is the single/earliest ACTIVE membership.
3. Inaccessible targets — non-member, suspended, deleted, nonexistent —
   get a uniform 403; existence is never disclosed.
4. Cross-organization access is data (`Role.scope = SYSTEM`), not code;
   system contexts carry `membershipId: null`.
5. See [multi-tenancy.md](multi-tenancy.md) for the pipeline and
   sequence diagrams.

## Internationalization

- All timestamps are UTC ISO-8601; localization is presentation-layer only.
- Currency, date formats and copy will use i18n libraries per client
  (next-intl for web, i18n-js for Expo).
- Initial market: India. Data model assumes configurable time zones and
  currencies per organization from day one.

## Mobile readiness (React Native / Expo, future)

- No browser-only behaviour anywhere in the backend: cookie-free bearer
  tokens, JSON everywhere, no HTML responses.
- `packages/api-client` uses axios (React Native compatible) and injects
  the access token via a caller-provided function — web supplies one from
  its session store, mobile will supply one from secure storage.
- File uploads will use pre-signed URLs (S3-compatible R2), which work
  identically on web and mobile.
- Notification channels are an enum (`WHATSAPP`, `PUSH`, …); push arrives
  with the mobile app without API changes.
