# Sprint X — External Identity & Access Management (Auth0)

**Type:** Architectural refactoring (no new business features)  
**Goal:** Production-ready authentication via Auth0 while the platform remains the
sole source of truth for users, roles, permissions and tenancy.  
**Status:** Complete  
**ADRs:** [ADR-0005](../adr/ADR-0005-external-identity-provider-auth0.md)

---

## Predecessor: Sprint 1 — Credential IAM (replaced)

Sprint 1 built a complete in-house authentication stack: password hashing
(argon2id), opaque refresh tokens with rotation and reuse detection, reset
tokens, and login/reset/verify endpoints. It was intentionally designed to be
replaceable — authorization (permission catalog, guards, RBAC) was deliberately
kept separate from authentication (ADR-0004), so swapping the auth mechanism
would not disturb the authorization model.

Sprint 1 delivered:

- `tenants`, `users`, `roles`, `permissions`, `user_roles`, `role_permissions`,
  `refresh_tokens`, `password_reset_tokens` tables.
- Full auth module: login (uniform failure), refresh with rotation and
  token-family reuse detection, logout, forgot/reset/change password.
- Global guard chain: Throttler → JwtAuth → Permissions → Roles.
- `@Public`, `@RequirePermissions`, `@Roles`, `@CurrentUser` decorators.
- Permission resolution from DB with 60 s Redis cache.
- Users module: `GET /users/me`, paginated `GET /users`, `PATCH /users/:id`.
- Frontend: `/login`, `/forgot-password`, `/reset-password`, authenticated
  layout with client guard and role-aware navigation.

Sprint X replaced the authentication layer entirely while leaving Sprint 1's
authorization layer untouched.

---

## Objectives

- Eliminate all credential material stored in the platform database.
- Delegate the full authentication lifecycle to Auth0 (Universal Login, MFA,
  anomaly detection, breach-password screening, refresh rotation).
- Wrap Auth0 behind an `IdentityProvider` port so the IdP can be replaced
  (Clerk, WorkOS, Keycloak, Entra, Cognito) without touching business logic.
- Keep the platform's authorization model (roles, permissions, tenant
  isolation) entirely unchanged.

---

## Deliverables

### What was deleted

- Sprint 1 credential stack: `argon2` password hashing, refresh-token rotation
  service + `refresh_tokens` table, password-reset service + `password_reset_tokens`
  table, mail module (SMTP + BullMQ mail queue), all `/api/v1/auth/*` endpoints
  and DTOs, all password UI (login, forgot, reset, change-password pages and forms).

### What was built

- **`modules/iam`** — `IdentityProvider` port, `Auth0IdentityProvider`
  (RS256/JWKS via `jose`), `Auth0ClaimsMapper`, `IdentitySyncService`,
  relocated `JwtAuthGuard`. Auth0-specific code is confined to
  `modules/iam/auth0/`; all other code depends only on the port.
- **User model** — dropped `passwordHash`; added `auth0UserId` (unique, nullable
  until linked) and `avatarUrl`. Migration: `20260731210000_external_identity_provider`.
- **Identity lifecycle** on every authenticated request:
  verify (JWKS, iss/aud/exp) → resolve (sync | link-by-verified-email |
  auto-provision-if-enabled | reject) → authorize (DB RBAC, unchanged).
- **Web** — Auth0 Next.js SDK v4: Universal Login, PKCE, encrypted HttpOnly
  session cookies, middleware session boundary, `/auth/*` SDK routes; API
  tokens sourced from `/auth/access-token` (auto-refreshed). No password UI.

### Architecture

```
Browser / Mobile App
    │  Universal Login (PKCE)
    ▼
Auth0 (IdP)
    │  Bearer RS256 access token
    ▼
JwtAuthGuard → IdentityProvider port → Auth0IdentityProvider
                    │  IdentityClaims (provider-agnostic)
                    ▼
            IdentitySyncService
              ├── Known auth0UserId → sync profile
              ├── email match + verified → link identity
              ├── IAM_AUTO_PROVISION + org_slug claim → provision
              └── else → 403
                    │
                    ▼
            Platform DB RBAC (unchanged)
```

---

## Database Changes

| Migration                                   | Change                                                                                                                               |
| ------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------ |
| `20260731210000_external_identity_provider` | Drop `refresh_tokens`, `password_reset_tokens`; remove `users.password_hash`; add `users.auth0_user_id` (unique), `users.avatar_url` |

---

## APIs

No `/auth/*` endpoints remain. Identity resolution happens transparently on
every authenticated request through the guard chain. See
[docs/architecture/authentication.md](../architecture/authentication.md).

---

## Tests

- `pnpm lint` — clean (5 workspaces)
- `pnpm -r typecheck` — clean (strict)
- `pnpm --filter=@hwp/api test` — 54 unit tests, 10 suites
- `pnpm --filter=@hwp/api test:e2e` — 13 e2e tests (real RS256 signatures
  verified through the full HTTP pipeline)
- `pnpm --filter=@hwp/api build` / web `next build` — succeed

---

## Architectural Decisions

[ADR-0005](../adr/ADR-0005-external-identity-provider-auth0.md) — External
identity provider (Auth0) behind a provider-agnostic port.

Key principles locked in by this sprint:

1. Authentication is delegated; authorization is owned by the platform.
2. The API depends on the `IdentityProvider` port, never a vendor SDK.
3. Permissions are always resolved from the database, never from token claims.
4. Account linking requires `email_verified = true` (prevents identity hijack).
5. Auto-provisioning is off by default and requires an `organization_slug` claim.

---

## Lessons Learned

- **Separating authentication from authorization early paid off.** The entire
  auth stack was replaced without touching a single guard, decorator or
  permission rule.
- **Provider port first.** Wrapping Auth0 immediately in an `IdentityProvider`
  interface added one indirection layer that eliminates vendor lock-in cost.
- **`jose` ESM pinning.** `jose` v6 is ESM-only; the Jest/ts-jest CommonJS
  pipeline requires `jose` v5. Pin explicitly and document; revisit when the
  test toolchain migrates to ESM.
- **BullMQ mail queue removed.** The mail queue built in Sprint 1 was removed
  with the credential stack (no invitation emails in Sprint X). BullMQ is
  still the locked choice for any future queue work — the Redis connection is
  already in place and ADR-documented.

---

## Known Limitations at Close

- Auth0 dashboard configuration (API, application, Login Action) is manual —
  documented in [docs/architecture/authentication.md](../architecture/authentication.md).
- Invitations landed in Sprint 3 (next sprint).
- Auth0 Management API credentials not used yet; arrive with the invitation flow.
- Live Auth0 round-trip cannot be exercised in CI (no tenant); verification
  uses real RS256 signatures against a local JWKS.
