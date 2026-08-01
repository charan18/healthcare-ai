# Database — Workforce Schema (Sprint 4)

All tables are in the default `public` schema of the PostgreSQL database.
Every table carries standard audit columns — `created_at`, `updated_at`,
`deleted_at`, `created_by`, `updated_by` — and uses soft-delete (`deleted_at IS NULL`)
as the active-record filter.

## Entity Relationship Overview

```
profession ─────────────────────────────────────────────────────────┐
    │ 1:1 profession_configuration                                  │
    │ M:M profession_default_credential → credential               │
    │ M:M profession_default_skill → skill                         │
    │                                                              │
healthcare_professional ──(professionId)──────────────────────────►┘
    │ (userId) → user
    │ (organizationId) → organization
    │ (specialtyId?) → specialty
    │
    ├── professional_registration ──(authorityId)→ registration_authority
    ├── professional_credential   ──(credentialId)→ credential
    ├── professional_skill        ──(skillId)→ skill
    ├── document
    └── availability (1:1)
```

## Tables

### `profession`

Profession catalog. One row per profession type; data-driven — no code per
profession. Adding a new profession never requires a schema change.

| Column        | Type        | Notes                                                    |
| ------------- | ----------- | -------------------------------------------------------- |
| `id`          | UUID PK     |                                                          |
| `key`         | TEXT UNIQUE | e.g. `NURSE`, `DOCTOR`, `PHYSIOTHERAPIST`                |
| `name`        | TEXT        | Display name                                             |
| `description` | TEXT NULL   |                                                          |
| `is_active`   | BOOLEAN     | Default `true`; soft-deactivated via `is_active = false` |
| audit columns |             | See note above                                           |

### `profession_configuration`

1:1 per profession. Captures the rules that would otherwise require separate
code modules per profession type. Upserted atomically with the profession row.

| Column                   | Type                      | Notes                                                              |
| ------------------------ | ------------------------- | ------------------------------------------------------------------ |
| `profession_id`          | UUID PK/FK → `profession` |                                                                    |
| `requires_registration`  | BOOLEAN                   | Whether a valid registration is required                           |
| `requires_verification`  | BOOLEAN                   | Whether the verification workflow must reach VERIFIED              |
| `default_shift_duration` | INTEGER                   | Default shift length in minutes (used by Sprint 5 shift templates) |
| audit columns            |                           |                                                                    |

### `profession_default_credential`

Many-to-many junction: profession ↔ credential. These credentials are
auto-suggested (and optionally auto-assigned) when a professional profile is
created for this profession.

| Column          | Type                   | Notes        |
| --------------- | ---------------------- | ------------ |
| `profession_id` | UUID FK → `profession` | Composite PK |
| `credential_id` | UUID FK → `credential` | Composite PK |

### `profession_default_skill`

Many-to-many junction: profession ↔ skill.

| Column          | Type                   | Notes        |
| --------------- | ---------------------- | ------------ |
| `profession_id` | UUID FK → `profession` | Composite PK |
| `skill_id`      | UUID FK → `skill`      | Composite PK |

### `specialty`

Specialty catalog. Filtered by profession in the UI; no FK to `profession`
today — multi-profession specialties (e.g. Critical Care) are common.

| Column        | Type        | Notes                            |
| ------------- | ----------- | -------------------------------- |
| `id`          | UUID PK     |                                  |
| `key`         | TEXT UNIQUE | e.g. `CRITICAL_CARE`, `ONCOLOGY` |
| `name`        | TEXT        |                                  |
| `description` | TEXT NULL   |                                  |
| `is_active`   | BOOLEAN     |                                  |
| audit columns |             |                                  |

### `registration_authority`

Issuing bodies for professional registrations (NMC, GMC, HCPC, …).

| Column         | Type         | Notes                      |
| -------------- | ------------ | -------------------------- |
| `id`           | UUID PK      |                            |
| `key`          | TEXT UNIQUE  | e.g. `NMC`, `GMC`, `HCPC`  |
| `name`         | TEXT         | Full name of the authority |
| `country_code` | CHAR(2) NULL | ISO 3166-1 alpha-2         |
| `description`  | TEXT NULL    |                            |
| `is_active`    | BOOLEAN      |                            |
| audit columns  |              |                            |

### `credential`

Credential catalog. Qualifications, certifications, and training courses.

| Column        | Type        | Notes                                    |
| ------------- | ----------- | ---------------------------------------- |
| `id`          | UUID PK     |                                          |
| `key`         | TEXT UNIQUE | e.g. `ACLS`, `BLS`, `PALS`               |
| `name`        | TEXT        |                                          |
| `description` | TEXT NULL   |                                          |
| `category`    | TEXT NULL   | e.g. `LIFE_SUPPORT`, `INFECTION_CONTROL` |
| `is_active`   | BOOLEAN     |                                          |
| audit columns |             |                                          |

### `skill`

Skill catalog. Practical clinical skills.

| Column        | Type        | Notes                               |
| ------------- | ----------- | ----------------------------------- |
| `id`          | UUID PK     |                                     |
| `key`         | TEXT UNIQUE | e.g. `IV_CANNULATION`, `PHLEBOTOMY` |
| `name`        | TEXT        |                                     |
| `description` | TEXT NULL   |                                     |
| `category`    | TEXT NULL   |                                     |
| `is_active`   | BOOLEAN     |                                     |
| audit columns |             |                                     |

### `healthcare_professional`

The central workforce profile. Scoped to one organization; a user may have
profiles in multiple organizations.

| Column                | Type                       | Notes                                                                   |
| --------------------- | -------------------------- | ----------------------------------------------------------------------- |
| `id`                  | UUID PK                    |                                                                         |
| `user_id`             | UUID FK → `user`           |                                                                         |
| `organization_id`     | UUID FK → `organization`   |                                                                         |
| `profession_id`       | UUID FK → `profession`     |                                                                         |
| `specialty_id`        | UUID NULL FK → `specialty` |                                                                         |
| `employment_type`     | ENUM                       | `FULL_TIME \| PART_TIME \| CONTRACT \| LOCUM \| TEMPORARY`              |
| `experience_years`    | INTEGER                    | Default `0`                                                             |
| `bio`                 | TEXT NULL                  |                                                                         |
| `profile_photo`       | TEXT NULL                  | URL or storage key                                                      |
| `verification_status` | ENUM                       | `DRAFT \| SUBMITTED \| UNDER_REVIEW \| VERIFIED \| REJECTED \| EXPIRED` |
| `status`              | ENUM                       | `ACTIVE \| INACTIVE \| SUSPENDED`                                       |
| audit columns         |                            |                                                                         |

**Unique constraint:** `(user_id, organization_id)` — one profile per user per org.
**Index:** `organization_id`, `verification_status`, `employment_type`, `status`.

### `professional_registration`

Registration with a recognized authority. Unique number per authority.

| Column                | Type                                | Notes                          |
| --------------------- | ----------------------------------- | ------------------------------ |
| `id`                  | UUID PK                             |                                |
| `professional_id`     | UUID FK → `healthcare_professional` |                                |
| `authority_id`        | UUID FK → `registration_authority`  |                                |
| `registration_number` | TEXT                                |                                |
| `issue_date`          | DATE                                |                                |
| `expiry_date`         | DATE NULL                           | Null = open-ended              |
| `verification_status` | ENUM                                | Same `VerificationStatus` enum |
| `verified_at`         | TIMESTAMPTZ NULL                    |                                |
| `verified_by`         | UUID NULL                           | Actor who verified             |
| audit columns         |                                     |                                |

**Unique constraint:** `(authority_id, registration_number)` — one registration
number per authority across the entire platform.

### `professional_credential`

Credential attachment to a professional. One row per credential; soft-deletable.

| Column                | Type                                | Notes |
| --------------------- | ----------------------------------- | ----- |
| `id`                  | UUID PK                             |       |
| `professional_id`     | UUID FK → `healthcare_professional` |       |
| `credential_id`       | UUID FK → `credential`              |       |
| `issued_at`           | TIMESTAMPTZ NULL                    |       |
| `expires_at`          | TIMESTAMPTZ NULL                    |       |
| `verification_status` | ENUM                                |       |
| audit columns         |                                     |       |

### `professional_skill`

Skill attachment to a professional.

| Column            | Type                                | Notes |
| ----------------- | ----------------------------------- | ----- |
| `id`              | UUID PK                             |       |
| `professional_id` | UUID FK → `healthcare_professional` |       |
| `skill_id`        | UUID FK → `skill`                   |       |
| `created_by`      | UUID NULL                           |       |
| `deleted_at`      | TIMESTAMPTZ NULL                    |       |
| `created_at`      | TIMESTAMPTZ                         |       |

### `document`

Document metadata. The file content lives in the StorageProvider (local FS or
S3-compatible store); this table stores the metadata only.

| Column                | Type                                | Notes                              |
| --------------------- | ----------------------------------- | ---------------------------------- |
| `id`                  | UUID PK                             |                                    |
| `professional_id`     | UUID FK → `healthcare_professional` |                                    |
| `organization_id`     | UUID FK → `organization`            | Tenant isolation at row level      |
| `document_type`       | TEXT                                | e.g. `PASSPORT`, `NMC_CERTIFICATE` |
| `name`                | TEXT                                | Display filename                   |
| `storage_key`         | TEXT                                | StorageProvider key                |
| `mime_type`           | TEXT                                |                                    |
| `size_bytes`          | INTEGER                             |                                    |
| `verification_status` | ENUM                                |                                    |
| audit columns         |                                     |                                    |

### `availability`

1:1 availability record per professional. Upserted atomically.

| Column                 | Type                                       | Notes                                          |
| ---------------------- | ------------------------------------------ | ---------------------------------------------- |
| `id`                   | UUID PK                                    |                                                |
| `professional_id`      | UUID UNIQUE FK → `healthcare_professional` |                                                |
| `status`               | ENUM                                       | `AVAILABLE \| UNAVAILABLE \| BUSY \| ON_LEAVE` |
| `preferred_shift`      | TEXT NULL                                  | e.g. `DAY`, `NIGHT`, `ROTATING`                |
| `preferred_days`       | JSONB                                      | ISO weekday numbers 1–7 (Mon–Sun)              |
| `maximum_weekly_hours` | INTEGER NULL                               |                                                |
| `minimum_notice_hours` | INTEGER NULL                               |                                                |
| `notes`                | TEXT NULL                                  |                                                |
| `updated_at`           | TIMESTAMPTZ                                |                                                |
| `updated_by`           | UUID NULL                                  |                                                |

## Relationships Summary

```
organization ──< healthcare_professional >── profession
                        │                        │
                        │                   profession_configuration
                        │
            ┌───────────┼───────────────────────────────────────┐
            │           │                                       │
  professional_registration  professional_credential  professional_skill
            │           │                                       │
  registration_authority  credential                         skill
            │
  document
  availability (1:1)
```

## Notes

- All relationships are FK-enforced in Prisma; `audit_events` intentionally has
  no FKs (ADR-0007 — append-only audit trail cannot have FKs pointing at soft-
  deleted rows).
- Enumerated values (`employment_type`, `verification_status`, `professional_status`,
  `availability_status`) are Prisma native enums mirrored in `@hwp/types` so both
  the API and the web app share the same set.
- The `preferred_days` column stores a JSON integer array (ISO weekdays 1–7) rather
  than a junction table because the array is small, always read/written as a unit,
  and never queried element-by-element.
