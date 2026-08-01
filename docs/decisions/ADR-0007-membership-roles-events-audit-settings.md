# ADR-0007: Multi-role memberships, domain events, audit trail, organization settings, configurable founding

- Status: accepted
- Date: 2026-08-01
- Amends: ADR-0006 (items 2, 6, 7)

## Context

The Sprint 3 review approved the multi-tenant foundation with five
pre-merge follow-ups, all structural rather than cosmetic:

1. `Membership → Role` must become `Membership ↔ MembershipRole ↔ Role`
   — real hospitals assign combined duties (a nurse who also audits
   read-only) that a single role cannot express without role
   multiplication.
2. An `AuditService` abstraction — compliance in healthcare requires a
   tamper-evident record of who changed what, where, when.
3. A `DomainEvent` abstraction with the initial business events —
   notifications, analytics and payroll integrations all need to react
   to business changes without services calling each other.
4. An `OrganizationSettings` entity — timezone/currency/week-start are
   scheduling concerns that will differ per hospital; reserving the
   entity now avoids a later bolt-on.
5. Self-service organization founding must be configurable — a sales-
   led deployment wants open founding; an enterprise deployment wants
   platform-provisioned tenants only.

## Decision

### 1. Memberships hold many roles

`MembershipRole` is a pure join (`membership_id`, `role_id`, unique per
pair, cascade on membership). A membership must have **at least one**
role — enforced at the API boundary (`@ArrayMinSize(1)`), not only in
the database, so violations surface as 400s rather than silent
permission loss.

- **Effective permissions = the union of all roles' permissions** (plus
  SYSTEM-scope roles, as before). The `OrganizationContextGuard`
  flat-maps over `membership.roles`; nothing downstream changes shape.
- **Role replacement is atomic and complete-set**:
  `PUT /organizations/:orgId/members/:membershipId/roles` with
  `{ roles: RoleKey[] }` replaces the whole set in one transaction —
  no add/remove drift, no partial states. The previous
  `PATCH …/role` endpoint is removed (pre-merge evolution, no clients
  to break).
- **Invitations still carry exactly one initial role** — the inviter
  picks a starting role; more can be added after acceptance. Re-inviting
  an expired/lapsed invitation resets its roles in the same transaction.
- **Safety invariants generalize**: the last-admin protection now also
  blocks _stripping_ the HOSPITAL_ADMIN role from the last ACTIVE admin
  membership (not only suspending/removing it); self role-changes stay
  forbidden; SYSTEM-scope roles remain unassignable inside an
  organization (uniform 422).

### 2. Domain events are the integration seam

Every business mutation publishes exactly one event **after it
commits**, through the `DomainEventBus` port
(`DOMAIN_EVENT_BUS` symbol). The initial catalog:

| Event                           | Published when                          |
| ------------------------------- | --------------------------------------- |
| `organization.created`          | Organization founded/provisioned        |
| `organization.updated`          | Profile changed (changed fields listed) |
| `organization.deactivated`      | Soft delete                             |
| `organization.settings_updated` | Settings changed                        |
| `member.invited`                | Invitation created/renewed              |
| `member.invitation_accepted`    | Membership activated via token          |
| `member.roles_changed`          | Role set replaced (added/removed diff)  |
| `member.deactivated`            | Membership suspended                    |
| `member.reactivated`            | Membership reactivated                  |
| `member.removed`                | Membership soft-deleted                 |

The envelope is canonical and transport-agnostic:
`{ name, occurredAt, actorId, organizationId, targetType, targetId,
metadata }`. **Payloads are PII-free by construction** — identifiers,
slugs, role keys and counts only; never e-mails, names or tokens.

The adapter is `EventEmitterDomainEventBus` on `@nestjs/event-emitter`
(EventEmitter2, in-process). `emitAsync` is awaited, so subscribers
complete before the HTTP response — the audit trail is consistent with
the request that caused it. Swapping to Kafka/RabbitMQ/EventBridge
later means replacing the adapter, not the services.

> Implementation note: EventEmitter2 does not fan out array-style
> `@OnEvent([...])` registrations at runtime (the subscription is
> stored but never matched). The audit subscriber therefore uses one
> stacked `@OnEvent` per event, guarded by a unit spec asserting the
> subscription surface equals the event catalog.

### 3. Audit subscribes to events instead of being called inline

The `AuditService` port (`AUDIT_SERVICE` symbol) has one implementation,
`PrismaAuditService`, writing append-only rows to `audit_events`:

`id · occurred_at · actor_id? · organization_id? · action ·
target_type · target_id · metadata (jsonb) · created_at`

- **No foreign keys, no updates, no deletes** — the trail survives
  tenant/user removal and is tamper-evident by design.
- **The event envelope IS the audit entry** — because events are
  PII-free by construction, the audit trail is PII-free by construction.
- **Subscribing beats inlining**: services never call audit directly;
  `AuditEventsListener` turns every domain event into a row. Business
  logic stays free of cross-cutting concerns, and a missed event is
  impossible for any operation that publishes one.
- **Durability contract**: an audit write failure is logged (with the
  full event, so nothing is silently lost) and swallowed — audit must
  never break a business operation.
- The port stays injectable for direct calls where no domain event
  exists (e.g. future security-telemetry events).

### 4. OrganizationSettings owns per-tenant behavior

`OrganizationSettings` is a 1:1 row (`organization_id` unique, cascade)
carrying `timezone` (moved off `Organization` — it configures
scheduling, not identity), `currency` (ISO 4217), `weekStart` (0–6),
`shiftApprovalRequired` and `notificationDefaults` (jsonb). Every
organization gets a settings row **in the same transaction** as its
creation (defaults `UTC / USD / 1 / false / {}`); the migration
backfills existing organizations preserving their timezone.

Endpoints: `GET/PATCH /organizations/:orgId/settings`, gated by two new
permissions — `organization.settings.read` (all organization roles) and
`organization.settings.update` (HOSPITAL_ADMIN only; PLATFORM_ADMIN
inherits the whole catalog). Timezone validation uses the IANA database
(via `Intl`), unknown values are 422.

### 5. Founding is a deployment decision

`ALLOW_SELF_SERVICE_ORGANIZATIONS` (default `true`, Zod-validated):

- **true** — unchanged Sprint 3 behavior: any authenticated user founds
  an organization and becomes its first HOSPITAL_ADMIN, atomically.
- **false** — platform-provisioning mode: `POST /organizations` requires
  SYSTEM-scope access (403 otherwise), creates the organization and its
  settings with **no founder membership**; the first administrator is
  invited afterwards. The `organization.create` permission remains
  reserved for a future dedicated provisioning role.

## Consequences

- Public contracts pluralize: `PublicMember.roles`, `MembershipSummary.
roles` are `RoleKey[]`; invitation payloads keep the singular `role`
  (exactly one initial role). The web members table edits role sets
  per row with an explicit save.
- Permission evaluation stays per-request and role-keyed in Redis;
  multi-role memberships change only the fan-in (union), not the cache
  key strategy.
- The audit table grows unbounded by design — partitioning/archival is
  an operations decision, not an application one.
- Deferred from the review, consciously: **slug-based organization
  resolution in URLs** (`/organizations/city-general/members`) — a
  routing/API-contract change better bundled with the public API
  revision; and a **`PermissionCache` abstraction over Redis** —
  worthwhile when a second cache consumer appears, premature for one.
  Both are noted in PR_SUMMARY as follow-ups.

## Alternatives considered

- **One event per state change emitted from repositories** — rejected:
  repositories must stay persistence-dumb; events are a business
  concept and belong to services.
- **Audit via database triggers** — rejected: invisible to the
  codebase, no actor context without session plumbing, untestable in
  the e2e harness.
- **Roles array as jsonb on Membership** — rejected: loses referential
  integrity and indexed "who holds role X" queries
  (`countActiveMembershipsWithRole` powers last-admin protection).
- **Feature flag per environment variable vs. database setting** —
  env var chosen: founding policy is a deployment-time decision, not a
  runtime toggle; Zod validation keeps it type-safe at boot.
