# Database Schema Index

PostgreSQL 16 via Prisma ORM. Single database, single `public` schema.  
All schema changes go through `prisma migrate dev` (never `db push` outside local dev).

For full column-level detail see the linked schema files.  
For migration history see [migrations.md](migrations.md).  
For index inventory see [indexes.md](indexes.md).  
For the ER diagram see [er-diagram.md](er-diagram.md).

---

## Schema files

| Document                                   | Covers                                                                                  |
| ------------------------------------------ | --------------------------------------------------------------------------------------- |
| [identity-schema.md](identity-schema.md)   | Organizations, users, memberships, roles, permissions, audit events                     |
| [workforce-schema.md](workforce-schema.md) | Professions, professionals, registrations, credentials, skills, documents, availability |
| [conventions.md](conventions.md)           | Naming rules, standard columns, migration conventions                                   |

---

## Table inventory

### Identity & organization layer

| Table                   | Sprint | Purpose                                                                             |
| ----------------------- | ------ | ----------------------------------------------------------------------------------- |
| `organizations`         | 3      | Tenant boundary; `slug` unique permanent identifier                                 |
| `organization_settings` | 3      | Per-org timezone, currency, week start, shift approval, notification defaults (1:1) |
| `users`                 | 1      | Global user profile; `auth0_user_id` links to Auth0                                 |
| `memberships`           | 3      | User ↔ organization pivot; invitation token hash + expiry                           |
| `membership_roles`      | 3      | Membership ↔ role join (union permissions model)                                    |
| `roles`                 | 1      | Seeded role catalog with stable `key` and `scope`                                   |
| `permissions`           | 1      | Permission catalog with `domain.action` keys                                        |
| `role_permissions`      | 1      | Role ↔ permission grants                                                            |
| `audit_events`          | 3      | Append-only domain event trail (no FKs, no updates)                                 |

**Removed tables** (historical — do not recreate):
`tenants`, `user_roles`, `refresh_tokens`, `password_reset_tokens`

### Workforce layer

| Table                           | Sprint | Purpose                                                                                      |
| ------------------------------- | ------ | -------------------------------------------------------------------------------------------- |
| `profession`                    | 4      | Profession catalog (NURSE, DOCTOR, …); data-driven rules via config                          |
| `profession_configuration`      | 4      | Per-profession rules: requiresRegistration, requiresVerification, defaultShiftDuration (1:1) |
| `profession_default_credential` | 4      | Profession ↔ credential defaults (M:M)                                                       |
| `profession_default_skill`      | 4      | Profession ↔ skill defaults (M:M)                                                            |
| `specialty`                     | 4      | Specialty catalog (CRITICAL_CARE, ONCOLOGY, …)                                               |
| `registration_authority`        | 4      | Issuing bodies (NMC, GMC, HCPC, …)                                                           |
| `credential`                    | 4      | Credential catalog (ACLS, BLS, CPR, …)                                                       |
| `skill`                         | 4      | Skill catalog (IV_CANNULATION, PHLEBOTOMY, …)                                                |
| `healthcare_professional`       | 4      | Org-scoped professional profile; verification state machine                                  |
| `professional_registration`     | 4      | Registration with an authority; unique registration number per authority                     |
| `professional_credential`       | 4      | Professional ↔ credential attach                                                             |
| `professional_skill`            | 4      | Professional ↔ skill attach                                                                  |
| `document`                      | 4      | Document metadata (storage key, mime, size); content in StorageProvider                      |
| `availability`                  | 4      | 1:1 per professional: status, preferred shift/days, weekly hours                             |

---

## Standard columns (every table)

| Column       | Type               | Notes                                                 |
| ------------ | ------------------ | ----------------------------------------------------- |
| `id`         | `UUID` PK          | `@default(uuid())`                                    |
| `created_at` | `TIMESTAMPTZ`      | Set on insert                                         |
| `updated_at` | `TIMESTAMPTZ`      | Managed by Prisma `@updatedAt`                        |
| `deleted_at` | `TIMESTAMPTZ NULL` | Soft delete; repositories filter `IS NULL` by default |
| `created_by` | `UUID NULL`        | Actor id from authenticated context                   |
| `updated_by` | `UUID NULL`        | Actor id from authenticated context                   |

Exception: `audit_events` has no `updated_at`, `deleted_at`, `created_by`,
`updated_by` — it is append-only and intentionally immutable.

---

## Enums

| Enum                 | Values                                                                  |
| -------------------- | ----------------------------------------------------------------------- |
| `OrganizationStatus` | `ACTIVE`, `SUSPENDED`, `DELETED`                                        |
| `UserStatus`         | `ACTIVE`, `INACTIVE`, `SUSPENDED`                                       |
| `MembershipStatus`   | `INVITED`, `ACTIVE`, `SUSPENDED`                                        |
| `RoleScope`          | `SYSTEM`, `ORGANIZATION`                                                |
| `VerificationStatus` | `DRAFT`, `SUBMITTED`, `UNDER_REVIEW`, `VERIFIED`, `REJECTED`, `EXPIRED` |
| `ProfessionalStatus` | `ACTIVE`, `INACTIVE`, `SUSPENDED`                                       |
| `EmploymentType`     | `FULL_TIME`, `PART_TIME`, `CONTRACT`, `LOCUM`, `TEMPORARY`              |
| `AvailabilityStatus` | `AVAILABLE`, `UNAVAILABLE`, `BUSY`, `ON_LEAVE`                          |

All enums are Prisma native enums mirrored in `packages/types/src/` so the
web app and future mobile app share the same set.
