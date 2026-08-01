# ADR-0005: External identity provider (Auth0) behind a provider-agnostic port

- Status: accepted (supersedes the credential-handling parts of ADR-0004)
- Date: 2026-07-31

## Context

Sprint 1 shipped a complete in-house authentication stack: password
hashing (argon2id), opaque refresh tokens with rotation and reuse
detection, reset tokens, and login/reset endpoints. It works, but it
makes the platform responsible for the highest-risk surface in the
system — credential storage, session lifecycle, MFA, breach screening —
forever. For a healthcare workforce platform selling to hospitals,
authentication also needs enterprise features (MFA policies, SSO
readiness) that are expensive to build and certify in-house.

The authorization model designed in ADR-0004 — permissions resolved
from the database, never from tokens — is unaffected by where tokens
come from. That separation is what makes this change cheap.

## Decision

1. **Authentication is delegated entirely to Auth0.** The platform does
   not store passwords, validate passwords, implement login/logout,
   password reset, email verification, refresh-token storage or
   sessions. The local credential stack (services, tables, endpoints,
   UI) is deleted, not deprecated.
2. **Authorization stays internal.** Users, roles, permissions, tenant
   isolation and all business rules remain platform-owned. Auth0
   contains no healthcare business roles.
3. **The API depends on an `IdentityProvider` port**, with
   `Auth0IdentityProvider` as one adapter (`modules/iam/auth0/`).
   Business modules never import a vendor SDK; replacing Auth0 with
   Clerk/WorkOS/Keycloak/Entra/Cognito is an adapter swap.
4. **Token verification**: RS256 via the tenant JWKS endpoint (`jose`),
   with issuer, audience and expiry validation. Claims are mapped to a
   provider-agnostic `IdentityClaims` contract; nothing downstream sees
   vendor claim names.
5. **The User table owns the profile**, holding only `auth0UserId`
   (the `sub` claim) as the external reference. Identity reconciliation
   (`IdentitySyncService`) runs on every authenticated request:
   sync → link-by-verified-email → optional claim-based
   auto-provisioning (disabled by default) → reject.
6. **Web sessions** use the official Auth0 Next.js SDK: Universal
   Login, Authorization Code + PKCE, encrypted HttpOnly cookies,
   rolling refresh. The API stays client-agnostic — it only ever sees
   Bearer tokens, so React Native needs no backend change.

## Consequences

### Positive

- No credential material at rest anywhere in the platform.
- MFA, anomaly detection, breached-password screening and future
  enterprise SSO become vendor features instead of sprint work.
- Token lifecycle edge cases (rotation races, reuse detection) are
  handled by a hardened vendor implementation.
- The Sprint 1 authorization design survives intact: guards,
  decorators, permission catalog and tenant scoping are unchanged.

### Negative / accepted

- Auth0 becomes a runtime dependency for sign-in (cached sessions and
  JWKS caching soften this).
- Account linking relies on the IdP's `email_verified` flag; email
  verification must stay enforced in the Auth0 connection.
- The schema migration is destructive for credential data (password
  hashes, refresh/reset tokens) — acceptable because credentials are
  non-migratable by nature; users re-authenticate via Auth0.
- Per-MAU pricing is a scaling cost to monitor against contract growth.

### Neutral

- `jose` is pinned to v5 (dual CJS/ESM); v6 is ESM-only, which the
  Jest/ts-jest CommonJS test pipeline cannot load. Revisit when the
  test toolchain moves to ESM.
- Auth0 Management API credentials are deliberately **not** part of
  this change: nothing calls the Management API yet. They arrive with
  the invitation flow (hospital staff onboarding), which will create
  Auth0 users server-side.

## Alternatives considered

- **Keep the in-house stack**: highest long-term risk and maintenance
  cost; rejected.
- **Clerk**: excellent DX, but no native SCIM and per-active-organization
  pricing conflicts with per-hospital tenancy; rejected for this product.
- **WorkOS AuthKit**: strong B2B fit (per-connection SSO/SCIM pricing);
  shortlisted alternative should Auth0's MAU pricing or roadmap force a
  change — the port makes this a bounded migration.
- **AWS Cognito**: cheap and HIPAA-eligible, weakest DX and tenant
  model; rejected.
- **Keycloak (self-hosted)**: full control at the cost of operating
  identity infrastructure; rejected for now, viable adapter later.

## Compliance

- Retains ADR-0004 authorization invariants (permission-based, no
  hardcoded roles, fresh-from-DB resolution).
- Supports HIPAA-adjacent customer requirements: Auth0 offers BAAs on
  enterprise plans; the platform itself stores no credentials or PHI
  in the identity layer.
