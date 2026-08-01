# ADR-0008 — Workforce: Profession-Driven Model (Data, Not Code)

**Status:** Accepted
**Date:** 2026-08-01
**Sprint:** 4

---

## Context

The healthcare workforce platform must model professionals of many types:
Registered Nurses, Doctors, Physiotherapists, Radiographers, Biomedical
Scientists, Midwives, Paramedics, and more. Each profession has slightly
different business rules:

- Does this profession require a registration with a regulatory body before
  working a shift (NMC for nurses, GMC for doctors, HCPC for allied health)?
- Does this profession require a formal internal verification workflow?
- What is the typical shift duration?
- What credentials and skills should be suggested (and optionally auto-assigned)
  when a professional of this type is hired?

Two approaches were considered for encoding these rules.

---

## Option A — Separate Modules per Profession

Create a `NurseModule`, `DoctorModule`, `PhysiotherapistModule`, etc., each
with its own models, services, and controllers. Rules are hardcoded per module.

**Pros:**

- Straightforward mapping of domain language to code structure.
- Maximum type safety; the compiler catches profession-specific errors.

**Cons:**

- Every new profession requires a schema migration + code + deployment.
- Business rules drift over time: different teams implement the same workflow
  differently in different modules.
- The number of professions in the UK NHS alone is ~350 (Staff Council Job
  Families). Supporting even 20 common ones produces 20 modules.
- No clear answer for "multi-profession professionals" (e.g. a nurse who is
  also a paramedic).

---

## Option B — Profession-Driven Data Model (chosen)

Professions are **rows in a database table**, not code modules. Business rules
for each profession are encoded in a `profession_configuration` record and two
junction tables for default credentials and skills.

```
profession ──1:1── profession_configuration
    │
    ├── M:M ── profession_default_credential
    └── M:M ── profession_default_skill
```

All healthcare professionals share a single `healthcare_professional` table with
a `profession_id` foreign key. Services and controllers are profession-agnostic.

**Pros:**

- Adding a new profession is a seed/migration — no code change, no deployment.
- Business rules are versioned with the database, not scattered across modules.
- A single `ProfessionsService`, `ProfessionalsService`, `RegistrationsService`
  and `VerificationService` handle every profession uniformly.
- Multi-profession professionals are natively supported: one `healthcare_professional`
  row per (user, organization, profession) — the unique constraint is on
  `(user_id, organization_id)` allowing one active profile per org.

**Cons:**

- Type system cannot catch profession-specific data errors at compile time —
  must rely on validation in services and the database.
- Professions with truly exotic workflows (e.g. a profession that requires a
  different state machine) would require a code change regardless.

---

## Decision

**Option B — Profession-Driven Data Model** is chosen.

The trade-offs clearly favour data over code for this domain:

1. The UK NHS supports hundreds of staff families; building modules for each
   would make the codebase unmanageable within 12 months.
2. The business rules that vary per profession (registration requirement,
   verification requirement, shift duration) are straightforward boolean/integer
   configurations — not complex enough to require separate code paths.
3. The startup requirement to support new hospital customers rapidly means
   new professions must be addable by operations (seed scripts) rather than
   engineering deployments.
4. The `profession_configuration` table acts as a schema for the rules; any
   rule that cannot be expressed as a simple configuration value is a signal
   that a new feature (not a new module) is needed.

---

## Consequences

### Positive

- Adding Occupational Therapist requires a 10-line seed script.
- All profession-related services are fully tested with generic test data.
- `WorkforceModule` can be marked `@Global()` and re-used by Shifts, Attendance,
  and Payroll modules without any profession-specific wiring.

### Negative / Mitigations

- **Profession-specific workflows** that arise in future may require a
  `ProfessionWorkflowOverride` table or a strategy pattern in services; this
  is accepted as a future concern and will be evaluated when the first such
  requirement appears.
- **Catalog drift** — the `profession` table must be seeded per deployment
  environment; the seed script is idempotent (`upsert`) to address this.

### Neutral

- The `requiresRegistration` and `requiresVerification` flags are seeded as
  `true` by default. All downstream shift assignment and payroll logic that
  needs to check these rules reads from `profession_configuration` at runtime.
- `defaultShiftDuration` is stored in the configuration for Sprint 5 shift
  templates but is not yet enforced in Sprint 4.

---

## References

- [docs/architecture/workforce.md](../architecture/workforce.md)
- [docs/database/workforce-schema.md](../database/workforce-schema.md)
- [packages/types/src/workforce.ts](../../packages/types/src/workforce.ts)
- [apps/api/src/modules/workforce/professions/professions.service.ts](../../apps/api/src/modules/workforce/professions/professions.service.ts)
