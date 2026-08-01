# API Overview

Base URL (local): `http://localhost:4000/api`
Versioned: `/api/v1/…` (URI versioning — see ADR-0003).

## Authentication

Bearer access tokens issued by Auth0 (`Authorization: Bearer <token>`).
The API verifies RS256 signatures against the tenant JWKS endpoint and
validates issuer, audience and expiry (ADR-0005). It never issues,
refreshes or stores tokens — the full token lifecycle belongs to the
identity provider, so the contract stays identical for web and React
Native clients.

Clients obtain tokens from Auth0 (Universal Login + PKCE for web, the
native Auth0 SDK for mobile). See
[docs/architecture/authentication.md](../architecture/authentication.md).

There are intentionally **no `/auth/*` endpoints**: no login, logout,
refresh or password endpoints exist in this API.

## Endpoints

### Health

| Method | Path             | Auth | Description               |
| ------ | ---------------- | ---- | ------------------------- |
| GET    | `/api/v1/health` | none | Database + Redis liveness |

### Users

| Method | Path                | Auth + permission | Description                                                     |
| ------ | ------------------- | ----------------- | --------------------------------------------------------------- |
| GET    | `/api/v1/users/me`  | bearer            | Own profile + memberships + context roles/permissions           |
| GET    | `/api/v1/users`     | `user.read`       | Users of the active organization (`page`, `pageSize`, `search`) |
| GET    | `/api/v1/users/:id` | `user.read`       | One user (organization-scoped)                                  |
| PATCH  | `/api/v1/users/:id` | `user.update`     | Update profile/status (self-status changes rejected)            |

### Organizations, members, invitations, roles

See [organizations.md](organizations.md) for the full reference:
organization CRUD (`/api/v1/organizations`), member administration
(`/api/v1/organizations/:orgId/members`), the invitation flow
(`/api/v1/invitations/preview` public, `/api/v1/invitations/accept`)
and the role/permission catalogs (`/api/v1/roles`,
`/api/v1/permissions`). Clients select their working organization with
the `x-organization-id` header — a selector, always re-validated
against memberships server-side.

### Identity resolution on every authenticated request

Every bearer request passes through the identity pipeline before any
endpoint logic runs:

1. **Verify** — signature (JWKS), issuer, audience, expiry.
2. **Resolve** — match `auth0UserId`; else link a pre-provisioned
   account by verified email; else auto-provision (only when enabled
   and an `organization_slug` claim is present); else `403`.
3. **Resolve organization context** — validated memberships → the
   active organization (`:orgId` parameter, `x-organization-id`
   header, or single/earliest membership). Inaccessible targets get a
   uniform `403` (ADR-0006).
4. **Authorize** — permissions come from the context (active
   membership role ∪ SYSTEM-scope roles), never from the token.

### Example — authenticated request

```bash
curl http://localhost:4000/api/v1/users/me \
  -H "Authorization: Bearer <auth0-access-token>"
```

```json
{
  "success": true,
  "data": {
    "id": "…",
    "email": "admin@citygeneral.example",
    "memberships": [
      {
        "organizationSlug": "city-general-hospital",
        "role": "HOSPITAL_ADMIN",
        "status": "ACTIVE"
      }
    ],
    "roles": ["HOSPITAL_ADMIN"],
    "permissions": ["user.read", "shift.create", "…"]
  },
  "meta": { "timestamp": "…", "requestId": "…", "version": "v1" }
}
```

Typical identity failures:

| Status | `error.code`   | Cause                                                                        |
| ------ | -------------- | ---------------------------------------------------------------------------- |
| 401    | `UNAUTHORIZED` | Missing/expired/invalid token, unverified email on linking, inactive account |
| 403    | `FORBIDDEN`    | Identity valid but no account provisioned (and auto-provision off)           |

## Conventions

- **Envelope**: every response uses the shared envelope (see
  `packages/types/src/api.ts`). Failures include `error.code` — branch
  on codes, never on message text.
- **Error codes**: `VALIDATION_ERROR` (400, with per-field `details`),
  `UNAUTHORIZED` (401), `FORBIDDEN` (403, missing permission),
  `NOT_FOUND` (404), `RATE_LIMITED` (429), `INTERNAL_ERROR` (500).
- **Correlation**: send `x-request-id` to propagate an id; one is
  generated otherwise and echoed in the response and `meta.requestId`.
- **Pagination**: list endpoints accept `page` / `pageSize` and return
  the `Paginated<T>` shape.
- OpenAPI (Swagger) generation is scheduled for Sprint 9 hardening;
  until then this document is the authoritative reference.
