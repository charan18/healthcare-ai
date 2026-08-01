# API — Workforce Module (Sprint 4)

All endpoints are under `/api/v1`. Every response is wrapped in the standard
`ApiResponse` envelope: `{ success, data, meta?, error? }`. Timestamps are
UTC ISO-8601 strings. UUIDs are v4.

## Authentication & authorization

Every endpoint requires a valid bearer token (Auth0 RS256, verified per
request). Organization context is resolved by the `OrganizationContextGuard`
from the `:orgId` URL parameter or the `x-organization-id` header. Permission
codes are enforced by the `PermissionsGuard` — see
[permission-matrix.md](../rbac/permission-matrix.md).

---

## Catalog endpoints (org-free)

### Professions

#### `GET /professions`

Returns all active professions with their configuration and default credential/skill ids.

**Permission:** `profession.read`

**Response:**

```json
[
  {
    "id": "...",
    "key": "NURSE",
    "name": "Nurse",
    "description": null,
    "isActive": true,
    "configuration": {
      "professionId": "...",
      "requiresRegistration": true,
      "requiresVerification": true,
      "defaultShiftDuration": 480
    },
    "defaultCredentialIds": ["..."],
    "defaultSkillIds": ["..."],
    "createdAt": "...",
    "updatedAt": "..."
  }
]
```

#### `POST /professions`

Creates a profession and its configuration atomically in a transaction.

**Permission:** `profession.manage`

**Body:**

```json
{
  "key": "PHYSIOTHERAPIST",
  "name": "Physiotherapist",
  "description": "...",
  "requiresRegistration": true,
  "requiresVerification": true,
  "defaultShiftDuration": 480,
  "defaultCredentialIds": [],
  "defaultSkillIds": []
}
```

**Status:** 201 Created

#### `GET /professions/:id`

**Permission:** `profession.read`

#### `PATCH /professions/:id`

Updates profession and configuration; syncs default credentials/skills.
**Permission:** `profession.manage`

#### `DELETE /professions/:id`

Soft-deletes. **Permission:** `profession.manage`

---

### Registration Authorities

#### `GET /registration-authorities`

**Permission:** `profession.read`

#### `POST /registration-authorities`

**Permission:** `profession.manage`
**Body:** `{ key, name, countryCode?, description? }`

#### `PATCH /registration-authorities/:id`

**Permission:** `profession.manage`

#### `DELETE /registration-authorities/:id`

**Permission:** `profession.manage`

---

### Specialties

`GET /specialties` (`specialty.read`), `POST /specialties` (`specialty.manage`),
`PATCH /specialties/:id` (`specialty.manage`), `DELETE /specialties/:id` (`specialty.manage`)

---

### Credentials

`GET /credentials` (`credential.read`), `POST /credentials` (`credential.manage`),
`PATCH /credentials/:id` (`credential.manage`), `DELETE /credentials/:id` (`credential.manage`)

---

### Skills

`GET /skills` (`skill.read`), `POST /skills` (`skill.manage`),
`PATCH /skills/:id` (`skill.manage`), `DELETE /skills/:id` (`skill.manage`)

---

## Professional profile endpoints

All routes are under `/organizations/:orgId/professionals`. The `:orgId` is
consumed by the `OrganizationContextGuard`; it is not re-used in query filters
in service code.

### `POST /organizations/:orgId/professionals`

Creates a healthcare professional profile for a user in the organization.
One profile per user per organization is enforced (unique constraint + pre-check).

**Permission:** `workforce.create`

**Body:**

```json
{
  "userId": "<uuid>",
  "professionId": "<uuid>",
  "specialtyId": "<uuid>",
  "employmentType": "FULL_TIME",
  "experienceYears": 5,
  "bio": "...",
  "profilePhoto": "..."
}
```

**Employment types:** `FULL_TIME | PART_TIME | CONTRACT | LOCUM | TEMPORARY`

**Status:** 201 Created — returns `PublicHealthcareProfessional`

**Errors:**

- 409 Conflict — duplicate profile for `(userId, organizationId)`
- 403 Forbidden — caller lacks `workforce.create`

---

### `GET /organizations/:orgId/professionals`

Paginated, filterable search.

**Permission:** `workforce.read`

**Query parameters:**

| Parameter            | Type    | Description                                                   |
| -------------------- | ------- | ------------------------------------------------------------- |
| `page`               | integer | Default 1                                                     |
| `pageSize`           | integer | Default 20, max 100                                           |
| `search`             | string  | Full-text on first name, last name, email                     |
| `professionId`       | UUID    | Filter by profession                                          |
| `specialtyId`        | UUID    | Filter by specialty                                           |
| `employmentType`     | enum    |                                                               |
| `verificationStatus` | enum    | `DRAFT\|SUBMITTED\|UNDER_REVIEW\|VERIFIED\|REJECTED\|EXPIRED` |
| `registrationStatus` | enum    | Filters by any registration with this status                  |
| `availabilityStatus` | enum    | `AVAILABLE\|UNAVAILABLE\|BUSY\|ON_LEAVE`                      |
| `status`             | enum    | `ACTIVE\|INACTIVE\|SUSPENDED`                                 |
| `minExperienceYears` | integer |                                                               |
| `maxExperienceYears` | integer |                                                               |
| `skillIds`           | UUID[]  | AND filter — must have all listed skills                      |

**Response:**

```json
{
  "items": [...],
  "total": 45,
  "page": 2,
  "pageSize": 20,
  "totalPages": 3
}
```

---

### `GET /organizations/:orgId/professionals/:id`

Full profile detail including nested registrations, credentials, skills,
documents and availability.

**Permission:** `workforce.read`

**Response:** `PublicHealthcareProfessionalDetail`

---

### `PATCH /organizations/:orgId/professionals/:id`

Updates a professional profile.

**Permission:** `workforce.self`

The `workforce.self` permission is required to reach this endpoint. Within the
handler, the `workforce.update` permission additionally grants the ability to
update **any** professional's profile; without it, the caller can only update
their own (where `userId === currentUser.id`).

**Body (all optional):**

```json
{
  "professionId": "...",
  "specialtyId": "...",
  "employmentType": "PART_TIME",
  "experienceYears": 7,
  "bio": "...",
  "profilePhoto": "...",
  "status": "ACTIVE"
}
```

---

### `DELETE /organizations/:orgId/professionals/:id`

Soft-deletes the profile and publishes `healthcare_professional.deleted`.

**Permission:** `workforce.delete`

---

## Registration endpoints

Nested under `/organizations/:orgId/professionals/:professionalId/registrations`.

### `POST …/registrations`

**Permission:** `workforce.self` (self-service) or `workforce.update` (any).

**Body:** `{ authorityId, registrationNumber, issueDate, expiryDate? }`

**Errors:**

- 409 — duplicate `(authorityId, registrationNumber)` combination
- 403 — caller does not own this profile and lacks `workforce.update`

### `GET …/registrations`

**Permission:** `workforce.read`

### `GET …/registrations/:id`

**Permission:** `workforce.read`

### `PATCH …/registrations/:id`

**Permission:** `workforce.self` / `workforce.update`

### `POST …/registrations/:id/approve`

Moves the registration to `VERIFIED`. Rejects with 422 if `expiryDate` is
in the past.

**Permission:** `workforce.verify`

### `POST …/registrations/:id/reject`

Moves the registration to `REJECTED`.

**Permission:** `workforce.verify`

**Body:** `{ reason?: string }`

### `DELETE …/registrations/:id` (204 No Content)

**Permission:** `workforce.self` / `workforce.update`

---

## Verification endpoints

Nested under `/organizations/:orgId/professionals/:professionalId/verification`.

### State machine

```
DRAFT ──(submit)──► SUBMITTED ──(approve)──► VERIFIED
REJECTED ──(submit)──► SUBMITTED ──(reject)──► REJECTED
```

### `POST …/verification/submit`

**Permission:** `workforce.self`

Transitions `DRAFT` or `REJECTED` → `SUBMITTED`. Returns 422 if the current
status is `SUBMITTED`, `UNDER_REVIEW`, `VERIFIED`, or `EXPIRED`.

Self-only enforcement: without `workforce.verify` or `workforce.update`, the
caller may only submit their own profile (`userId === currentUser.id`).

### `POST …/verification/approve`

**Permission:** `workforce.verify`

Transitions `SUBMITTED` or `UNDER_REVIEW` → `VERIFIED`.

### `POST …/verification/reject`

**Permission:** `workforce.verify`

Transitions `SUBMITTED` or `UNDER_REVIEW` → `REJECTED`.

**Body:** `{ reason: string }`

---

## Professional credentials

`POST /organizations/:orgId/professionals/:profId/credentials` (`workforce.self`)
`GET /organizations/:orgId/professionals/:profId/credentials` (`workforce.read`)
`DELETE /organizations/:orgId/professionals/:profId/credentials/:id` (`workforce.self`)

---

## Professional skills

Same pattern as credentials:
`POST`, `GET`, `DELETE` under `/organizations/:orgId/professionals/:profId/skills`.

---

## Documents

`POST /organizations/:orgId/professionals/:profId/documents` (`workforce.self`)
`GET /organizations/:orgId/professionals/:profId/documents` (`workforce.read`)
`DELETE /organizations/:orgId/professionals/:profId/documents/:id` (`workforce.self`)

Documents are uploaded as `multipart/form-data`. The `StorageProvider` stores
the bytes; the API stores only metadata.

---

## Availability

### `GET /organizations/:orgId/professionals/:profId/availability`

**Permission:** `workforce.read`

Returns `PublicAvailability | null`.

### `PUT /organizations/:orgId/professionals/:profId/availability`

**Permission:** `workforce.self`

Upserts the availability record. Self-only enforcement: without `workforce.update`,
only the profile owner may call this endpoint.

**Body:**

```json
{
  "status": "AVAILABLE",
  "preferredShift": "DAY",
  "preferredDays": [1, 2, 3, 4, 5],
  "maximumWeeklyHours": 40,
  "minimumNoticeHours": 24,
  "notes": "..."
}
```

**Status:** 200 OK — returns `PublicAvailability`

---

## Sequence diagrams

### Create healthcare professional

```mermaid
sequenceDiagram
    participant C as Client
    participant G as GuardChain
    participant Ctrl as ProfessionalsController
    participant Svc as ProfessionalsService
    participant Repo as ProfessionalsRepository
    participant Bus as DomainEventBus

    C->>G: POST /organizations/:orgId/professionals (Bearer)
    G->>G: JwtAuthGuard → resolve user
    G->>G: OrganizationContextGuard → resolve org + permissions
    G->>G: PermissionsGuard (workforce.create)
    G->>Ctrl: create(currentUser, context, dto)
    Ctrl->>Svc: create(organizationId, dto, actorId)
    Svc->>Repo: findByUserAndOrg(userId, organizationId)
    alt already exists
        Repo-->>Svc: existing
        Svc-->>C: 409 ConflictException
    else
        Repo-->>Svc: null
        Svc->>Repo: create(data)
        Repo-->>Svc: healthcare_professional row
        Svc->>Bus: publish(HEALTHCARE_PROFESSIONAL_CREATED)
        Svc->>Repo: findById(id, organizationId) [with full include]
        Repo-->>Svc: ProfessionalWithRelations
        Svc-->>C: 201 PublicHealthcareProfessional
    end
```

### Verification flow

```mermaid
sequenceDiagram
    participant HCP as Healthcare Professional
    participant Admin as Hospital Admin
    participant VSvc as VerificationService
    participant Repo as ProfessionalsRepository
    participant Bus as DomainEventBus

    HCP->>VSvc: submit(professionalId, orgId, actorId, false)
    VSvc->>Repo: findById(professionalId, orgId)
    Repo-->>VSvc: professional {verificationStatus: "DRAFT"}
    VSvc->>Repo: update(professionalId, {verificationStatus: "SUBMITTED"})
    VSvc->>Bus: publish(VERIFICATION_SUBMITTED)
    VSvc-->>HCP: PublicHealthcareProfessionalDetail {verificationStatus: "SUBMITTED"}

    Admin->>VSvc: approve(professionalId, orgId, adminId)
    VSvc->>Repo: findById(professionalId, orgId)
    Repo-->>VSvc: professional {verificationStatus: "SUBMITTED"}
    VSvc->>Repo: update(professionalId, {verificationStatus: "VERIFIED"})
    VSvc->>Bus: publish(VERIFICATION_APPROVED)
    VSvc-->>Admin: PublicHealthcareProfessionalDetail {verificationStatus: "VERIFIED"}
```

### Registration verify

```mermaid
sequenceDiagram
    participant Admin as Hospital Admin
    participant RSvc as RegistrationsService
    participant RRepo as RegistrationsRepository
    participant PRepo as ProfessionalsRepository
    participant Bus as DomainEventBus

    Admin->>RSvc: verify(regId, profId, orgId, "approve", actorId)
    RSvc->>PRepo: findById(profId, orgId)
    PRepo-->>RSvc: professional (exists check)
    RSvc->>RRepo: findById(regId, profId)
    RRepo-->>RSvc: registration {expiryDate: future}
    alt expiryDate in the past
        RSvc-->>Admin: 422 UnprocessableEntityException
    else
        RSvc->>RRepo: update(regId, {verificationStatus: "VERIFIED", verifiedAt, verifiedBy})
        RSvc->>Bus: publish(REGISTRATION_VERIFIED, {action: "approved"})
        RSvc-->>Admin: PublicRegistration {verificationStatus: "VERIFIED"}
    end
```
