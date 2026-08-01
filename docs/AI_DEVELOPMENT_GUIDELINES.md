# AI Development Guidelines

These guidelines apply to **all contributors** — human engineers and AI coding
agents alike. They are derived from the patterns already established in the
codebase (`apps/api/`). Following them keeps the codebase consistent,
testable, and safe for a healthcare context.

When in doubt, read an existing module (e.g. `modules/memberships/`) before
writing new code. The codebase is the ground truth; this document is the
narrative explanation.

---

## Table of Contents

1. [Architecture Rules (non-negotiable)](#1-architecture-rules-non-negotiable)
2. [SOLID Principles](#2-solid-principles)
3. [Domain-Driven Design](#3-domain-driven-design)
4. [Repository Pattern](#4-repository-pattern)
5. [DTO Conventions](#5-dto-conventions)
6. [Testing Requirements](#6-testing-requirements)
7. [Documentation Requirements](#7-documentation-requirements)
8. [Naming Conventions](#8-naming-conventions)
9. [Folder Conventions](#9-folder-conventions)
10. [Definition of Done](#10-definition-of-done)
11. [Forbidden Practices](#11-forbidden-practices)

---

## 1. Architecture Rules (non-negotiable)

See [ARCHITECTURE_LOCK.md](ARCHITECTURE_LOCK.md) for the locked list with
ADR back-references. Summary:

### Layer boundaries

```
Controller  →  Service  →  Repository  →  PrismaService
                ↓
        DomainEventBus (port)
```

| Layer            | Responsibility                               | Must NOT                                                        |
| ---------------- | -------------------------------------------- | --------------------------------------------------------------- |
| `Controller`     | HTTP routing, DTOs, guards, serialization    | Call Prisma, import repositories, contain business logic        |
| `Service`        | Business logic, validation, event publishing | Import HTTP primitives (Request/Response), call Prisma directly |
| `Repository`     | Prisma queries, tenant filtering             | Contain business logic, call other modules' repositories        |
| `Infrastructure` | Adapters (Redis, storage, logger)            | Be imported directly — always via provider token                |

### Request pipeline (read this before writing a guard)

```
ThrottlerGuard
  → JwtAuthGuard (bearer → IdentityProvider → IdentitySyncService → currentUser)
  → OrganizationContextGuard (memberships → currentOrganization)
  → PermissionsGuard (@RequirePermissions)
  → RolesGuard (@Roles — exceptional routes only)
  → ValidationPipe
  → Controller → Service → Repository
  → ResponseInterceptor (ApiResponse envelope)
```

Every permission-gated route uses `@RequirePermissions('domain.action')`, not
`@Roles(...)`. The only legitimate use of `@Roles` is for SYSTEM-scope
cross-organization routes where no organization context exists.

### Multi-tenancy rule (critical for security)

Organization-scoped repository methods **always** receive the `organizationId`
from the resolved server-side `@CurrentOrganization()` context, never from
client request bodies or query parameters.

```typescript
// CORRECT
@Get(':orgId/professionals')
async list(
  @CurrentOrganization() org: ResolvedOrganization,
  @Query() query: ListProfessionalsQueryDto,
) {
  return this.service.list(org.id, query);
}

// WRONG — never trust the client's orgId
@Get(':orgId/professionals')
async list(@Param('orgId') orgId: string) {
  return this.service.list(orgId, ...); // security hole
}
```

---

## 2. SOLID Principles

### Single Responsibility

Each class does one thing. A `ProfessionalsService` manages professional
profiles. It does not send emails, write audit records directly (publish events
instead), or validate HTTP inputs.

### Open/Closed

New professions, new permissions, new notification channels: add data or a new
adapter class. Do not add `if (profession === 'NURSE')` branches to existing
services.

### Liskov Substitution

Adapters implement ports (interfaces). `LocalStorageProvider` and a future
`R2StorageProvider` both satisfy the `StorageProvider` interface.
`Auth0IdentityProvider` satisfies `IdentityProvider`. Swapping one for another
must not require changes outside the module binding.

### Interface Segregation

Keep ports narrow. `DomainEventBus` has one method (`publish`). Do not bloat
ports with convenience methods that only one consumer needs.

### Dependency Inversion

Depend on abstractions (ports/interfaces), not concretions (SDKs). Services
inject `@Inject(STORAGE_PROVIDER) private readonly storage: StorageProvider`,
not `new LocalStorageProvider()`.

---

## 3. Domain-Driven Design

### Bounded contexts

Each feature module (`modules/<feature>/`) is a bounded context. The
`WorkforceModule` owns all workforce entities. The `OrganizationsModule` owns
organizations and settings. They communicate only through:

- Published domain events (one-way, async, PII-free)
- Explicit shared packages (`@hwp/types` for enums and contracts)
- Exported providers from `@Global()` modules (`ProfessionalsService` from
  `WorkforceModule`)

Never import `MembershipsRepository` into `WorkforceModule`. If you need
membership data in workforce logic, the `OrganizationContextGuard` has already
resolved it and it is available via `@CurrentOrganization()`.

### Ubiquitous language

Use the domain terms from [docs/product/DOMAIN_GLOSSARY.md](product/DOMAIN_GLOSSARY.md).

- A `Healthcare Professional` is a person with a professional profile in an
  organization. Not a "worker", not a "staff member" in code.
- A `Membership` is the authorization pivot between a `User` and an `Organization`.
- `Verification` is the formal state machine workflow (`DRAFT → SUBMITTED →
UNDER_REVIEW → VERIFIED | REJECTED`).
- A `Registration` is a professional's registration with a regulatory authority
  (NMC, GMC, HCPC).
- Do not use `tenant` in new code — the entity is `Organization`.

### Aggregates and value objects

- `Organization` + `OrganizationSettings` are an aggregate; they are always
  created and deleted together.
- `Membership` + `MembershipRole[]` are an aggregate; role assignment replaces
  the complete set atomically.
- `HealthcareProfessional` + `Availability` (1:1) are an aggregate.

### Domain events (mandatory for every mutation)

Every business mutation must publish exactly one domain event **after** the
database commit. Use `DomainEventBus.publish(domainEvent({...}))`.

```typescript
// In a service, after the repository call:
await this.eventBus.publish(
  domainEvent({
    name: DOMAIN_EVENTS.HEALTHCARE_PROFESSIONAL_CREATED,
    actorId: actorId,
    organizationId: organizationId,
    targetType: "healthcare_professional",
    targetId: professional.id,
    metadata: { professionKey: profession.key },
  }),
);
```

Event payload rules:

- `metadata` must be **PII-free**: IDs, slugs, role keys, counts, enum values.
- Never include: email addresses, names, phone numbers, tokens, profile data.
- The same payload feeds the audit trail — what is safe to audit is safe to publish.

---

## 4. Repository Pattern

### What belongs in a repository

- Prisma queries (`findFirst`, `findMany`, `create`, `update`, `delete`,
  `upsert`, `count`).
- Soft-delete filtering (`where: { deletedAt: null }`).
- Tenant scoping (`where: { organizationId }`).
- Pagination (`skip`, `take`).
- Select/include projections.

### What does NOT belong in a repository

- Business rules ("throw if already exists" — that is a service concern).
- Permission checks.
- Event publishing.
- Calls to other module's repositories.

### Naming

```
<Feature>Repository   → professionals.repository.ts
<Feature>Service      → professionals.service.ts
<Feature>Controller   → professionals.controller.ts
```

### Soft deletes

Every repository `findMany` and `findFirst` call must include `deletedAt: null`
in the where clause unless the caller explicitly needs deleted records. Never
return soft-deleted records by accident.

```typescript
async findById(id: string, organizationId: string) {
  return this.prisma.healthcareProfessional.findFirst({
    where: { id, organizationId, deletedAt: null },
  });
}
```

### Audit columns

Set `createdBy` and `updatedBy` from the actor id passed in from the service.
Never set them in the controller.

```typescript
async create(data: CreateProfessionalData, actorId: string) {
  return this.prisma.healthcareProfessional.create({
    data: { ...data, createdBy: actorId, updatedBy: actorId },
  });
}
```

---

## 5. DTO Conventions

### Request DTOs

- Use `class-validator` decorators (`@IsString()`, `@IsEnum()`, `@IsOptional()`,
  `@IsUUID()`, etc.).
- Use `@Type(() => Number)` for numeric query params (they arrive as strings).
- Every property must be explicitly typed — no implicit `any`.
- `@ApiProperty()` (Swagger) is optional until Sprint 9 hardening, but is
  encouraged for new endpoints.

```typescript
export class CreateProfessionalDto {
  @IsUUID()
  userId: string;

  @IsUUID()
  professionId: string;

  @IsEnum(EmploymentType)
  employmentType: EmploymentType;

  @IsOptional()
  @IsInt()
  @Min(0)
  @Type(() => Number)
  experienceYears?: number;
}
```

### Response DTOs / serialization

- Define explicit response DTOs or use Prisma model types with selected fields.
- Never return a Prisma model directly from a controller — always project to a
  DTO or a typed subset.
- The `passwordHash` pattern is gone (Auth0 owns credentials), but the
  principle holds: never expose internal fields.

### Shared types

Enums and shared API contract types live in `packages/types`. If the web app
or mobile app needs it, it goes in `@hwp/types`. If it is purely internal API
logic, it stays in the feature module.

---

## 6. Testing Requirements

### Unit tests (required for every service)

Location: `<module>/<feature>/<feature>.service.spec.ts`

- Mock repositories with in-memory implementations or `jest.fn()`.
- Mock `DomainEventBus` and assert that the correct events are published.
- Cover: happy path, conflict detection (duplicate, not-found), permission
  gate logic, state machine transitions, boundary conditions.
- Do not test Prisma queries in unit tests — that is the repository's job.

```typescript
describe("ProfessionalsService", () => {
  it("throws ConflictException when a profile already exists for the user in the org", async () => {
    repo.findByUserAndOrg.mockResolvedValue(existingProfessional);
    await expect(service.create(dto, actor)).rejects.toThrow(ConflictException);
  });

  it("publishes HEALTHCARE_PROFESSIONAL_CREATED after creating a profile", async () => {
    await service.create(dto, actor);
    expect(eventBus.publish).toHaveBeenCalledWith(
      expect.objectContaining({
        name: DOMAIN_EVENTS.HEALTHCARE_PROFESSIONAL_CREATED,
      }),
    );
  });
});
```

### e2e tests (required for every new route group)

Location: `apps/api/test/<feature>.e2e-spec.ts`

- Use real RS256 JWT signatures against the in-memory JWKS test helper.
- Use the in-memory Prisma test helpers (see `test/helpers/`).
- Cover: tenant isolation (org A cannot access org B's data), permission
  denial (correct role without the permission returns 403), happy path,
  validation errors (400).
- Assert on response envelope shape, not just HTTP status.

### Infrastructure fakes

`apps/api/test/` has in-memory implementations of Prisma models, JWKS, and
identity claims. Extend them when adding new models — do not call a real
database in unit tests.

### Coverage targets

- Unit: every service method must have at least one test.
- e2e: every new endpoint group (at minimum): auth denied, permission denied,
  happy path, tenant isolation.

---

## 7. Documentation Requirements

### When to write docs

Every sprint that delivers:

- A new module → update `docs/architecture/overview.md` and
  `docs/architecture/folder-structure.md`.
- A new database table → update `docs/database/schema.md` and the relevant
  schema detail file.
- A new endpoint group → update the relevant `docs/api/*.md`.
- An architectural change → write a new ADR in `docs/adr/`.
- A sprint milestone → write `docs/sprints/SprintN.md`.

### When NOT to write docs

Do not write doc comments that restate what the code obviously says:

```typescript
// BAD: Fetches a professional by ID  ← states the obvious
async findById(id: string): Promise<HealthcareProfessional | null> {

// GOOD: Only returns records not yet submitted for verification
async findDraftProfessionals(orgId: string): Promise<HealthcareProfessional[]> {
```

### ADR threshold

Write an ADR when:

- A locked architectural decision (see `ARCHITECTURE_LOCK.md`) is being
  changed or extended.
- A new infrastructure dependency is introduced (new database, new queue,
  new storage provider, new IdP).
- A significant design choice was made between two or more reasonable alternatives.

---

## 8. Naming Conventions

### TypeScript

| Thing             | Convention           | Example                               |
| ----------------- | -------------------- | ------------------------------------- |
| Classes           | PascalCase           | `ProfessionalsService`                |
| Interfaces/types  | PascalCase           | `StorageProvider`, `DomainEvent`      |
| Enums             | PascalCase           | `VerificationStatus`                  |
| Enum values       | SCREAMING_SNAKE_CASE | `UNDER_REVIEW`                        |
| Constants         | SCREAMING_SNAKE_CASE | `DOMAIN_EVENTS`, `STORAGE_PROVIDER`   |
| Functions/methods | camelCase            | `findById`, `publishEvent`            |
| Variables         | camelCase            | `organizationId`, `actorId`           |
| Files             | kebab-case           | `professionals.service.ts`            |
| Decorators        | PascalCase           | `@RequirePermissions`, `@CurrentUser` |

### Domain terminology in identifiers

- `organizationId` not `tenantId` (tenant was renamed in Sprint 3)
- `actorId` for the authenticated user performing an action
- `membershipId` for the pivot record
- `professionKey` for string keys (e.g. `'NURSE'`), `professionId` for UUIDs

### Permission codes

Follow the `domain.action` pattern: `workforce.create`, `organization.settings.update`.
Never use underscores or hyphens in permission codes.

### Event names

Follow the `aggregate.verb` pattern: `healthcare_professional.created`,
`verification.approved`. Use past tense (the event already happened).

### Database columns

`snake_case`. Map to `camelCase` in Prisma model fields via `@map("snake_case")`.

---

## 9. Folder Conventions

### Feature module structure (mandatory)

```
modules/<feature>/
├── <feature>.module.ts          NestJS DI wiring
├── <feature>.controller.ts      HTTP only
├── <feature>.service.ts         Business logic
├── <feature>.repository.ts      Prisma queries
├── <feature>.service.spec.ts    Unit tests
├── dto/
│   ├── create-<entity>.dto.ts
│   ├── update-<entity>.dto.ts
│   └── list-<entity>-query.dto.ts
└── (sub-feature)/               Complex modules may have sub-directories
    ├── <sub>.controller.ts
    ├── <sub>.service.ts
    └── …
```

### Where things live

| Concern                                            | Location                             |
| -------------------------------------------------- | ------------------------------------ |
| Global filters, interceptors, pipes                | `src/common/`                        |
| Guards (`JwtAuthGuard`, `PermissionsGuard`)        | `src/common/guards/`                 |
| Decorators (`@CurrentUser`, `@RequirePermissions`) | `src/common/decorators/`             |
| Domain event catalog                               | `src/common/events/domain-events.ts` |
| Env validation                                     | `src/config/env.validation.ts`       |
| Redis, Prisma, Logger adapters                     | `src/infrastructure/`                |
| Feature modules                                    | `src/modules/<feature>/`             |
| e2e tests                                          | `apps/api/test/`                     |
| Shared enums/types                                 | `packages/types/src/`                |
| Shared utilities                                   | `packages/utils/src/`                |
| HTTP client                                        | `packages/api-client/src/`           |

### `packages/` rules

`packages/` holds only:

- `types` — API contracts and enums (`@hwp/types`)
- `utils` — pure, dependency-free utilities (`@hwp/utils`)
- `api-client` — typed Axios client, future SDK (`@hwp/api-client`)
- `eslint-config` — shared ESLint config
- `tsconfig` — shared TypeScript configs

Business modules, controllers, services and repositories live in `apps/api/`.
Do **not** create a `packages/workforce/` or any business-logic package.

---

## 10. Definition of Done

A feature or fix is **done** when all of the following are true:

- [ ] Business logic is in the service layer, not the controller or repository.
- [ ] Repository methods filter `deletedAt: null` by default.
- [ ] Repository methods receive `organizationId` from the guard context, not
      client input.
- [ ] Every mutation publishes a domain event through `DomainEventBus`.
- [ ] Domain event payloads contain no PII.
- [ ] Unit tests cover: happy path, conflict/not-found, permission gates, state
      machine transitions (if applicable), event publishing.
- [ ] e2e tests cover: tenant isolation, permission denial, happy path.
- [ ] New DTOs use `class-validator` decorators; no unvalidated inputs.
- [ ] New routes use `@RequirePermissions(...)` — not `@Roles(...)` unless SYSTEM-scope.
- [ ] New permissions are added to `packages/types/src/permissions.ts` and the
      permission matrix in `docs/api/authorization.md`.
- [ ] New domain events are added to `domain-events.ts` and `docs/architecture/events.md`.
- [ ] New tables are documented in `docs/database/schema.md` (index) and the
      relevant detail file.
- [ ] `pnpm lint` passes with no warnings.
- [ ] `pnpm typecheck` passes with no errors (`strict: true`).
- [ ] `pnpm test` passes (all unit tests green).
- [ ] `pnpm test:e2e` passes (all e2e tests green).
- [ ] `pnpm build` succeeds for all workspaces.
- [ ] No `TODO`, `FIXME`, `HACK` or placeholder comments left in submitted code.
- [ ] Commit message follows conventional commits (`feat(api): …`, `fix(web): …`).

---

## 11. Forbidden Practices

The following patterns are **never** acceptable and will be rejected at review:

### Any type usage without justification

```typescript
// FORBIDDEN
const data: any = response.data;
function process(input: any) { … }

// ACCEPTABLE (with inline comment explaining why)
const raw = event.metadata as Record<string, unknown>; // EventEmitter2 types payload as unknown
```

### Business logic in controllers

```typescript
// FORBIDDEN
@Post()
async create(@Body() dto: CreateDto) {
  const existing = await this.repo.findOne(dto.userId);
  if (existing) throw new ConflictException('…'); // business rule belongs in service
  return this.repo.create(dto);
}

// CORRECT
@Post()
async create(@Body() dto: CreateDto) {
  return this.service.create(dto); // service owns the rule
}
```

### Prisma in controllers

```typescript
// FORBIDDEN
@Get()
async list() {
  return this.prisma.healthcareProfessional.findMany(); // controller cannot touch Prisma
}
```

### Hardcoding profession/role/permission strings in business logic

```typescript
// FORBIDDEN
if (professional.professionKey === "NURSE") {
  // nurse-specific logic
}

// CORRECT: read from profession_configuration
if (profession.configuration.requiresRegistration) {
  // generic logic driven by data
}
```

### Trusting the client-supplied organization id

```typescript
// FORBIDDEN
@Get(':orgId/data')
async getData(@Param('orgId') orgId: string) {
  return this.service.getData(orgId); // orgId from client, not validated against memberships
}

// CORRECT
@Get(':orgId/data')
async getData(@CurrentOrganization() org: ResolvedOrganization) {
  return this.service.getData(org.id); // id from guard-validated context
}
```

### Checking role names instead of permissions

```typescript
// FORBIDDEN
if (user.roles.includes("HOSPITAL_ADMIN")) {
  allowAction();
}

// CORRECT
// Use @RequirePermissions('organization.update') on the route.
// If you need a runtime check in a service, use the resolved permissions array.
if (context.permissions.includes("organization.update")) {
  allowAction();
}
```

### TODOs, FIXMEs and placeholders in committed code

```typescript
// FORBIDDEN (in committed code)
// TODO: add validation
// FIXME: this breaks for edge case X
// placeholder — implement later
return null; // not yet implemented
```

All TODOs must be turned into GitHub issues before merging. Committed code must
be complete and working.

### Cross-module repository imports

```typescript
// FORBIDDEN in WorkforceModule
import { MembershipsRepository } from "../memberships/memberships.repository";

// CORRECT: use the resolved context from the guard (no import needed) or
// use an event to communicate across module boundaries
```

### Inline audit service calls (use domain events instead)

```typescript
// FORBIDDEN
await this.auditService.record('professional.created', ...);

// CORRECT
await this.eventBus.publish(domainEvent({ name: DOMAIN_EVENTS.HEALTHCARE_PROFESSIONAL_CREATED, ... }));
// AuditEventsListener subscribes and writes the audit row automatically
```
