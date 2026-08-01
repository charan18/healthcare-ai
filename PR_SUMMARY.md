# PR Summary — Sprint 3: Multi-Tenant Organization & RBAC Foundation

## What this PR does

Introduces the platform's multi-tenancy layer, entirely in-app (Auth0
Organizations deliberately unused). A user authenticated via Auth0 can
now belong to one or more hospitals with a different role in each;
every request resolves a validated organization context, and strict
tenant isolation is enforced by the global guard chain.

## Architectural decisions (ADR-0006)

1. **In-app tenancy.** Organization (renamed from Tenant), Membership,
   Role (scoped) and Permission are platform-owned; Auth0 stays an
   authentication-only dependency (ADR-0005 port unchanged).
2. **Membership is the authorization pivot.** One user ↔ one
   organization ↔ one role, unique per pair; invitations are INVITED
   memberships with a hashed, expiring, single-use token — one
   lifecycle, no parallel table.
3. **Role scope, not hardcoded checks.** `Role.scope` SYSTEM |
   ORGANIZATION expresses platform access as data; guards contain zero
   role-name branching.
4. **Context per request.** `OrganizationContextGuard` resolves
   CurrentUser → Memberships → CurrentOrganization from the `:orgId`
   parameter / `x-organization-id` header (validated against the DB),
   defaulting to the single/earliest ACTIVE membership. Controllers
   consume `@CurrentUser` / `@CurrentOrganization`.
5. **Uniform, non-disclosing isolation.** Every inaccessible
   organization target gets the same 403 — probing cannot distinguish
   "does not exist" from "not a member".
6. **Role-keyed permission caching.** Membership writes take effect on
   the next request without invalidation fan-out.
7. **Self-service founding.** Any authenticated user can found an
   organization and becomes its first Hospital Admin, atomically.
8. **Invitations without e-mail.** Token returned exactly once, SHA-256
   hashed at rest, 72 h expiry, email-match acceptance; delivery
   arrives with the notifications sprint.

## Data migration

`20260801090000_multi_tenant_organizations`: renames tenant artifacts,
adds organization profile columns, creates the membership pivot
(migrating `user_roles` data — first role wins), adds role scope,
rekeys SUPER_ADMIN→PLATFORM_ADMIN / HR→SCHEDULER, rebuilds
indexes/constraints. Apply with `pnpm --filter=@hwp/api db:migrate:deploy`
then re-seed (`pnpm --filter=@hwp/api db:seed` — idempotent).

## Breaking changes

- None at the HTTP surface for `/users/*` consumers; `PublicUser` gains
  `memberships`, and `roles`/`permissions` become context-scoped.
- Permission codes are now `domain.action` (the catalog is reseeded;
  in-repo consumers updated).
- Auth0 Action claim renamed `tenant_slug` → `organization_slug`
  (auto-provisioning only).

## Acceptance criteria

| Criterion                                                         | Status                                      |
| ----------------------------------------------------------------- | ------------------------------------------- |
| Users can create organizations (founder becomes Hospital Admin)   | ✅ e2e                                      |
| A user can belong to multiple organizations with different roles  | ✅ e2e (header switching)                   |
| Tenant isolation — Hospital A admin can never reach Hospital B    | ✅ e2e (uniform 403 incl. nonexistent orgs) |
| Every endpoint except health/invitation-preview requires auth     | ✅ guard chain + e2e                        |
| Invitation business flow (create, token, expiry, accept → ACTIVE) | ✅ e2e full lifecycle                       |
| RBAC seeded (6 roles, 22 permissions, scope-aware)                | ✅ seed + catalog endpoints                 |
| No Auth0 Organizations; completed auth preserved                  | ✅ ADR-0005 port untouched                  |
| `pnpm lint / typecheck / test / build` green                      | ✅ 103 unit + 43 e2e                        |
| Extensible for future sprints (context injection only)            | ✅ ADR-0006 consequences                    |

## Docs

ADR-0006 · docs/architecture/multi-tenancy.md (pipeline + sequence
diagrams) · docs/database/identity-schema.md (ER) ·
docs/rbac/permission-matrix.md · docs/api/organizations.md ·
docs/sprints/sprint-3.md · README/env updates.

---

# Review Response — Pre-Merge Follow-Ups (ADR-0007)

Verdict from review: **9.5/10, approve with changes before merge.** All
five requested changes plus the missing acceptance criterion are
implemented, tested and documented. Migration:
`20260801120000_membership_roles_settings_audit` (data-migrates
`memberships.role_id` → `membership_roles`, backfills
`organization_settings`, creates `audit_events`).

## 1. Membership ↔ MembershipRole ↔ Role — done

Pure join table, unique per pair, cascade; existing rows migrated.
Effective permissions = union of all roles on the membership.
Role assignment is an atomic complete-set replace:
`PUT /organizations/:orgId/members/:membershipId/roles`
`{ roles: RoleKey[] }` (≥ 1 role, ORGANIZATION-scope only, uniform
422 otherwise) — replaces `PATCH …/role`. Invitations keep exactly one
initial role; re-invites reset roles in the same transaction.
Last-admin protection generalized: the last ACTIVE HOSPITAL_ADMIN
membership can no longer be suspended, removed, **or stripped of the
admin role**.

## 2. AuditService abstraction — done

`AuditService` port (`AUDIT_SERVICE`) + `PrismaAuditService`:
append-only, FK-free `audit_events` rows so the trail survives tenant
and user removal. Durability contract: write failures are logged with
the full event and swallowed — audit never breaks a business
operation.

## 3. DomainEvent abstraction — done

Canonical, PII-free envelope (`name/occurredAt/actorId/
organizationId/targetType/targetId/metadata`) published via the
`DomainEventBus` port; awaited in-process EventEmitter2 adapter,
swappable for Kafka/RabbitMQ/EventBridge without touching services.
Ten initial events: `organization.created/updated/deactivated/
settings_updated`, `member.invited/invitation_accepted/roles_changed/
deactivated/reactivated/removed`. The audit trail **subscribes** to
events (`AuditEventsListener`) instead of services calling audit
inline — the event envelope IS the audit entry, PII-free by
construction.

Found during verification: EventEmitter2 silently drops array-style
`@OnEvent([...])` registrations (subscription stored, never matched —
the audit e2e caught zero rows). Fixed with stacked per-event
`@OnEvent` decorators and pinned by a regression spec asserting the
subscription surface equals the event catalog.

## 4. OrganizationSettings entity — done

1:1 row per organization: `timezone` (moved off `Organization`),
`currency`, `weekStart`, `shiftApprovalRequired`,
`notificationDefaults` (jsonb). Created with defaults in the same
transaction as every organization; existing organizations backfilled
by migration. API: `GET/PATCH /organizations/:orgId/settings`,
gated by two new permissions (`organization.settings.read` for all
org roles, `organization.settings.update` for HOSPITAL_ADMIN — 24
permissions total, PLATFORM_ADMIN inherits). IANA timezone validation
via `Intl` (422 on unknown).

## 5. Configurable self-service founding — done

`ALLOW_SELF_SERVICE_ORGANIZATIONS` (default `true`, Zod-validated).
`false` = platform-provisioning mode: `POST /organizations` requires
SYSTEM-scope access and creates the organization + settings with no
founder membership; the first admin is invited afterwards. Dedicated
e2e suite: `test/founding-policy.e2e-spec.ts`.

## Missing acceptance criterion — done

"User belongs to 2 hospitals → role differs → permission evaluation
differs → tests pass": covered by the multi-tenant e2e (dual user,
HOSPITAL_ADMIN in A / READ_ONLY in B — PATCH organization succeeds in
A, 403 in B), plus union-of-roles evaluation within one membership,
≥ 1 role enforcement, settings isolation across tenants, and audit
trail assertions for `organization.created` / `member.invited`.

## Deferred (review-mentioned, consciously not in this PR)

- **Slug-based org resolution in URLs** — an API-contract change best
  bundled with the future public API revision.
- **PermissionCache abstraction over Redis** — one consumer today;
  abstract when a second appears.

## Verification (post-review)

`pnpm lint` · `pnpm format:check` · `pnpm typecheck` · `pnpm test`
(**120 unit**) · `pnpm --filter=@hwp/api test:e2e` (**53 e2e, real
RS256 tokens**) · `pnpm build` — all green.
