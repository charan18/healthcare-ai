# Architecture — Workforce Module (Sprint 4)

## Overview

The workforce module is a `@Global()` NestJS module that manages healthcare
professional profiles, credentialing, availability and the verification workflow
within a multi-tenant context. It follows the same Clean Architecture layering
as every other module: HTTP in controllers, business logic in services, database
in repositories, adapters in infrastructure.

```
modules/workforce/
├── professionals/       profile CRUD, search (11 filters + full-text)
├── registrations/       registration lifecycle + approve/reject
├── verification/        state-machine: submit / approve / reject
├── professions/         profession catalog + configuration
├── specialties/         specialty catalog
├── credentials/         credential catalog
├── skills/              skill catalog
├── professional-credentials/  attach credentials to a professional
├── professional-skills/       attach skills to a professional
├── documents/           document metadata + file upload
├── availability/        upsert + read
└── storage/             StorageProvider port (LocalStorageProvider)
```

## Profession-Driven Design (ADR-0008)

The central architectural decision is that **profession-specific rules are data,
not code**. Every profession (Nurse, Doctor, Physiotherapist, Radiographer, …)
is one row in the `profession` table, accompanied by a `profession_configuration`
record that declares:

| Field                  | Meaning                                                                           |
| ---------------------- | --------------------------------------------------------------------------------- |
| `requiresRegistration` | Whether a valid, verified registration is mandatory before shift assignment       |
| `requiresVerification` | Whether the full verification workflow must complete before the profile is usable |
| `defaultShiftDuration` | Default shift length in minutes (Sprint 5 shift templates)                        |

Default credentials and skills are stored in two junction tables
(`profession_default_credential`, `profession_default_skill`) and applied at
profile creation time. Adding a new profession requires only:

1. One `profession` row
2. One `profession_configuration` row
3. Optionally, junction rows for default credentials/skills

No schema change, no code change, no deployment.

This is in contrast to an alternative design of having separate `DoctorModule`,
`NurseModule`, etc., which would require code changes for each new profession
and inevitably cause divergence in business logic. See ADR-0008 for the full
decision record.

## Verification State Machine

```
DRAFT ──────────────────────► SUBMITTED
  │          (submit)               │
  │                                 │    (approve)
  └── re-submit ─── REJECTED ◄──────┤───────────────► VERIFIED
                    (reject)        │
                                    │    (reject)
                                    └───────────────► REJECTED
```

**Valid transitions:**

- `DRAFT | REJECTED` → `SUBMITTED` via `submit`
- `SUBMITTED | UNDER_REVIEW` → `VERIFIED` via `approve`
- `SUBMITTED | UNDER_REVIEW` → `REJECTED` via `reject`

All invalid transitions return `422 UnprocessableEntityException` with the
current status in the message. The state machine is fully covered by unit tests
in `verification.service.spec.ts`.

## Tenant Isolation

Organization isolation is enforced at two levels:

1. **Guard level:** The `OrganizationContextGuard` validates that the
   authenticated user is an active member of the requested organization. No
   workforce endpoint is reachable by a non-member.
2. **Repository level:** Every organization-scoped repository method receives the
   `organizationId` from the **resolved context** (never from client input).
   `ProfessionalsRepository.findById` always filters by `(id, organizationId)`;
   cross-organization access is structurally impossible.

## StorageProvider Port

Document uploads use a `STORAGE_PROVIDER` injection token (defined in
`storage/storage.constants.ts`) backed by `LocalStorageProvider` in the MVP.
The interface:

```typescript
interface StorageProvider {
  upload(key: string, buffer: Buffer, mimeType: string): Promise<void>;
  download(key: string): Promise<Buffer>;
  delete(key: string): Promise<void>;
  getUrl(key: string): string;
}
```

Swapping to AWS S3, Cloudflare R2, or Google Cloud Storage requires:

1. A new class implementing `StorageProvider`
2. Changing `useClass: LocalStorageProvider` to `useClass: S3StorageProvider`
   in `StorageModule`

No service, controller, or feature-module code changes are needed.

## Module Global Export

`WorkforceModule` is decorated `@Global()` and exports:

- `ProfessionalsRepository` — used by the upcoming Shifts module to validate
  professional existence during shift assignment
- `ProfessionalsService` — used by future attendance and payroll modules

Without `@Global()`, each consuming module would need to explicitly import
`WorkforceModule`, causing circular-import risks as the number of consuming
modules grows.

## Domain Events

Every workforce write publishes exactly one domain event via the `DomainEventBus`
port (ADR-0007). The audit trail consumes all events via `AuditEventsListener`.
Events are PII-free: they carry only IDs, keys, and status values.

Sprint 4 adds 20 new events to the catalog (see
[domain-events.ts](../../apps/api/src/common/events/domain-events.ts)).

## Sprint 5 Readiness

| Capability                                      | Status | Notes                                                               |
| ----------------------------------------------- | ------ | ------------------------------------------------------------------- |
| `ProfessionalWithRelations` exported            | ✓      | Shift assignment can call `ProfessionalsService.assertExists`       |
| `profession_configuration.defaultShiftDuration` | ✓      | Seeded; Sprint 5 shift templates will read it                       |
| `workforce.verify` permission                   | ✓      | Future compliance module can trigger re-verification                |
| `StorageProvider` port                          | ✓      | S3/R2 swap requires one class + one binding                         |
| Availability status                             | ✓      | Sprint 5 shift matching can filter `AVAILABLE` professionals        |
| `WorkforceModule @Global` exports               | ✓      | Shifts, Attendance, Payroll modules can inject without re-importing |

## Testing Strategy

- **Unit tests** (`*.service.spec.ts`): all four primary services are covered
  with constructor injection (no NestJS DI), mocked repositories, and a mocked
  `DomainEventBus`. Tests cover happy paths, conflict detection, permission
  gates, state machine transitions and edge cases (expired registration,
  Prisma P2002 re-wrap, no expiry date).
- **e2e tests** (`test/workforce.e2e-spec.ts`): real HTTP pipeline, real RS256
  token verification, in-memory Prisma fake extended with 15 workforce models.
  Scenarios: tenant isolation, permission denial, registration uniqueness,
  expired-registration guard, availability self-service, verification flow.
