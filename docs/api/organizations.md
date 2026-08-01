# API — Organizations, Members, Invitations, Roles (v1)

All endpoints are prefixed `/api/v1` and return the shared envelope
(`{ success, data, meta }`). Every endpoint except
`GET /invitations/preview` (and `GET /health`) requires a Bearer access
token. Organization-targeted endpoints resolve the organization from
the route and validate membership — a uniform `403` is returned for
inaccessible (or nonexistent) organizations.

Clients select their working organization with the
`x-organization-id: <uuid>` header; without it the server uses the
caller's single (or earliest joined) active membership.

## Organizations

| Method | Path                             | Permission                     | Description                                            |
| ------ | -------------------------------- | ------------------------------ | ------------------------------------------------------ |
| POST   | `/organizations`                 | _(authenticated, see flag)_    | Found an organization; creator becomes HOSPITAL_ADMIN  |
| GET    | `/organizations`                 | _(authenticated)_              | The caller's organizations (org switcher)              |
| GET    | `/organizations?scope=all`       | SYSTEM access                  | Platform directory (paginated, `page/pageSize/search`) |
| GET    | `/organizations/:orgId`          | `organization.read`            | Organization details                                   |
| PATCH  | `/organizations/:orgId`          | `organization.update`          | Update details (slug immutable)                        |
| DELETE | `/organizations/:orgId`          | `organization.delete`          | Soft delete (platform only)                            |
| GET    | `/organizations/:orgId/settings` | `organization.settings.read`   | Organization settings (timezone, currency, …)          |
| PATCH  | `/organizations/:orgId/settings` | `organization.settings.update` | Update settings (partial body)                         |

`POST /organizations` body: `{ name, slug, registrationNumber?, email?,
phone?, address? }` — `slug` matches
`^[a-z0-9]+(-[a-z0-9]+)*$`; `409` on duplicate. Every organization is
created together with its settings row (defaults `UTC / USD /
weekStart 1 / approvals off`), atomically.

Founding is governed by `ALLOW_SELF_SERVICE_ORGANIZATIONS` (ADR-0007):
with the default `true` any authenticated user founds an organization
and becomes its first HOSPITAL_ADMIN; with `false` only SYSTEM-scope
access may create organizations (`403` otherwise) and **no founder
membership is created** — the first administrator is invited
afterwards (platform-provisioning mode).

Settings body (`PATCH`, all fields optional): `{ timezone?, currency?,
weekStart?, shiftApprovalRequired?, notificationDefaults? }` —
`timezone` must be a valid IANA name (`422` otherwise), `currency` a
3-letter ISO code (`^[A-Z]{3}$`), `weekStart` an integer `0–6`.

## Members

| Method | Path                                                     | Permission      | Description                                  |
| ------ | -------------------------------------------------------- | --------------- | -------------------------------------------- |
| POST   | `/organizations/:orgId/members/invitations`              | `member.invite` | Create invitation — token returned once      |
| GET    | `/organizations/:orgId/members`                          | `member.read`   | List members (`page/pageSize/status/search`) |
| PUT    | `/organizations/:orgId/members/:membershipId/roles`      | `role.assign`   | Replace the complete role set (≥ 1 role)     |
| PATCH  | `/organizations/:orgId/members/:membershipId/deactivate` | `member.update` | Suspend membership                           |
| PATCH  | `/organizations/:orgId/members/:membershipId/reactivate` | `member.update` | Reactivate membership                        |
| DELETE | `/organizations/:orgId/members/:membershipId`            | `member.remove` | Remove (soft delete)                         |

`PUT …/roles` body: `{ roles: RoleKey[] }` — the **complete** set,
applied atomically (ADR-0007). `400` on an empty set or duplicates;
`422` on unknown or SYSTEM-scope keys. A member's effective
permissions are the union of their roles' permissions.

Safety rules (enforced as `403`/`409`/`422`): no self role-change,
self-suspension or self-removal; the last ACTIVE Hospital Admin cannot
be suspended, removed, or stripped of the HOSPITAL_ADMIN role;
SYSTEM-scope roles are rejected.

Invite response (`201`, token visible exactly once):

```json
{
  "success": true,
  "data": {
    "membershipId": "…",
    "email": "nurse@example.com",
    "role": "HEALTHCARE_PROFESSIONAL",
    "expiresAt": "2026-08-03T14:00:00.000Z",
    "token": "<64 hex chars>",
    "acceptUrl": "https://app.example.com/accept-invitation?token=…"
  },
  "meta": { "…": "…" }
}
```

## Invitations

| Method | Path                          | Auth   | Description                                  |
| ------ | ----------------------------- | ------ | -------------------------------------------- |
| GET    | `/invitations/preview?token=` | public | Safe preview (org, role, email, expiry)      |
| POST   | `/invitations/accept`         | Bearer | Accept — session email must match the invite |

Errors: unknown token → `404` (uniform); already used → `409`;
expired → `410`; email mismatch → `403`. Acceptance activates the
membership and (for first-time users) the account, atomically.

## Roles & permissions catalog

| Method | Path                         | Permission  | Description                        |
| ------ | ---------------------------- | ----------- | ---------------------------------- |
| GET    | `/roles`                     | `role.read` | Roles with scope + permission keys |
| GET    | `/roles/:roleId/permissions` | `role.read` | Permission keys of one role        |
| GET    | `/permissions`               | `role.read` | Full permission catalog            |

## Users (unchanged surface, org-scoped)

| Method | Path         | Permission        | Description                                       |
| ------ | ------------ | ----------------- | ------------------------------------------------- |
| GET    | `/users/me`  | _(authenticated)_ | Profile + memberships + context roles/permissions |
| GET    | `/users`     | `user.read`       | Users of the active organization                  |
| GET    | `/users/:id` | `user.read`       | One user of the active organization               |
| PATCH  | `/users/:id` | `user.update`     | Update profile/status (not your own status)       |
