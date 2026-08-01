# Architecture Lock

This document records the architectural decisions that are **locked** —
they must not be changed without a new Architecture Decision Record (ADR)
reviewed and merged into `docs/adr/`.

Changes to locked items without an ADR are grounds for PR rejection regardless
of how reasonable the change appears in isolation.

## Locked stack (quick reference)

| Concern            | Locked choice               |
| ------------------ | --------------------------- |
| Backend            | NestJS                      |
| Frontend           | Next.js                     |
| Database           | PostgreSQL                  |
| ORM                | Prisma                      |
| Authentication     | Auth0                       |
| Authorization      | Application-owned RBAC      |
| Cache              | Redis                       |
| Queue              | BullMQ                      |
| Storage            | StorageProvider abstraction |
| Notifications      | Provider abstraction        |
| Events             | Domain Events               |
| Audit              | AuditService abstraction    |
| Multi-tenancy      | Application-owned           |
| Repository Pattern | Mandatory                   |
| Clean Architecture | Mandatory                   |

Detailed rationale and “cannot change without ADR” rules for each item follow.

---

## 1. Modular monolith (ADR-0001)

The API is one NestJS application with strictly bounded feature modules.
No microservices. Each module owns its own tables, services and controllers
and never imports another module's repository directly.

**Cannot change without ADR:** splitting a module into a separate service,
adding cross-module repository imports, or introducing a message broker as a
first-class deployment unit.

---

## 2. Monorepo with Turborepo + pnpm workspaces (ADR-0002)

All apps and packages live in one repository under `apps/` and `packages/`.
Turborepo provides task pipelines (lint → typecheck → test → build); pnpm
workspaces manage dependencies with a single lockfile.

**Cannot change without ADR:** migrating to npm/yarn, splitting into
polyrepo, replacing Turborepo with another pipeline tool.

---

## 3. URI-versioned API with shared typed envelopes (ADR-0003)

All API endpoints are prefixed `/api/v1/…`. Every response uses the
`ApiResponse<T>` / `ApiErrorResponse` / `Paginated<T>` envelopes defined in
`@hwp/types`. Error codes are stable constants, not free-text messages.

**Cannot change without ADR:** changing the version prefix convention,
removing the shared envelope, switching to GraphQL as the primary transport,
introducing response shapes outside the envelope.

---

## 4. Authentication delegated to Auth0; authorization owned by the platform (ADR-0004, ADR-0005)

The platform stores **no** credential material (passwords, refresh tokens,
reset tokens, MFA state). Auth0 is the identity provider. The API wraps Auth0
behind the `IdentityProvider` port — business code never imports a vendor SDK.

Authorization (roles, permissions, tenant isolation) is **always** resolved from
the platform database on each request. Roles and permissions are **never** read
from JWT claims.

**Cannot change without ADR:** storing credentials in the platform database,
reading roles/permissions from tokens, calling Auth0 SDKs directly from
business code, removing the `IdentityProvider` port.

---

## 5. Permission-based authorization; roles are data (ADR-0004, ADR-0006)

Guards check `permission` codes (e.g. `workforce.create`), never role names
(e.g. `HOSPITAL_ADMIN`). Roles are seeded rows in the `roles` table with a
stable `key`; `scope` (`SYSTEM` | `ORGANIZATION`) replaces any hardcoded
platform-admin check. PLATFORM_ADMIN automatically receives the entire
permission catalog on each seed.

**Cannot change without ADR:** adding a guard that checks a role name string,
hardcoding role logic in services, bypassing the `PermissionsGuard` for
permission-gated routes.

---

## 6. Multi-tenancy via the Membership pivot (ADR-0006)

`Organization ↔ User` goes through the `Membership` → `MembershipRole` pivot.
Organization-scoped repository methods receive the organization id from the
**resolved server-side context** (`CurrentOrganization`), never from client
input. Inaccessible targets return a uniform `403` — existence is never
disclosed.

**Cannot change without ADR:** trusting the client-supplied organization id
without guard validation, querying across organizations in a single repository
call, returning a `404` where the specification says `403` for hidden resources.

---

## 7. Domain events via the `DomainEventBus` port (ADR-0007)

Every business mutation publishes exactly one domain event after committing.
Services depend on the `DomainEventBus` port; the transport (EventEmitter2
today, Kafka/RabbitMQ/EventBridge tomorrow) is interchangeable.

Event payloads are **PII-free**: identifiers, slugs, role keys and counts only.
No email addresses, names, tokens or profile data in event metadata.

**Cannot change without ADR:** calling `AuditService` inline from services
(use events instead), adding PII to event metadata, importing the event
transport adapter directly instead of the port.

---

## 8. Profession-driven data model; no per-profession code modules (ADR-0008)

Professions are rows in the `profession` table, not code modules. Business
rules per profession (`requiresRegistration`, `requiresVerification`,
`defaultShiftDuration`, default credentials and skills) live in
`profession_configuration` and two junction tables.

**Cannot change without ADR:** creating a `NurseModule` / `DoctorModule` or
any code that branches on a profession key string; adding per-profession
controllers or services.

---

## 9. Clean Architecture layer boundaries

```
Controller → Service → Repository → PrismaService
```

- Controllers handle HTTP only: routing, DTOs, guards, serialization.
- Services contain business logic only: no Prisma, no HTTP, no Express.
- Repositories contain database logic only: Prisma queries, no business rules.
- Infrastructure adapters (Redis, storage, logger) are injected via provider tokens.

**Cannot change without ADR:** calling Prisma from a controller, calling
HTTP primitives from a service, importing another module's repository.

---

## 10. Infrastructure behind provider tokens

Infrastructure adapters (Redis, storage provider, notification channel) are
registered under provider tokens (`REDIS_CLIENT`, `STORAGE_PROVIDER`, etc.)
and injected by interface. Swapping an adapter requires only a new class and
a one-line module binding change.

**Cannot change without ADR:** importing infrastructure SDKs (ioredis, AWS SDK,
etc.) directly into a feature module service or controller.

---

## 11. TypeScript strict mode everywhere

`tsconfig` across all packages and apps uses `strict: true`. No `any` except
where a legitimate adapter boundary requires it (must be documented inline).
No `ts-ignore` without a dated comment explaining why.

**Cannot change without ADR:** weakening `strict` mode, enabling `any`
wholesale, removing `noUncheckedIndexedAccess`.

---

## 12. Queue: BullMQ (locked choice; not yet in active use for features)

Redis is already connected and the BullMQ connection is initialized. When
any feature requires a background queue (email, push notifications, report
generation, payroll export), BullMQ is the only acceptable choice — not a
new queue library.

**Cannot change without ADR:** introducing a different queue library
(Bull classic, bee-queue, pg-boss, etc.).

---

## 13. Storage: provider-agnostic port (S3-compatible locked for cloud)

The `StorageProvider` port (`STORAGE_PROVIDER` token) backs document uploads.
`LocalStorageProvider` (local filesystem) is the Sprint 4 default.
When cloud storage is needed the binding changes to an S3-compatible adapter
(Cloudflare R2 preferred for cost/latency, AWS S3 acceptable).

**Cannot change without ADR:** storing file content in the database (BYTEA),
introducing a storage SDK directly in a service/controller, choosing a
non-S3-compatible storage protocol.

---

## 14. No browser-only behaviour in the API

The API must remain mobile-ready at all times: Bearer tokens only (no
cookies), JSON responses only (no HTML), no `Set-Cookie` on API routes.

**Cannot change without ADR:** adding cookie-based auth to an API route,
returning HTML from an API endpoint, embedding browser-specific redirect
logic in the API.

---

## 15. `packages/api-client` rename deferred (ADR-0009)

`packages/api-client` (`@hwp/api-client`) will be renamed to `packages/sdk`
(`@hwp/sdk`) when the mobile app (`apps/mobile`) is introduced. The rename
must not happen in an intermediate sprint.

**Cannot change without ADR:** renaming the package before the mobile sprint.
