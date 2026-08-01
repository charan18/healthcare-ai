# Multi-Tenancy Architecture (ADR-0006, ADR-0007)

One user can belong to many organizations, holding one or more roles
in each (ADR-0007). Tenancy is entirely in-app: Auth0 authenticates and
never sees organizations, memberships or roles.

## Request pipeline

```
HTTP request
   │
   ▼
ThrottlerGuard            rate limiting
   │
   ▼
JwtAuthGuard              RS256/JWKS verify → IdentitySync → request.currentUser = { id, email }
   │
   ▼
OrganizationContextGuard  memberships → request.organizationContext
   │                      (validated against the database — never trusted from the client)
   ▼
PermissionsGuard          @RequirePermissions ↔ context.permissions
   │
   ▼
RolesGuard                @Roles ↔ context.roles (exceptional routes only)
   │
   ▼
Controller                @CurrentUser / @CurrentOrganization → service → repository
```

## Context resolution

```
                 ┌─────────────────────────────┐
                 │ authenticated request       │
                 └──────────────┬──────────────┘
                                ▼
                 load memberships (ACTIVE/SUSPENDED,
                 org ACTIVE, not deleted)
                                ▼
        ┌───────────────────────────────────────────────┐
        │ target = :orgId param ?? x-organization-id    │
        │ (both present + different → 403 for members)  │
        └───────────────────────┬───────────────────────┘
                                ▼
              ┌─────────────────┴──────────────────┐
        target present                       no target
              │                                    │
   member of target?                 single/earliest ACTIVE
    ┌────┴────┬───────────┐          membership, else null
  yes        no      suspended?
    │          │      (→ 403)
 context   SYSTEM access? ── no ──▶ 403 (uniform,
    │          │                    non-disclosing)
    │         yes
    │          ▼
    │   org exists? ── no ──▶ 404
    │         yes
    │          ▼
    │   system context (membershipId: null)
    ▼
membership context
```

`CurrentOrganization` carries `organizationId/slug/name`,
`membershipId` (null for system contexts), `roles`, `permissions` and
`hasSystemAccess`. `roles` is the union of role keys across the active
membership's `MembershipRole` rows (plus SYSTEM-scope roles);
`permissions` is the union of those roles' permissions — a multi-role
membership therefore grants the sum of its roles, never an
intersection. Controllers receive it via `@CurrentOrganization()`
(403 when absent) or `@CurrentOrganization({ optional: true })` (null).

## Sequence — organization-scoped request

```mermaid
sequenceDiagram
    participant C as Client (web/mobile)
    participant A as API guard chain
    participant DB as PostgreSQL

    C->>A: GET /api/v1/organizations/:orgId/members<br/>Authorization: Bearer AT
    A->>A: JwtAuthGuard — verify RS256 (JWKS), sync identity
    A->>DB: memberships for currentUser (incl. org + roles + permissions)
    A->>A: validate :orgId against memberships<br/>→ organizationContext
    A->>A: PermissionsGuard — member.read ∈ context.permissions?
    A->>DB: members of context.organizationId
    A-->>C: 200 { success, data: Paginated<PublicMember> }
```

## Sequence — invitation lifecycle (no e-mail)

```mermaid
sequenceDiagram
    participant H as Hospital Admin
    participant API
    participant DB
    participant N as New Nurse

    H->>API: POST /organizations/:orgId/members/invitations<br/>{ email, role }
    API->>DB: find-or-create invited user; create INVITED membership<br/>SHA-256(token) + expiry
    API-->>H: 201 { token, acceptUrl } — shown once
    H-->>N: share acceptUrl out-of-band
    N->>API: GET /invitations/preview?token=… (public)
    API-->>N: { organizationName, role, email, expiresAt }
    N->>N: sign in via Auth0 (email matches invitation)
    N->>API: POST /invitations/accept { token }
    API->>DB: membership → ACTIVE, account → ACTIVE (atomic)
    API-->>N: 200 { organizationId, role }
    N->>API: subsequent requests carry context of the new org
```

## Isolation rules (summary)

- Handlers never read organization ids from client input — only from
  the resolved context.
- A uniform 403 covers non-member, suspended, deleted and nonexistent
  targets alike; existence is never disclosed.
- `INVITED` memberships grant nothing until accepted; `SUSPENDED`
  memberships and suspended/deleted organizations yield no context.
- SYSTEM-scope access comes from `Role.scope` data — there is no
  hardcoded admin check anywhere in the codebase.
- The org switcher (`x-organization-id`) is a selector, not a
  credential: forging it produces 403s, nothing else.

## Domain events & audit trail (ADR-0007)

Every business mutation publishes exactly one PII-free domain event
after commit (`DomainEventBus` port; in-process EventEmitter2 adapter,
broker-swappable). The `AuditEventsListener` subscribes to the full
catalog and writes each event as an append-only `audit_events` row via
the `AuditService` port — the event envelope IS the audit entry, so
the trail contains identifiers, slugs and role keys only, never
e-mails, names or tokens. Audit failures are logged and swallowed:
audit must never break a business operation.

```
service ──commit──▶ publish(event) ──▶ DomainEventBus
                                          │
                                          ▼
                                  AuditEventsListener
                                          │
                                          ▼
                              audit_events (append-only)
```
