# Database Indexes

This document inventories all non-trivial indexes and unique constraints that
are critical for query performance and tenant isolation. PK indexes
(auto-created by PostgreSQL) are omitted.

---

## Identity and organization layer

### `organizations`

| Index                   | Columns | Type   | Purpose                     |
| ----------------------- | ------- | ------ | --------------------------- |
| `uq_organizations_slug` | `slug`  | UNIQUE | Permanent identifier lookup |
| (PK)                    | `id`    | PK     | —                           |

### `users`

| Index                    | Columns         | Type              | Purpose                                    |
| ------------------------ | --------------- | ----------------- | ------------------------------------------ |
| `uq_users_email`         | `email`         | UNIQUE            | Global uniqueness + account linking lookup |
| `uq_users_auth0_user_id` | `auth0_user_id` | UNIQUE (nullable) | Identity sync lookup                       |

### `memberships`

| Index                                  | Columns                      | Type              | Purpose                                            |
| -------------------------------------- | ---------------------------- | ----------------- | -------------------------------------------------- |
| `uq_memberships_user_org`              | `(user_id, organization_id)` | UNIQUE            | Prevents duplicate memberships                     |
| `idx_memberships_org_status`           | `(organization_id, status)`  | INDEX             | Organization context resolution, member listings   |
| `idx_memberships_user_status`          | `(user_id, status)`          | INDEX             | User's active memberships lookup                   |
| `uq_memberships_invitation_token_hash` | `invitation_token_hash`      | UNIQUE (nullable) | Token acceptance O(1) lookup; collision impossible |

### `membership_roles`

| Index                          | Columns                    | Type                  | Purpose                                     |
| ------------------------------ | -------------------------- | --------------------- | ------------------------------------------- |
| `uq_membership_roles`          | `(membership_id, role_id)` | UNIQUE (composite PK) | Prevents duplicate role assignments         |
| `idx_membership_roles_role_id` | `role_id`                  | INDEX                 | "Who holds role X?" — last-admin protection |

### `organization_settings`

| Index                    | Columns           | Type   | Purpose         |
| ------------------------ | ----------------- | ------ | --------------- |
| `uq_org_settings_org_id` | `organization_id` | UNIQUE | 1:1 enforcement |

### `roles`

| Index          | Columns | Type   | Purpose            |
| -------------- | ------- | ------ | ------------------ |
| `uq_roles_key` | `key`   | UNIQUE | Stable key lookups |

### `permissions`

| Index                | Columns | Type   | Purpose            |
| -------------------- | ------- | ------ | ------------------ |
| `uq_permissions_key` | `key`   | UNIQUE | Stable key lookups |

### `role_permissions`

| Index          | Columns                    | Type   | Purpose                   |
| -------------- | -------------------------- | ------ | ------------------------- |
| (composite PK) | `(role_id, permission_id)` | UNIQUE | Prevents duplicate grants |

### `audit_events`

| Index                          | Columns                         | Type  | Purpose                        |
| ------------------------------ | ------------------------------- | ----- | ------------------------------ |
| `idx_audit_events_org_created` | `(organization_id, created_at)` | INDEX | Per-tenant audit trail queries |
| `idx_audit_events_actor`       | `actor_id`                      | INDEX | Per-actor audit queries        |

---

## Workforce layer

### `profession`

| Index               | Columns | Type   | Purpose                             |
| ------------------- | ------- | ------ | ----------------------------------- |
| `uq_profession_key` | `key`   | UNIQUE | Stable key lookups (e.g. `'NURSE'`) |

### `specialty`

| Index              | Columns | Type   | Purpose            |
| ------------------ | ------- | ------ | ------------------ |
| `uq_specialty_key` | `key`   | UNIQUE | Stable key lookups |

### `registration_authority`

| Index                           | Columns | Type   | Purpose                           |
| ------------------------------- | ------- | ------ | --------------------------------- |
| `uq_registration_authority_key` | `key`   | UNIQUE | Stable key lookups (e.g. `'NMC'`) |

### `credential`

| Index               | Columns | Type   | Purpose            |
| ------------------- | ------- | ------ | ------------------ |
| `uq_credential_key` | `key`   | UNIQUE | Stable key lookups |

### `skill`

| Index          | Columns | Type   | Purpose            |
| -------------- | ------- | ------ | ------------------ |
| `uq_skill_key` | `key`   | UNIQUE | Stable key lookups |

### `healthcare_professional`

| Index                                  | Columns                      | Type   | Purpose                             |
| -------------------------------------- | ---------------------------- | ------ | ----------------------------------- |
| `uq_professional_user_org`             | `(user_id, organization_id)` | UNIQUE | One profile per user per org        |
| `idx_professional_org_id`              | `organization_id`            | INDEX  | Org-scoped listing (primary filter) |
| `idx_professional_verification_status` | `verification_status`        | INDEX  | Filter by verification status       |
| `idx_professional_employment_type`     | `employment_type`            | INDEX  | Filter by employment type           |
| `idx_professional_status`              | `status`                     | INDEX  | Filter active/inactive              |

### `professional_registration`

| Index                              | Columns                               | Type   | Purpose                                              |
| ---------------------------------- | ------------------------------------- | ------ | ---------------------------------------------------- |
| `uq_registration_authority_number` | `(authority_id, registration_number)` | UNIQUE | One registration number per authority, platform-wide |

### `availability`

| Index                          | Columns           | Type   | Purpose         |
| ------------------------------ | ----------------- | ------ | --------------- |
| `uq_availability_professional` | `professional_id` | UNIQUE | 1:1 enforcement |

---

## Naming convention

| Type              | Pattern              | Example                      |
| ----------------- | -------------------- | ---------------------------- |
| Unique constraint | `uq_<table>_<cols>`  | `uq_memberships_user_org`    |
| Non-unique index  | `idx_<table>_<cols>` | `idx_memberships_org_status` |

Prisma generates index names automatically from `@@unique` and `@@index`
declarations in `schema.prisma`. The names above reflect the logical intent;
actual Prisma-generated names may differ slightly but follow the same pattern.

---

## Missing indexes to add before high-traffic production

These indexes are recommended before the first high-volume deployment:

| Table                     | Columns                                          | Reason                              |
| ------------------------- | ------------------------------------------------ | ----------------------------------- |
| `professional_credential` | `(professional_id, deleted_at)`                  | Credential listing per professional |
| `professional_skill`      | `(professional_id, deleted_at)`                  | Skill listing per professional      |
| `document`                | `(professional_id, organization_id, deleted_at)` | Document listing with org isolation |
| `audit_events`            | `(action, organization_id)`                      | Event-type filtering per org        |
