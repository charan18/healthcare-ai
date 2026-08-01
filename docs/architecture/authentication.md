# Authentication Architecture

> Migrated from `docs/iam/` — the original files are kept as stubs pointing here.

Authentication is delegated to Auth0; authorization is owned by the platform.
This split is the core principle of [ADR-0005](../adr/ADR-0005-external-identity-provider-auth0.md).

---

## Division of responsibilities

| Concern                                    | Owner                                  |
| ------------------------------------------ | -------------------------------------- |
| Login UI, Universal Login page             | Auth0                                  |
| Password management, MFA, breach screening | Auth0                                  |
| Token issuance (access, id, refresh)       | Auth0                                  |
| Token verification (RS256, JWKS)           | Platform API                           |
| User profile                               | Platform (Auth0 holds only auth state) |
| Roles, permissions, tenant membership      | Platform                               |
| Session cookies (web)                      | Auth0 Next.js SDK                      |
| Bearer token (mobile + web API calls)      | Auth0                                  |

Auth0 contains **no** healthcare business roles. The platform's authorization
model is untouched by whichever IdP is in use.

---

## Architecture diagram

```
┌─────────────┐   Universal Login    ┌────────┐
│  Web (Next) │ ───────────────────▶ │  Auth0 │
│  / Mobile   │ ◀── code + PKCE ──── │  (IdP) │
└──────┬──────┘                      └────┬───┘
       │ Bearer access token (RS256)      │ JWKS
       ▼                                  │
┌─────────────────────────────────────────────┐
│ API (NestJS)                                │
│  JwtAuthGuard ──▶ IdentityProvider port     │
│       │           (Auth0IdentityProvider)   │
│       ▼                                     │
│  IdentitySyncService ──▶ local User record  │
│       │                                     │
│       ▼                                     │
│  OrganizationContextGuard → memberships     │
│       │                                     │
│       ▼                                     │
│  PermissionsGuard / RolesGuard → DB RBAC    │
└─────────────────────────────────────────────┘
```

The API depends on the `IdentityProvider` **port**, never on an Auth0 SDK.
Swapping to Clerk, WorkOS, Keycloak, Entra or Cognito requires one new adapter
in `modules/iam/<vendor>/` — business code does not change.

---

## Web authentication flow

```mermaid
sequenceDiagram
    participant B as Browser
    participant W as Web (Next.js)
    participant A as Auth0
    participant API as API (NestJS)

    B->>W: GET /account (no session)
    W->>B: 302 /auth/login
    B->>A: Universal Login (PKCE)
    A->>B: 302 /auth/callback?code=…
    B->>W: GET /auth/callback
    W->>A: code exchange (client_secret)
    A-->>W: id/access/refresh tokens
    W->>B: encrypted session cookie (HttpOnly)
    B->>W: page load + fetch /auth/access-token
    W-->>B: { accessToken } (auto-refreshed)
    B->>API: GET /api/v1/users/me (Bearer)
    API->>API: verify (JWKS) → resolve identity → authorize
    API-->>B: 200 profile envelope
```

Mobile clients use the native Auth0 SDK and send the same Bearer tokens. The
API flow from "verify" downward is identical.

---

## JWT validation

Every authenticated API request:

1. Extract `Authorization: Bearer <token>` header (missing → 401).
2. `jwtVerify` via **jose** v5: RS256 signature against the tenant JWKS
   (cached, kid-rotation-safe), `iss`, `aud`, `exp` validation (+30 s
   clock tolerance).
3. Map raw claims to the provider-agnostic `IdentityClaims` contract via
   `Auth0ClaimsMapper`. Downstream code never sees vendor claim names.
4. Run `IdentitySyncService` (see below).
5. Attach `request.currentUser = { id, email }`. Downstream guards read
   permissions/roles from the **database** — never from the token.

---

## Identity synchronization

```mermaid
flowchart TD
    C[Verified IdentityClaims] --> K{auth0UserId<br/>known?}
    K -- yes --> S[Sync profile + lastLoginAt]
    K -- no --> E{email matches a<br/>local account?}
    E -- yes --> V{emailVerified<br/>claim true?}
    V -- yes --> L[Link identity + sync profile]
    V -- no --> X[401 — email not verified]
    E -- no --> P{IAM_AUTO_PROVISION<br/>+ organization_slug claim?}
    P -- yes --> T{organization active?}
    T -- yes --> N[Create user + default membership]
    T -- no --> F[403]
    P -- no --> F2[403 — not provisioned]
    S --> OK[Principal: id + email]
    L --> OK
    N --> OK
```

**Security note:** account linking requires `email_verified = true`. Without
this check, an attacker who registers a victim's email at the IdP could claim
a pre-provisioned account. Keep email verification enforced in the Auth0
connection settings.

---

## Authorization flow (after identity sync)

```
JwtAuthGuard
  → OrganizationContextGuard
      Resolves: CurrentUser → Membership(s) → CurrentOrganization
      Source: :orgId route param or x-organization-id header, fallback = single/earliest ACTIVE
      Failure: uniform 403 (non-member, suspended, deleted, nonexistent — existence never disclosed)
  → PermissionsGuard (@RequirePermissions('domain.action'))
      Resolves: union of all roles on active membership (60 s Redis TTL per role)
  → RolesGuard (@Roles — SYSTEM scope routes only)
```

Permission cache is keyed **by role key** so role composition (union of
permissions) is computed once per role, not per user. Cache TTL = 60 s.
Role changes take effect on the next request without explicit invalidation.

---

## Auth0 setup

See operational guide: [docs/deployment/local-development.md](../deployment/local-development.md)
for the step-by-step Auth0 dashboard configuration.

Summary:

1. Create an Auth0 **API** (identifier = `AUTH0_AUDIENCE`, signing = RS256).
2. Create a **Regular Web Application** (callback, logout, web-origin URLs).
3. Add a **Login Action** to enrich access tokens with `email` and
   `email_verified` claims under the `AUTH0_CLAIMS_NAMESPACE` namespace.
4. Create Auth0 **Users** with emails matching seeded accounts (mark email
   as verified in dev).
5. Set env vars in `apps/api/.env` and `apps/web/.env`.

---

## Troubleshooting

| Symptom                                    | Likely cause                                    | Fix                                                                            |
| ------------------------------------------ | ----------------------------------------------- | ------------------------------------------------------------------------------ |
| Sign-in redirects back to landing page     | Auth0 env mismatch in `apps/web/.env`           | Check `AUTH0_DOMAIN`, `AUTH0_CLIENT_ID`, `AUTH0_CLIENT_SECRET`, `APP_BASE_URL` |
| API returns 401 with a valid Auth0 session | `AUTH0_AUDIENCE` or `AUTH0_ISSUER_URL` mismatch | Ensure both sides use the same audience identifier and issuer URL              |
| 403 on first login for a new user          | `IAM_AUTO_PROVISION=false` (default)            | Either enable auto-provision or pre-seed the user account                      |
| 401 "email not verified"                   | Auth0 user's email not marked verified          | In Auth0 dashboard, mark email as verified, or re-send verification email      |
| JWKS fetch failure on API start            | `AUTH0_ISSUER_URL` wrong or network issue       | Verify the URL returns JSON at `<issuer>/.well-known/jwks.json`                |
| Stale permissions after role change        | Redis TTL not expired                           | Wait ≤ 60 s; or flush the Redis keys for the affected role                     |

---

## Related documents

- [Auth0 setup guide](../iam/auth0-setup-guide.md) — dashboard configuration
- [IAM troubleshooting](../iam/troubleshooting.md) — common Auth0 / token issues
- [ADR-0005](../adr/ADR-0005-external-identity-provider-auth0.md) — IdP decision
- [ADR-0004](../adr/ADR-0004-identity-and-access-management.md) — Authorization model
- [ADR-0006](../adr/ADR-0006-multi-tenant-organizations-rbac.md) — Multi-tenancy
- [docs/api/authorization.md](../api/authorization.md) — Permission matrix
- [docs/architecture/security.md](security.md) — Security baseline
