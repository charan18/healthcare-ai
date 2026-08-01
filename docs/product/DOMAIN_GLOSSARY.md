# Domain Glossary

Authoritative definitions for terms used in the codebase, documentation and
product discussions. Use these terms consistently — do not invent synonyms.

---

## Core entities

### Organization

A hospital or healthcare facility — the fundamental tenancy unit. Every piece
of data is scoped to an organization. Previously called `Tenant` (renamed in
Sprint 3). Identified permanently by its `slug`.

### User

A person registered on the platform, globally unique by email. Authentication
is Auth0's domain; the `User` record holds only the external identity reference
(`auth0UserId`) and a platform-owned profile. A user can belong to many
organizations via Memberships.

### Membership

The authorization pivot connecting a `User` to an `Organization`. One
membership per user per organization (unique constraint). A membership holds
one or more Roles. Status: `INVITED | ACTIVE | SUSPENDED`.

### Healthcare Professional

An org-scoped workforce profile connecting a `User` to a `Profession` within
an `Organization`. One profile per user per org. Distinct from `User` — a user
can have professional profiles in multiple organizations.

### Profession

A healthcare job type: NURSE, DOCTOR, PHYSIOTHERAPIST, RADIOGRAPHER, etc.
Professions are **data, not code** (ADR-0008). Each profession has a
`ProfessionConfiguration` with rules (requiresRegistration,
requiresVerification, defaultShiftDuration).

### Specialty

A clinical specialty within a profession: CRITICAL_CARE, ONCOLOGY, PAEDIATRICS,
etc. Not foreign-keyed to profession today (a specialty may span professions).

### Registration

A professional's registration with a regulatory authority (NMC number for
nurses, GMC number for doctors, HCPC number for allied health professionals).
Unique registration number per authority, platform-wide.

### Registration Authority

An issuing body for professional registrations: NMC (Nursing and Midwifery
Council), GMC (General Medical Council), HCPC (Health and Care Professions
Council), etc.

### Credential

A qualification, certification or training course: ACLS, BLS, PALS, CPR,
infection control, etc. Part of the platform's credential catalog.

### Skill

A practical clinical skill: IV cannulation, phlebotomy, tracheostomy care,
etc. Part of the platform's skill catalog.

### Document

A file uploaded to support a professional's profile or credential claim.
Only metadata is stored in the database; content lives in the StorageProvider.

### Availability

A professional's declared availability: status (AVAILABLE | UNAVAILABLE |
BUSY | ON_LEAVE), preferred shift type, preferred days, weekly hours and
minimum notice. 1:1 per professional.

---

## Authorization terms

### Role

A named collection of permissions with a stable `key` and a `scope`. Roles are
seeded data — they do not exist in application code. Six roles:
`PLATFORM_ADMIN`, `HOSPITAL_ADMIN`, `SCHEDULER`, `DEPARTMENT_MANAGER`,
`HEALTHCARE_PROFESSIONAL`, `READ_ONLY`.

### Permission

A specific capability code in `domain.action` format (e.g. `workforce.create`).
Guards check permissions, never role names. The platform has 44 permissions as
of Sprint 4.

### SYSTEM scope

A Role scope meaning the role grants cross-organization access. Only
`PLATFORM_ADMIN` has this scope. SYSTEM-scope roles cannot be assigned via
org-level invitations.

### ORGANIZATION scope

A Role scope meaning the role's permissions apply only within the organization
context. All non-platform roles are ORGANIZATION scope.

### Organization Context

The resolved organization for the current request, determined by the
`OrganizationContextGuard` from `:orgId` param or `x-organization-id` header,
validated against the authenticated user's memberships.

---

## Workflow terms

### Verification (workflow)

The formal review process for a Healthcare Professional's profile.
State machine: `DRAFT → SUBMITTED → UNDER_REVIEW → VERIFIED | REJECTED`.
Initiated by the professional; reviewed by someone with `workforce.verify`.

### Verification Status

The state of a professional's verification: `DRAFT`, `SUBMITTED`,
`UNDER_REVIEW`, `VERIFIED`, `REJECTED`, `EXPIRED`.

### Invitation

A mechanism to add a user to an organization. An invitation is a `Membership`
in `INVITED` status with a single-use token (SHA-256 hashed, expiry-enforced).
Accepted via the `/accept-invitation` flow, which links the Auth0 identity.

### Self-service founding

Any authenticated user can create an organization and become its first
Hospital Admin, unless `ALLOW_SELF_SERVICE_ORGANIZATIONS=false` (in which
case only PLATFORM_ADMIN can provision organizations).

---

## Technical terms

### Modular Monolith

One NestJS application organized as strictly bounded feature modules. All
modules share one database and one deployment unit. Modules communicate via
domain events, not direct imports (ADR-0001).

### Domain Event

A PII-free notification published after a business mutation commits. Events
feed the audit trail and future integrations. Transport is interchangeable
(EventEmitter2 today, Kafka/RabbitMQ/EventBridge tomorrow). See
`apps/api/src/common/events/domain-events.ts`.

### Provider Token

A NestJS injection token used to bind infrastructure adapters (Redis, storage,
identity) behind interfaces. Services depend on the token, not the concrete
class, making adapters swappable.

### Soft Delete

Records are never physically deleted in normal operations. A `deleted_at`
timestamp marks deletion; all queries filter `deleted_at IS NULL`. Physical
deletion is reserved for data erasure on request (DPDPA compliance).

### Audit Event

An append-only record in `audit_events`. Written by the `AuditEventsListener`
for every domain event. Has no foreign keys (survives entity deletion). PII-free.

### PKCE

Proof Key for Code Exchange — the OAuth 2.0 extension used by the web and
mobile Auth0 flows to prevent authorization code interception.

### JWKS

JSON Web Key Set — the public key endpoint at
`https://<auth0-tenant>/.well-known/jwks.json` used to verify RS256 JWT
signatures without sharing a private key.

---

## Abbreviations

| Abbreviation | Meaning                                             |
| ------------ | --------------------------------------------------- |
| HCP          | Healthcare Professional                             |
| NMC          | Nursing and Midwifery Council                       |
| GMC          | General Medical Council                             |
| HCPC         | Health and Care Professions Council                 |
| RBAC         | Role-Based Access Control                           |
| IAM          | Identity and Access Management                      |
| ADR          | Architecture Decision Record                        |
| DDD          | Domain-Driven Design                                |
| PII          | Personally Identifiable Information                 |
| DPDPA        | Digital Personal Data Protection Act (India)        |
| MVP          | Minimum Viable Product                              |
| BullMQ       | Bull Message Queue (Redis-backed job queue library) |
| JWKS         | JSON Web Key Set                                    |
| PKCE         | Proof Key for Code Exchange                         |
