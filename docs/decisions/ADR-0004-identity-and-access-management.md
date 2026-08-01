# ADR-0004: Identity model, token strategy and permission-based authorization

- Status: partially superseded by ADR-0005 (credential handling moved to Auth0;
  the authorization model below remains in force)
- Date: 2026-07-30

## Context

Sprint 1 adds authentication and authorization. Three decisions have
long-term security and multi-tenant consequences: how refresh tokens are
represented, how passwords are hashed, and how authorization is checked.

## Decisions

### 1. Opaque refresh tokens with rotation and reuse detection

Refresh tokens are 384-bit random values; only their SHA-256 hash is
stored (in `refresh_tokens`). Every refresh **rotates** the token: the
presented token is revoked and replaced within the same `family_id`.
Presenting an already-revoked token indicates theft — the entire family
is revoked immediately. Access tokens are short-lived JWTs (15 min).

Rationale: revocable sessions (impossible with stateless JWT refresh
tokens), no token material in the database, and automatic response to
token exfiltration.

### 2. argon2id password hashing

Memory-hard, side-channel resistant, current OWASP recommendation.
Passwords additionally must satisfy a policy (12+ chars, upper, lower,
digit, special) enforced once in `PasswordService` and reused by every
flow. Password hashes never leave the user repository — the only
serialization to clients is `UsersService.toPublicUser`.

### 3. Permission-based authorization, data-driven

Authorization is checked against **permissions**, never role names.
Roles are bundles of permissions (`role_permissions`) seeded from the
catalog in `@hwp/types`. `SUPER_ADMIN` is granted the full catalog in
data, so guards contain zero role special-casing. Permissions are
resolved per request from the database with a 60-second Redis cache —
they are deliberately _not_ baked into JWTs, so revocations take effect
within a minute and role changes apply on the next refresh.

### 4. Globally unique email; platform tenant for SUPER_ADMIN

Login must resolve the tenant _from_ the user, so `users.email` is
globally unique (tenant-scoped uniqueness would require a tenant hint
at login). A seeded platform tenant (`blue-orbit-platform`) holds
platform-level accounts, keeping `tenant_id` non-nullable and tenant
isolation uniform across every query.

## Consequences

- Session list / "sign out everywhere" is a query away (later sprints
  can expose it).
- New permissions are one line in `@hwp/types` plus a re-seed; they
  flow to SUPER_ADMIN automatically.
- Mobile clients implement the same flows with bearer tokens — no
  cookies anywhere in the auth contract.
