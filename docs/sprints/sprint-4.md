# Sprint 4 — Workforce Management (Healthcare Professional Profiles & Credentialing)

**Type:** feature + data-model evolution (backward compatible at the API surface)
**Goal:** profession-driven healthcare workforce profiles — data-controlled, not
code-controlled. Hospitals can create and manage professional profiles, track
registrations and credentials, declare availability, and drive a formal
verification workflow entirely through configuration-as-data: adding a new
profession (e.g. Radiographer, Biomedical Scientist) requires no schema change
and no deployment. Authentication is unchanged; authorization is extended with
twelve new permissions covering every sub-domain of workforce management.

## Scope delivered

### Data model (`20260801_workforce`)

All tables carry `created_at`, `updated_at`, `deleted_at`, `created_by`,
`updated_by` audit columns and soft-delete semantics. Every write goes through
the typed repositories; controllers and services never touch Prisma directly.

| Table                           | Purpose                                                                                                                                                                                      |
| ------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `profession`                    | Profession catalog (`key`, `name`, `is_active`). Data-driven; no code per profession.                                                                                                        |
| `profession_configuration`      | 1:1 config per profession: `requires_registration`, `requires_verification`, `default_shift_duration` (minutes). Upserted atomically with the profession row.                                |
| `profession_default_credential` | Many-to-many: profession → default credentials auto-assigned on hire.                                                                                                                        |
| `profession_default_skill`      | Many-to-many: profession → default skills.                                                                                                                                                   |
| `specialty`                     | Specialty catalog (`key`, `name`). Filtered by profession in the UI; no FK today (future scope).                                                                                             |
| `registration_authority`        | Issuing bodies for professional registrations (NMC, GMC, HPC, …).                                                                                                                            |
| `credential`                    | Credential catalog: CPR, ACLS, PALS, BLS, etc.                                                                                                                                               |
| `skill`                         | Skill catalog: phlebotomy, IV cannulation, etc.                                                                                                                                              |
| `healthcare_professional`       | Org-scoped profile linking a `User` to a `Profession`. `verification_status` drives the verification state machine; `status` drives active/inactive. Unique on `(user_id, organization_id)`. |
| `professional_registration`     | Registration with an authority (`registration_number`, `issue_date`, `expiry_date`, `verification_status`). Unique on `(authority_id, registration_number)`.                                 |
| `professional_credential`       | Professional ↔ Credential attach: `issued_at`, `expires_at`, `verification_status`.                                                                                                          |
| `professional_skill`            | Professional ↔ Skill attach.                                                                                                                                                                 |
| `document`                      | Document metadata (storage-provider key + mime type + size).                                                                                                                                 |
| `availability`                  | 1:1 per professional: `status`, `preferred_shift`, `preferred_days` (JSON int array), weekly hours, notice hours.                                                                            |

### Profession-driven design

Professions are **data**, not code. The `profession_configuration` table captures
the rules that used to require separate Doctor/Nurse modules:

- `requiresRegistration` — whether to enforce a valid registration before a shift
- `requiresVerification` — whether the verification workflow must reach VERIFIED
- `defaultShiftDuration` — minutes; feeds Sprint 5 shift templates

Default credentials and skills are seeded per profession and applied at hire time
so no business logic is hardcoded per profession key. Adding Occupational
Therapist requires one seed record, not a new module.

### Verification state machine

```
DRAFT ──────────────────► SUBMITTED
 ▲              (workforce.self or workforce.verify or workforce.update)
 │
 └─── re-submit ── REJECTED ◄── SUBMITTED / UNDER_REVIEW
                                          │
                             workforce.verify
                                          │
                                ┌─────────┴────────┐
                              VERIFIED           REJECTED
```

- `VerificationService` enforces all transitions; invalid transitions return 422.
- Self-only rule: `workforce.self` allows a professional to submit only their
  own profile. `workforce.verify` or `workforce.update` bypasses this check.

### StorageProvider abstraction

Documents are stored via a `STORAGE_PROVIDER` injection token backed by
`LocalStorageProvider` (filesystem) in the MVP. Swapping to S3/R2/GCS requires
only a new provider class and a one-line module binding change — no service or
controller code changes. See `ADR-0008` and `docs/architecture/workforce.md`.

### Workforce module structure

```
modules/workforce/
  professionals/        profile CRUD + search
  registrations/        registration lifecycle + verify/reject
  verification/         state-machine submit/approve/reject
  professions/          profession catalog + configuration
  specialties/          specialty catalog
  credentials/          credential catalog
  skills/               skill catalog
  professional-credentials/  attach credentials to professionals
  professional-skills/       attach skills to professionals
  documents/            document metadata + upload (via StorageProvider)
  availability/         availability upsert + read
  storage/              StorageProvider port + LocalStorageProvider
```

`WorkforceModule` is `@Global()` — `ProfessionalsRepository` and
`ProfessionalsService` are re-usable by upcoming shift/attendance modules
without re-importing the module.

### APIs (all under `/api/v1`)

#### Profession catalog

- `GET /professions` — list all active professions with config and defaults
- `POST /professions` (profession.manage) — create profession + config atomically
- `GET /professions/:id` — profession detail
- `PATCH /professions/:id` (profession.manage) — update profession + config
- `DELETE /professions/:id` (profession.manage) — soft delete

#### Registration authorities

- `GET /registration-authorities`
- `POST /registration-authorities` (profession.manage)
- `PATCH /registration-authorities/:id` (profession.manage)
- `DELETE /registration-authorities/:id` (profession.manage)

#### Specialty / Credential / Skill catalogs

Same pattern: `GET`, `POST` (_.manage), `PATCH` (_.manage), `DELETE` (*.manage).

#### Healthcare professionals

- `POST /organizations/:orgId/professionals` (workforce.create) — create profile
- `GET /organizations/:orgId/professionals` (workforce.read) — paginated search with 11 filters
- `GET /organizations/:orgId/professionals/:id` (workforce.read) — full detail
- `PATCH /organizations/:orgId/professionals/:id` (workforce.self) — update; `canUpdateAny` flag gate
- `DELETE /organizations/:orgId/professionals/:id` (workforce.delete)

#### Registrations

- `POST /organizations/:orgId/professionals/:profId/registrations` (workforce.self)
- `GET /organizations/:orgId/professionals/:profId/registrations`
- `PATCH /organizations/:orgId/professionals/:profId/registrations/:id` (workforce.self)
- `POST /organizations/:orgId/professionals/:profId/registrations/:id/approve` (workforce.verify)
- `POST /organizations/:orgId/professionals/:profId/registrations/:id/reject` (workforce.verify)
- `DELETE /organizations/:orgId/professionals/:profId/registrations/:id` (workforce.self)

#### Verification

- `POST /organizations/:orgId/professionals/:profId/verification/submit` (workforce.self)
- `POST /organizations/:orgId/professionals/:profId/verification/approve` (workforce.verify)
- `POST /organizations/:orgId/professionals/:profId/verification/reject` (workforce.verify)

#### Availability

- `GET /organizations/:orgId/professionals/:profId/availability` (workforce.read)
- `PUT /organizations/:orgId/professionals/:profId/availability` (workforce.self)

### Domain events (Sprint 4 additions)

| Event                             | Trigger                           |
| --------------------------------- | --------------------------------- |
| `healthcare_professional.created` | Profile created                   |
| `healthcare_professional.updated` | Profile updated                   |
| `healthcare_professional.deleted` | Profile soft-deleted              |
| `registration.added`              | Registration created              |
| `registration.updated`            | Registration updated              |
| `registration.verified`           | Registration approved or rejected |
| `credential.added`                | Credential attached               |
| `credential.removed`              | Credential detached               |
| `skill.added`                     | Skill attached                    |
| `skill.removed`                   | Skill detached                    |
| `document.added`                  | Document uploaded                 |
| `document.removed`                | Document deleted                  |
| `availability.updated`            | Availability upserted             |
| `verification.submitted`          | Verification submitted            |
| `verification.approved`           | Verification approved             |
| `verification.rejected`           | Verification rejected             |
| `profession.created`              | Profession created                |
| `profession.updated`              | Profession updated                |
| `specialty.created`               | Specialty created                 |
| `specialty.updated`               | Specialty updated                 |

All events flow through the `DomainEventBus` port to the audit trail (ADR-0007).

## Verification

- **Unit:** professionals.service, registrations.service, verification.service,
  professions.service — create, conflict, permission gates, state machine
  transitions, event publishing; also covers `ProfessionsService.update`
  configuration defaults.
- **e2e:** `apps/api/test/workforce.e2e-spec.ts` — real guard chain, in-memory
  infrastructure; covers tenant isolation, permission denial (READ_ONLY,
  HEALTHCARE_PROFESSIONAL without create), registration uniqueness, expired-
  registration approval guard (422), availability self-service, and the full
  verification flow (submit → approve, re-submit guard, cross-user submit
  denial, admin bypass).
- In-memory Prisma extended with 15 new workforce models; `seed-state.ts`
  extended with `addProfession`, `addSpecialty`, `addRegistrationAuthority`,
  `addCredential`, `addSkill`, `addHealthcareProfessional`,
  `addProfessionalRegistration`, `addAvailability` helpers.
- `pnpm lint`, `pnpm typecheck`, `pnpm test`, `pnpm build` green repo-wide.

## Breaking changes

None. New routes only; existing routes and contracts are unchanged. PLATFORM_ADMIN
receives all 12 new permissions automatically on next seed (full-catalog grant).
The 24 Sprint 3 permissions are a strict subset of the 44 Sprint 4 permissions.

## Notes and Sprint 5 readiness

- `ProfessionConfiguration.defaultShiftDuration` is seeded but not yet enforced
  in shift creation — Sprint 5 will consume it for shift templates.
- `workforce.read` on professions/specialties/credentials/skills is unauthenticated
  for catalog browsing; future: require membership when profession catalog is
  org-specific.
- `StorageProvider` is ready for an S3/R2 swap at any time — the `STORAGE_PROVIDER`
  token is the only binding to change.
- `WorkforceModule` is `@Global()`: `ProfessionalsRepository` and
  `ProfessionalsService` are already exported for the Shifts module.
