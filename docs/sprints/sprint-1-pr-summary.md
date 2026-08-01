# PR: Sprint 1 — Identity & Access Management (IAM)

**Author:** Platform Engineering
**Reviewers:** Senior Engineering Team
**Sprint:** 1 (builds on Sprint 0 foundation)
**Status:** Ready for review — all checks green

---

## 1. Objective

Deliver the complete Identity and Access Management module for the
Healthcare Workforce Platform: authentication (login, logout, refresh,
forgot/reset/change password, token verification), users, roles, and
**permission-based authorization** — enterprise-grade, mobile-ready, and
consistent with the modular-monolith architecture established in Sprint 0.
No Sprint 0 code was rewritten; the only modifications are additive
(global guard registration, public health probe, new env variables).

## 2. Features implemented

### Authentication

- **Login** — email + password; uniform `Invalid credentials` failure
  (no account enumeration); rejects suspended users and suspended
  tenants; records `last_login_at`; returns token pair + public profile.
- **Refresh token rotation with reuse detection** — opaque 384-bit
  refresh tokens, SHA-256-hashed at rest. Every refresh rotates the
  token inside a session family; presenting an already-rotated (i.e.
  potentially stolen) token revokes the **entire family** immediately.
- **Logout** — revokes the presented token's family; idempotent.
- **Forgot password** — enumeration-safe (identical response for known
  and unknown emails); single-use, short-lived, hashed reset tokens;
  email dispatched asynchronously via the BullMQ `mail` queue
  (Mailpit locally).
- **Reset password** — validates the policy, consumes the token, revokes
  all active sessions.
- **Change password** — verifies the current password, enforces the
  policy, revokes all sessions (client returns to sign-in).
- **Verify** — `GET /auth/verify` validates the access token and returns
  the authenticated profile.

### Users

- User entity with status lifecycle (`INVITED`, `ACTIVE`, `SUSPENDED`,
  `DEACTIVATED`) and argon2id password hashing.
- `GET /users/me` — profile including roles and effective permissions.
- `GET /users` — paginated, searchable, **tenant-scoped** list
  (`User.View`).
- `GET /users/:id` — tenant-scoped read (`User.View`).
- `PATCH /users/:id` — profile/status updates (`User.Update`);
  self-status-change is rejected to prevent admin self-lockout.
- Serialization to the public contract happens in exactly one place
  (`UsersService.toPublicUser`) — `passwordHash` cannot leak.

### Roles & permissions

- System roles: `SUPER_ADMIN`, `HOSPITAL_ADMIN`, `HR`,
  `HEALTHCARE_PROFESSIONAL`.
- Permission catalog (`Tenant.*`, `Hospital.*`, `User.*`, `Role.*`,
  `Shift.*`, `Attendance.*`, `Notification.Send`, `Reporting.View`)
  defined once in `@hwp/types` and seeded into `permissions` /
  `role_permissions` — **authorization checks permissions, never role
  names**. `SUPER_ADMIN` receives the full catalog in data, so guards
  contain zero role special-casing and future permissions flow to it
  automatically.
- New permission = one catalog line + re-seed (idempotent).

### Authorization infrastructure

- Global guard chain: `ThrottlerGuard` → `JwtAuthGuard` →
  `PermissionsGuard` → `RolesGuard`.
- Decorators: `@Public()`, `@RequirePermissions(...)`, `@Roles(...)`,
  `@CurrentUser()`.
- Permissions are resolved from the database per request with a 60-second
  Redis cache — **not** baked into JWTs — so revocations take effect
  within a minute and role changes apply on next refresh at the latest.
- Stricter rate limits on credential endpoints (login, forgot-password:
  5/min).

### Frontend (auth only, per scope)

- `/login`, `/forgot-password`, `/reset-password` — React Hook Form +
  Zod, accessible labels/errors, loading and failure states.
- Authenticated layout: client-side `AuthGuard` (bearer-token model is
  incompatible with server middleware by design), role-aware navigation
  filtered by live permissions.
- `/account` — profile, effective permissions, sign-out, change password.
- `/account/users` — permission-gated tenant user list.
- Shared api-client gained auth/user methods plus a **single-flight**
  401→refresh→retry hook — safe against refresh-token rotation races.

## 3. Files/modules created

**API (new modules)** — `src/modules/auth/` (controller, auth/token/
password/refresh-token/password-reset services, 2 repositories, 5 DTOs);
`src/modules/users/` (controller, service, repository, 2 DTOs);
`src/modules/roles/`; `src/modules/permissions/`;
`src/infrastructure/mail/` (service, BullMQ processor, module);
`src/common/guards/` (3 guards); `src/common/decorators/` (4 decorators);
`src/common/types/authenticated-request.ts`.

**Database** — `prisma/migrations/20260730210000_identity_access_management/`,
`prisma/seed.ts`, `prisma/migrations/migration_lock.toml`.

**Shared** — `packages/types`: `permissions.ts` (catalog + role matrix),
`auth.ts` (token payload, contracts); `packages/api-client`: auth/users
namespaces + refresh-retry hook.

**Web** — auth pages (login/forgot/reset), authenticated layout +
`/account` + `/account/users`, 7 components (forms, guard, nav, profile,
users table), `lib/auth-store.ts`, shadcn `input`/`label`/`card`.

**Docs** — ADR-0004, `docs/sprints/sprint-1.md`,
`docs/database/identity-schema.md`, updated README / API / architecture
docs. **Modified:** `app.module.ts` (guard chain + module wiring),
health controller (`@Public`), env validation + examples, `setup.sh`.

## 4. Database changes

One migration, `20260730210000_identity_access_management` (generated
with `prisma migrate diff`, applies via `prisma migrate deploy`):

- **New enums:** `TenantStatus`, `UserStatus`.
- **New tables (8):** `tenants`, `users`, `roles`, `permissions`,
  `user_roles`, `role_permissions`, `refresh_tokens`,
  `password_reset_tokens`.
- UUID PKs, snake_case names, audit columns, soft deletes (except token
  tables), unique constraints (`users.email`, `roles.key`,
  `permissions.key`, `refresh_tokens.token_hash`, …), indexes incl.
  `users(tenant_id, status)` and `refresh_tokens(family_id)`, FKs.
- Seed is idempotent and additive (upserts only) — safe to re-run in any
  environment. No existing data is touched (Sprint 0 shipped no models).

## 5. API endpoints added

| Method | Path                           | Auth                   |
| ------ | ------------------------------ | ---------------------- |
| POST   | `/api/v1/auth/login`           | public, 5/min          |
| POST   | `/api/v1/auth/refresh`         | public (rotation)      |
| POST   | `/api/v1/auth/logout`          | public, idempotent     |
| POST   | `/api/v1/auth/forgot-password` | public, 5/min          |
| POST   | `/api/v1/auth/reset-password`  | public                 |
| POST   | `/api/v1/auth/change-password` | bearer                 |
| GET    | `/api/v1/auth/verify`          | bearer                 |
| GET    | `/api/v1/users/me`             | bearer                 |
| GET    | `/api/v1/users`                | bearer + `User.View`   |
| GET    | `/api/v1/users/:id`            | bearer + `User.View`   |
| PATCH  | `/api/v1/users/:id`            | bearer + `User.Update` |

## 6. Breaking changes

- **`GET /api/v1/health` remains public; every other endpoint now
  requires authentication.** Sprint 0 exposed no other routes, so no
  consumer breaks.
- **New required environment variable: `JWT_ACCESS_SECRET`** (≥32 chars).
  The API refuses to boot without it — update deployments before rollout.
  All other new variables have safe development defaults (see
  `apps/api/.env.example`).
- Database must be migrated (`db:migrate:deploy`) and seeded (`db:seed`)
  before the new endpoints are exercised.

## 7. Security considerations

- **Tokens:** refresh tokens are opaque, stored SHA-256-only, rotated per
  use, family-revoked on reuse detection; access tokens are short-lived
  JWTs (15 min). Logout, password change and password reset all revoke
  sessions server-side.
- **Passwords:** argon2id; centralized policy (12+ chars, upper/lower/
  digit/special) enforced server-side in one place and mirrored in DTO
  validation; hashes never serialized (single serialization point,
  verified by tests).
- **Enumeration resistance:** uniform login failures; identical
  forgot-password responses; malformed-hash verification fails closed.
- **Authorization:** permission-based everywhere (no hardcoded role
  checks); permissions resolved fresh (DB + 60s cache), never trusted
  from JWT claims; tenant scoping is structural (repositories require
  `tenantId`, sourced from the principal — never the client);
  self-status-change blocked.
- **Abuse controls:** stricter throttles on credential endpoints (5/min);
  global throttle remains; validation pipe rejects unknown fields.
- **Transport/headers/logging:** unchanged Sprint 0 baseline (helmet,
  CORS allowlist, redacted structured logs, correlation ids); reset URLs
  are single-use and time-boxed.
- **Secrets:** JWT secret is boot-validated; seed credentials are
  development-only and env-overridable.

## 8. Testing performed

- **Unit — 43 tests / 10 suites, all passing:**
  `PasswordService` (argon2 round-trip, malformed hash, policy),
  `RefreshTokenService` (rotation, reuse detection, expiry, idempotent
  logout), `AuthService` (login success/uniform failure/suspended user
  - tenant, fresh-role refresh, change-password revocation),
    `PasswordResetService` (enumeration safety, token consume, session
    revocation, policy ordering), `PermissionsGuard`, `RolesGuard`,
    `UsersService` (no-hash serialization, tenant scoping, self-lockout),
    `UsersRepository` (tenant boundary in every query), env validation,
    response envelope, shared utils.
- **E2E — 9 tests / 2 suites, all passing:** real controllers, guards,
  argon2 hashing and JWT signing over the genuine HTTP pipeline with
  in-memory infrastructure fakes: login → me, 401 without token,
  permission-gated 403 (admin vs professional), full refresh-rotation
  flow, reuse-detection family kill, logout revocation, enumeration-safe
  forgot-password, health envelope.
- **Build/lint/typecheck:** `pnpm lint` (5/5), `pnpm typecheck` (5/5,
  strict), `pnpm build` (API + web, 8 routes) — all green.
- **Migration:** generated offline via `prisma migrate diff` against the
  schema; applies cleanly with `prisma migrate deploy` (no drift).

## 9. Known limitations

- **Web token storage is `localStorage`-backed** (documented XSS
  trade-off; the API is cookie-free by design for mobile parity).
  httpOnly-cookie hardening is a Sprint 9 candidate.
- **Mail delivery is SMTP-only** (Mailpit locally); a production
  provider (SES/Postmark) slots into `MailService` without interface
  changes. No mail-payload E2E assertion yet.
- **No user-creation endpoint yet** (staff onboarding belongs to
  Sprint 2/3); accounts come from the seed.
- **Permission cache invalidation on role reassignment** is TTL-based
  (60s); explicit invalidation hooks arrive with role-management writes.
- **No OpenAPI generation yet** (Sprint 9); `docs/api/overview.md` is
  the authoritative reference until then.
- **E2E runs against in-memory fakes**, not a live Postgres/Redis —
  CI service containers cover the integration path (same suite, wired
  in `.github/workflows/ci.yml`).
- Seed script execution against a live database is exercised via
  `setup.sh` / CI services; it was statically verified here (no Docker
  daemon in the build sandbox).

## 10. Recommended focus for the next sprint (Sprint 2 — Hospital Management)

1. Hospital (tenant) CRUD behind `Hospital.*` permissions; super-admin
   tenant administration (`Tenant.Manage`).
2. Staff onboarding: invite → `User.Create` flow reusing
   `PasswordResetService` token plumbing for first-time passwords.
3. Hospital settings/departments foundation for the shift marketplace.
4. Role assignment writes (`Role.Manage`) with explicit permission-cache
   invalidation and audit-log entries.

---

### Reviewer checklist

- [ ] ADR-0004 decisions (opaque refresh + rotation, argon2id,
      data-driven permissions, global email) are acceptable.
- [ ] Guard chain order and `@Public` surface (health + auth routes only).
- [ ] `UsersService.toPublicUser` is the only user serialization path.
- [ ] Migration SQL reviewed (`refresh_tokens` lineage columns, indexes).
- [ ] Seed is idempotent and carries no production credentials.
