# Domain Model

This document synthesizes the identity/organization schema
([docs/database/identity-schema.md](../database/identity-schema.md)) and the
workforce schema ([docs/database/workforce-schema.md](../database/workforce-schema.md))
into a single domain view.

---

## Core aggregates

### Organization (tenant boundary)

An `Organization` represents one hospital or healthcare facility — the
fundamental tenancy unit. Every piece of data in the platform is scoped to
an organization.

```
Organization
├── id (uuid)
├── name, slug (unique, permanent identifier)
├── registrationNumber, email, phone, address
├── status (ACTIVE | SUSPENDED | DELETED)
├── OrganizationSettings (1:1, created with org)
│   ├── timezone, currency (ISO 4217)
│   ├── weekStart (0–6)
│   ├── shiftApprovalRequired
│   └── notificationDefaults (jsonb)
└── Memberships[] → Users
```

**Invariants:**

- `slug` is immutable once set.
- `OrganizationSettings` is always created in the same transaction as the
  organization and cascades on delete.
- The last `ACTIVE` `HOSPITAL_ADMIN` membership cannot be suspended, removed
  or stripped of the `HOSPITAL_ADMIN` role (last-admin protection).

---

### User (global identity)

A `User` represents a person. Users are globally unique by email.
Authentication is Auth0's domain; the `User` record holds only the external
reference (`auth0UserId`) and a platform-owned profile.

```
User
├── id (uuid)
├── auth0UserId (unique, nullable until first login)
├── email (globally unique)
├── firstName, lastName, phone, avatarUrl
└── status (ACTIVE | INACTIVE | SUSPENDED)
```

**Invariants:**

- `email` is the account linking key: a verified Auth0 email links to the
  pre-provisioned user record on first login.
- `auth0UserId` is set once and never changed.
- No password, no refresh token, no reset token — all credential material
  belongs to Auth0.

---

### Membership (authorization pivot)

A `Membership` connects one `User` to one `Organization`. It is the
authorization boundary: permissions are resolved from the membership's roles
per request.

```
Membership
├── id (uuid)
├── userId → User
├── organizationId → Organization
├── status (INVITED | ACTIVE | SUSPENDED)
├── joinedAt, invitedBy
├── invitationTokenHash (SHA-256, unique), invitationExpiresAt
└── MembershipRoles[] → Roles
```

**Invariants:**

- `(userId, organizationId)` is unique — one membership per user per org.
- A membership holds **one or more** roles (enforced at the API boundary).
- An `INVITED` membership can authenticate (to accept the invitation) but
  cannot access organization resources.
- Invitation token is stored SHA-256 hashed, returned to the inviter exactly
  once, single-use, expires at `invitationExpiresAt`.

---

### Role + Permission (authorization catalog)

```
Role
├── id (uuid)
├── key (PLATFORM_ADMIN | HOSPITAL_ADMIN | SCHEDULER | DEPARTMENT_MANAGER |
│       HEALTHCARE_PROFESSIONAL | READ_ONLY)
├── name, scope (SYSTEM | ORGANIZATION)
└── RolePermissions[] → Permissions

Permission
├── key (domain.action, e.g. "workforce.create")
└── description
```

**Invariants:**

- `SYSTEM`-scope roles (`PLATFORM_ADMIN`) cannot be assigned via organization
  invitations or member role assignment.
- `PLATFORM_ADMIN` automatically receives the entire permission catalog on
  each seed — no manual grants.
- Guards check permission codes, never role name strings.

---

### AuditEvent (append-only trail)

```
AuditEvent
├── id (uuid)
├── occurredAt, createdAt
├── actorId? (UUID, no FK — survives user deletion)
├── organizationId? (UUID, no FK)
├── action (domain event name)
├── targetType, targetId
└── metadata (jsonb, PII-free)
```

**Invariants:**

- No foreign keys — the audit trail must survive tenant and user removal.
- No updates, no soft-deletes — append-only forever.
- Written by `AuditEventsListener` subscribing to all domain events.

---

### HealthcareProfessional (workforce aggregate)

```
HealthcareProfessional
├── id (uuid)
├── userId → User
├── organizationId → Organization
├── professionId → Profession
├── specialtyId? → Specialty
├── employmentType (FULL_TIME | PART_TIME | CONTRACT | LOCUM | TEMPORARY)
├── experienceYears, bio, profilePhoto
├── verificationStatus (DRAFT | SUBMITTED | UNDER_REVIEW | VERIFIED | REJECTED | EXPIRED)
├── status (ACTIVE | INACTIVE | SUSPENDED)
│
├── ProfessionalRegistrations[]
│   └── registrationNumber, authority, issueDate, expiryDate, verificationStatus
├── ProfessionalCredentials[]
│   └── → Credential, issuedAt, expiresAt, verificationStatus
├── ProfessionalSkills[]
│   └── → Skill
├── Documents[]
│   └── documentType, storageKey, mimeType, sizeBytes
└── Availability (1:1)
    └── status, preferredShift, preferredDays, maxWeeklyHours, minNoticeHours
```

**Unique constraint:** `(userId, organizationId)` — one profile per user per org.

**Verification state machine:**

```
DRAFT ──────────────────────────► SUBMITTED
 ▲                        (workforce.self | .update | .verify)
 │
 └─── re-submit ──── REJECTED ◄── SUBMITTED / UNDER_REVIEW
                                          │
                               workforce.verify
                                          │
                              ┌───────────┴──────────┐
                           VERIFIED              REJECTED
```

---

### Profession (data-driven configuration — ADR-0008)

```
Profession
├── id, key (NURSE | DOCTOR | PHYSIOTHERAPIST | …), name, isActive
└── ProfessionConfiguration (1:1)
    ├── requiresRegistration (boolean)
    ├── requiresVerification (boolean)
    ├── defaultShiftDuration (minutes)
    ├── ProfessionDefaultCredentials[] → Credential
    └── ProfessionDefaultSkills[] → Skill
```

Adding a new profession (e.g. Radiographer) requires only a seed record — no
schema change, no code change, no deployment.

---

## Full entity relationship summary

```
Organization ─────────────────────────── OrganizationSettings (1:1)
     │
     └──< Membership >── User
               │
               └──< MembershipRole >── Role ──< RolePermission >── Permission
                                          │
                                   (scope: SYSTEM|ORG)

Organization ─────────────────────────── HealthcareProfessional ── Profession
                                                   │                    │
                                                   │              ProfessionConfiguration
                                                   │
                              ┌────────────────────┼──────────────────────┐
                              │                    │                      │
                  ProfessionalRegistration  ProfessionalCredential  ProfessionalSkill
                              │                    │                      │
                  RegistrationAuthority         Credential              Skill
                              │
                          Document
                          Availability (1:1)

AuditEvent (append-only, no FKs — survives deletion of any entity above)
```

---

## Cross-cutting concerns

### Soft deletes

All entities except `AuditEvent` use soft deletes (`deletedAt` timestamp).
Active-record queries always include `WHERE deleted_at IS NULL`. Only
explicit archive/history queries return soft-deleted rows.

### Audit columns

Every table (except `AuditEvent`) carries `created_at`, `updated_at`,
`created_by` (actor UUID), `updated_by` (actor UUID).

### Tenant scoping

Every organization-scoped entity carries `organization_id` with an index.
Repository methods always receive `organizationId` from the server-validated
context — never from client input.

### Domain events

Every mutation across all aggregates publishes exactly one domain event via
`DomainEventBus`. See [docs/architecture/events.md](events.md) for the full
catalog.
