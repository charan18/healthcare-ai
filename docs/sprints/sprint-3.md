# Sprint 3 — Multi-Tenant Organization & RBAC Foundation

**Type:** feature + data-model evolution (backward compatible at the API surface)
**Goal:** in-app multi-tenancy — users belong to many hospitals with a
different role in each — with strict isolation and the RBAC foundation
every later sprint (Departments, Shifts, Scheduling, Notifications,
Payroll, Analytics) builds on. Auth0 Organizations deliberately unused.

## Scope delivered

### Data model (migration `20260801090000_multi_tenant_organizations`)

- `Tenant` → `Organization`: renamed table/enum; added
  `registration_number`, `email`, `phone`, `address`, `timezone`.
- New `Membership` pivot: one user ↔ one organization, one role,
  unique per pair; `INVITED | ACTIVE | SUSPENDED`; invitation token
  hash (SHA-256, unique) + expiry; indexes on
  `(organization_id, status)`, `(user_id, status)`, `(role_id)`; FKs
  everywhere. Existing `user_roles` rows migrated to ACTIVE
  memberships (first role wins per user), then dropped.
- `Role.scope` (`SYSTEM | ORGANIZATION`) — platform access as data,
  no hardcoded admin checks. `SUPER_ADMIN` → `PLATFORM_ADMIN` (SYSTEM),
  `HR` → `SCHEDULER`.
- `User`: `tenant_id` removed; `memberships` relation added.

### Authorization architecture

- Global guard chain is now Throttler → JwtAuth → **OrganizationContext**
  → Permissions → Roles (ADR-0006).
- `OrganizationContextGuard` resolves
  `CurrentUser → Membership(s) → CurrentOrganization` from the
  `:orgId` route parameter and/or the `x-organization-id` header,
  falling back to the single/earliest ACTIVE membership. Uniform 403
  for every inaccessible target (non-member, suspended, deleted,
  nonexistent) — existence is never disclosed. SYSTEM-scope
  memberships resolve cross-organization contexts.
- `@CurrentOrganization()` param decorator (403 without context;
  `{ optional: true }` variant for org-free endpoints).
- PermissionsGuard/RolesGuard now read the resolved context; the
  principal shrank to `{ id, email }`. Permission caching is keyed
  **by role** (60 s Redis TTL) so membership changes are effective on
  the next request without invalidation.
- Identity sync: `INVITED` accounts may authenticate (to accept
  invitations) but hold no context; auto-provisioning claim renamed
  `organization_slug`.

### APIs (all under `/api/v1`)

- Organizations: found (self-service, creator becomes Hospital Admin),
  list mine, platform directory (`scope=all`, SYSTEM-only), details,
  update, soft delete.
- Members: invite, list (paginated, filterable, searchable), assign
  role, deactivate/reactivate, remove — with self-protection and
  last-admin protection.
- Invitations (no e-mail): public preview, authenticated accept with
  email-match enforcement; token returned exactly once, stored hashed,
  expires (`INVITATION_TTL_HOURS`, default 72 h), single-use.
- Roles/catalog: `GET /roles`, `GET /roles/:id/permissions`,
  `GET /permissions`.
- Users: `/users/me` (profile + memberships + context), org-scoped
  list/get/update.

### Web

- Organization switcher (persisted selection, sent as
  `x-organization-id` — a selector, never a credential), found-an-
  organization form, members administration page (invite with one-time
  link, role changes, suspend/reactivate/remove), public
  `/accept-invitation` flow (preview → sign in → accept).

## Verification

- Unit: 103 tests (context guard, permissions/roles guards, identity
  sync, memberships, organizations, users, claims mapper).
- e2e: 43 tests with real RS256 tokens — isolation (Hospital A ↛
  Hospital B, uniform 403), header context switching, SYSTEM-scope
  cross-org access, full invitation lifecycle, expiry, single-use
  tokens, permission denials.
- `pnpm lint`, `pnpm typecheck`, `pnpm test`, `pnpm build` green
  repo-wide.

## Breaking changes

None for well-behaved clients: `/users/me` and `/users` keep their
routes and envelope; `PublicUser.roles/permissions` are now
context-scoped and `memberships` was added. Permission codes moved
from `Domain.Action` to `domain.action` (catalog reseeded; the web
app was the only in-repo consumer and is updated). The optional
auto-provisioning token claim is renamed `tenant_slug` →
`organization_slug` (Auth0 Action: one-line change, see
docs/iam/auth0-setup-guide.md).

## Review addendum (ADR-0007) — pre-merge follow-ups

The PR review (verdict: approve with changes, 9.5/10) requested five
structural follow-ups before merge; all are delivered:

1. **Multi-role memberships** — `Membership ↔ MembershipRole ↔ Role`
   replaces `Membership → Role` (migration migrates existing rows).
   Effective permissions are the union of all roles; role assignment is
   an atomic complete-set replace via
   `PUT /organizations/:orgId/members/:membershipId/roles`
   (`{ roles: RoleKey[] }`, ≥ 1 role) — the single-role
   `PATCH …/role` is removed. Last-admin protection now also blocks
   stripping HOSPITAL_ADMIN from the last ACTIVE admin membership.
2. **AuditService abstraction** — port (`AUDIT_SERVICE`) +
   `PrismaAuditService` writing append-only, FK-free `audit_events`
   rows; failures logged and swallowed so audit never breaks business
   operations.
3. **DomainEvent abstraction** — canonical PII-free envelope,
   `DomainEventBus` port with an awaited in-process EventEmitter2
   adapter (broker-swappable); 10 initial events across organization,
   settings and membership lifecycles. The audit trail subscribes to
   events instead of being called inline. (Caught during verification:
   EventEmitter2 silently drops array-style `@OnEvent([...])`
   registrations — the listener uses stacked per-event decorators,
   pinned by a unit spec.)
4. **OrganizationSettings entity** — 1:1 per organization (timezone
   moved off `Organization`, currency, weekStart,
   shiftApprovalRequired, notificationDefaults), created atomically
   with every organization and backfilled by migration; exposed via
   `GET/PATCH /organizations/:orgId/settings` with two new permissions
   (`organization.settings.read/update` — 24 permissions total).
5. **Configurable founding** — `ALLOW_SELF_SERVICE_ORGANIZATIONS`
   (default `true`). When `false`: only SYSTEM-scope access can create
   organizations, with no founder membership (platform-provisioning
   mode). Covered by `test/founding-policy.e2e-spec.ts`.

The review's missing acceptance criterion is now covered end to end:
a user belonging to two hospitals with different roles gets different
permission evaluation per organization (PATCH succeeds in Hospital A,
403 in Hospital B) — plus union-of-roles evaluation within one
membership, settings isolation, and audit-trail assertions.

Deferred consciously (noted as follow-ups, not blockers): slug-based
organization resolution in URLs, and a `PermissionCache` abstraction
over Redis (premature for a single consumer).

Verification after the addendum: 120 unit + 53 e2e tests green;
`pnpm lint`, `pnpm format:check`, `pnpm typecheck`, `pnpm build` green
repo-wide.
