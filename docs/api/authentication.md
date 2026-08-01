# API Authentication Reference

The platform API uses Auth0-issued Bearer tokens exclusively. There are **no**
`/auth/*` endpoints — no login, logout, refresh or password endpoints exist in
this API.

---

## Obtaining a token

### Web clients

The Next.js web app uses the Auth0 SDK. Tokens are obtained transparently
via the session and exposed at `GET /auth/access-token` (a Next.js route,
not an API route).

```typescript
// In apps/web — the api-client handles this automatically
const { accessToken } = await fetch("/auth/access-token").then((r) => r.json());
```

### Mobile clients (future)

Use `react-native-auth0` with the same `AUTH0_AUDIENCE`. The API contract
is identical — Bearer RS256 tokens, same validation logic.

### Testing / integration clients

Use the Auth0 Machine-to-Machine flow or the Auth0 test token endpoint.
Never hard-code tokens; they expire (24 h default lifetime).

---

## Sending a request

```bash
curl https://api.hwp.blueorbit.dev/api/v1/users/me \
  -H "Authorization: Bearer <auth0-access-token>"
```

The `Authorization: Bearer <token>` header is required on all routes except
those decorated with `@Public()` (e.g. `GET /api/v1/health`,
`GET /api/v1/invitations/preview`).

---

## Organization context

Most organization-scoped endpoints require the client to select which
organization it is acting in. Pass the organization id as either:

1. The `:orgId` route parameter: `GET /api/v1/organizations/:orgId/members`
2. The `x-organization-id` request header (for routes without an `:orgId` param)

The server re-validates this against the authenticated user's memberships on
every request. The `x-organization-id` header is a **selector**, not a
credential — it cannot escalate access.

If the user belongs to exactly one active organization, the header can be
omitted and the server falls back to that organization automatically.

---

## Identity resolution on every authenticated request

1. **Verify** — signature (JWKS, RS256), `iss`, `aud`, `exp`.
2. **Resolve** — match `auth0UserId`; else link by verified email;
   else auto-provision (when enabled + `organization_slug` claim); else `403`.
3. **Organization context** — validated memberships → active organization.
4. **Authorize** — permissions from the context (union of roles on active
   membership), never from the token.

---

## Authentication errors

| Status | `error.code`   | Cause                                                                   |
| ------ | -------------- | ----------------------------------------------------------------------- |
| `401`  | `UNAUTHORIZED` | Missing token                                                           |
| `401`  | `UNAUTHORIZED` | Expired token                                                           |
| `401`  | `UNAUTHORIZED` | Invalid signature                                                       |
| `401`  | `UNAUTHORIZED` | `email_verified` is false (account linking blocked)                     |
| `401`  | `UNAUTHORIZED` | User account is inactive or suspended                                   |
| `403`  | `FORBIDDEN`    | Identity valid but no platform account (auto-provision off)             |
| `403`  | `FORBIDDEN`    | Organization inaccessible (non-member, suspended, deleted, nonexistent) |

---

## Architecture details

See [docs/architecture/authentication.md](../architecture/authentication.md)
for the full identity sync flow, JWKS verification details, and Auth0 setup.
