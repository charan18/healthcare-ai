# Identity & Organization Schema (ADR-0005, ADR-0006, ADR-0007)

The platform owns the user record, the organizational model and all
authorization data; the identity provider (Auth0) owns authentication.
No credentials, tokens or reset artifacts exist in this schema — by
design they cannot leak, be reused or be attacked here. The only
secret-shaped value stored is the SHA-256 _hash_ of invitation tokens.

## Entity map (ER)

```
┌──────────────────┐        ┌────────────────────┐        ┌──────────────────┐
│   Organization   │ 1    * │     Membership     │ *    1 │       User       │
│──────────────────│────────│────────────────────│────────│──────────────────│
│ id (uuid)        │        │ id (uuid)          │        │ id (uuid)        │
│ name             │        │ user_id (FK)       │        │ auth0_user_id ⚲  │
│ slug ⚲           │        │ organization_id FK │        │ email ⚲          │
│ registration_no  │        │ status             │        │ first_name       │
│ email / phone    │        │ joined_at          │        │ last_name        │
│ address          │        │ invited_by         │        │ phone            │
│ status           │        │ invitation_*       │        │ avatar_url       │
└────────┬─────────┘        │ (user_id, org_id) ⚲│        │ status           │
         │ 1                └─────────┬──────────┘        └──────────────────┘
         │                            │ 1
┌────────┴───────────────┐            │
│ OrganizationSettings   │            │ *        ┌──────────────────┐
│────────────────────────│     ┌──────┴──────────┴───────┐          │
│ organization_id (FK) ⚲ │     │    MembershipRole       │          │
│ timezone               │     │─────────────────────────│          │
│ currency               │     │ membership_id (FK)      │          │
│ week_start             │     │ role_id (FK)            │          │
│ shift_approval_req     │     │ (membership_id,role_id)⚲│          │
│ notification_defaults  │     └──────────┬──────────────┘          │
└────────────────────────┘                │ *                       │
                                          │ 1     ┌──────────────────┐
                                          └───────│       Role       │
                                                  │──────────────────│
                                                  │ id / key ⚲       │
                                                  │ name             │
                                                  │ scope (SYS|ORG)  │
                                                  └────────┬─────────┘
                                                           │ *
                                                ┌──────────┴─────────┐
                                                │  RolePermission    │
                                                │ (role_id, perm_id)⚲│
                                                └──────────┬─────────┘
                                                           │ *
                                                  ┌────────┴─────────┐
                                                  │    Permission    │
                                                  │ key ⚲ (a.b)      │
                                                  └──────────────────┘

┌────────────────────────────────────────────────────────────────────┐
│ AuditEvent (append-only, no FKs, no updates/deletes — ADR-0007)    │
│────────────────────────────────────────────────────────────────────│
│ id (uuid) · occurred_at · actor_id? · organization_id? · action    │
│ target_type · target_id · metadata (jsonb) · created_at            │
└────────────────────────────────────────────────────────────────────┘
⚲ = unique constraint
```

- **Organization** — a tenant (hospital; the platform organization).
  `slug` is the permanent unique identifier, referenced by the optional
  `organization_slug` token claim (auto-provisioning only).
- **OrganizationSettings** — per-tenant behavior (ADR-0007):
  `timezone` (moved here from `Organization`), `currency` (ISO 4217),
  `week_start` (0–6), `shift_approval_required`, `notification_defaults`
  (jsonb). Created with defaults in the same transaction as every
  organization; 1:1, cascades on delete.
- **User** — a person, globally unique by email. Carries only the
  external identity reference (`auth0_user_id` = Auth0 `sub`) plus a
  platform-owned profile. One user ↔ many organizations.
- **Membership** — the authorization pivot: one user in one
  organization (unique per pair) holding **one or more roles** via
  `MembershipRole` (ADR-0007). Invitations are memberships in
  `INVITED` status with `invitation_token_hash` (unique) +
  `invitation_expires_at`, and carry exactly one initial role;
  acceptance flips status to `ACTIVE` and clears the token fields.
- **MembershipRole** — pure join (unique per pair, cascade). Effective
  permissions = the union of all roles' permissions; at least one role
  per membership is enforced at the API boundary.
- **Role** — seeded, keyed by stable `key`; `scope` (`SYSTEM` |
  `ORGANIZATION`) replaces any hardcoded platform-admin check.
- **Permission / RolePermission** — the `domain.action` catalog and
  its grants (unique per pair).
- **AuditEvent** — append-only audit trail (ADR-0007): one row per
  domain event, written by the `AuditEventsListener` → `AuditService`.
  Deliberately **without foreign keys** so the trail survives tenant
  and user removal; payloads are PII-free by construction (ids, slugs,
  role keys only).

## Tables

| Table                    | Purpose                                                                    |
| ------------------------ | -------------------------------------------------------------------------- |
| `organizations`          | Tenant boundary + profile; `slug` unique                                   |
| `organization_settings`  | Per-tenant timezone/currency/week-start/approvals/notifications (1:1)      |
| `users`                  | Profile + status + `auth0_user_id` (unique, nullable until linked)         |
| `memberships`            | User ↔ organization; invitation token hash + expiry; unique per pair       |
| `membership_roles`       | Membership ↔ role join (unique per pair, cascade)                          |
| `roles`                  | System roles keyed by stable `key`, with `scope`                           |
| `permissions`            | Permission catalog keyed by stable `key`                                   |
| `role_permissions`       | Role ↔ permission grants (unique per pair)                                 |
| `audit_events`           | Append-only domain-event trail (no FKs, no updates)                        |

Removed across ADR-0005/0006/0007 (their owners are Auth0 / Membership /
OrganizationSettings):

- ~~`refresh_tokens`~~, ~~`password_reset_tokens`~~,
  ~~`users.password_hash`~~ — credential artifacts are Auth0's job.
- ~~`user_roles`~~ — replaced by `memberships` (data migrated).
- ~~`tenants`~~, ~~`users.tenant_id`~~ — replaced by `organizations`
  and the membership pivot.
- ~~`memberships.role_id`~~ — replaced by the `membership_roles` join
  (data migrated, ADR-0007).
- ~~`organizations.timezone`~~ — moved to `organization_settings`
  (data migrated, ADR-0007).

## Indexes & constraints (isolation-critical)

- `memberships (user_id, organization_id)` unique — duplicate
  memberships are impossible by construction.
- `memberships (organization_id, status)`, `(user_id, status)` —
  context resolution and member listings stay indexed.
- `memberships.invitation_token_hash` unique — token lookup is O(1)
  and collisions impossible.
- `membership_roles (membership_id, role_id)` unique, index on
  `(role_id)` — "who holds role X" (last-admin protection) stays
  indexed.
- `organization_settings.organization_id` unique — 1:1 by construction.
- `audit_events (organization_id, created_at)`, `(actor_id)` —
  per-tenant and per-actor trail queries stay indexed.
- FKs `memberships → users/organizations`,
  `membership_roles → memberships/roles`,
  `organization_settings → organizations` (cascade) — referential
  integrity for every pivot row. `audit_events` intentionally has none.
- Soft deletes (`deleted_at`) everywhere except the append-only audit
  trail; every repository query filters them.

## Identity linking

`users.email` is globally unique. On first Auth0 login the verified
email links the identity (`auth0_user_id` set) to a pre-provisioned or
invited account — unverified emails are rejected, so an identity can
never claim somebody else's account. Afterwards `auth0_user_id` is the
primary lookup. See `IdentitySyncService`.

## Migrations

| Migration                                      | Change                                                                              |
| ---------------------------------------------- | ----------------------------------------------------------------------------------- |
| `20260730210000_identity_access_management`    | Tenants, users, roles, permissions, assignments (Sprint 1)                          |
| `20260731210000_external_identity_provider`    | Drop credential tables/columns; add `auth0_user_id` + `avatar_url`                  |
| `20260801090000_multi_tenant_organizations`    | Rename tenant→organization, add membership pivot (data migrated), role scope        |
| `20260801120000_membership_roles_settings_audit` | `membership_roles` join (data migrated), `organization_settings` (backfilled), `audit_events` |

Apply with `pnpm --filter=@hwp/api db:migrate:deploy`.
