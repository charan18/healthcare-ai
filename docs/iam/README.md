# Identity & Access Management (Auth0)

Authentication is delegated to Auth0; authorization is owned by the
platform. This split is the core rule of ADR-0005:

- **Auth0 owns**: login UI, passwords, MFA, email verification, token
  issuance/refresh/revocation, sessions.
- **The platform owns**: users, roles, permissions, tenant isolation,
  hospital memberships, business rules. Auth0 contains **no**
  healthcare business roles.

## Architecture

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
│  IdentitySyncService ──▶ local User (link/  │
│       │                   sync/provision)   │
│       ▼                                     │
│  PermissionsGuard / RolesGuard ──▶ DB RBAC  │
└─────────────────────────────────────────────┘
```

The API depends on the `IdentityProvider` **port**, never on an Auth0
SDK. Swapping vendors (Clerk, WorkOS, Keycloak, Entra, Cognito) means
one new adapter inside `modules/iam/auth0/`'s sibling — business code
does not change.

## Authentication flow (web)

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
    W->>B: encrypted session cookie
    B->>W: page load + fetch /auth/access-token
    W-->>B: { accessToken } (auto-refreshed)
    B->>API: GET /api/v1/users/me (Bearer)
    API->>API: verify (JWKS) → resolve identity → authorize
    API-->>B: 200 profile envelope
```

Mobile clients use the native Auth0 SDK and send the same Bearer
tokens — the API path from "verify" downwards is identical.

## JWT validation flow

Every authenticated request:

1. Extract `Bearer` token (missing → 401).
2. `jwtVerify` via **jose**: RS256 signature against the tenant JWKS
   (cached, kid-rotation-safe), `iss`, `aud`, `exp` (+30 s tolerance).
3. Map claims to the provider-agnostic `IdentityClaims` contract.
4. Resolve the principal (see identity sync).
5. Attach `request.currentUser`; downstream guards check
   permissions/roles from the database — **never from the token**.

## Identity synchronization flow

```mermaid
flowchart TD
    C[Verified IdentityClaims] --> K{auth0UserId<br/>known?}
    K -- yes --> S[Sync profile + lastLoginAt]
    K -- no --> E{email matches a<br/>local account?}
    E -- yes --> V{emailVerified<br/>claim true?}
    V -- yes --> L[Link identity + sync profile]
    V -- no --> X[401 — email not verified]
    E -- no --> P{IAM_AUTO_PROVISION<br/>+ organization_slug claim?}
    P -- yes --> T{organization active?} -- yes --> N[Create user + default membership]
    T -- no --> F[403]
    P -- no --> F[403 — not provisioned]
    S --> OK[Principal: id + email]
    L --> OK
    N --> OK
```

## Authorization flow

Since ADR-0006: `JwtAuthGuard → OrganizationContextGuard →
PermissionsGuard → RolesGuard`. The principal is minimal (id, email);
organization, roles and permissions are resolved per request from
validated memberships (see
[docs/architecture/multi-tenancy.md](../architecture/multi-tenancy.md)).
Permission lookups are cached per role with a 60 s Redis TTL. No
hardcoded role checks exist anywhere.

## Documents

- [Auth0 setup guide](auth0-setup-guide.md) — dashboard configuration,
  local development, production rollout.
- [Security considerations](security.md) — threat model, logging rules,
  token handling.
- [Troubleshooting](troubleshooting.md) — common failure modes.
- [ADR-0005](../decisions/ADR-0005-external-identity-provider-auth0.md)
  — the decision and its consequences.
