# Sprint 1 — Identity & Access Management (complete)

## Delivered

**Database (migration `20260730210000_identity_access_management`)**

- `tenants`, `users`, `roles`, `permissions`, `user_roles`,
  `role_permissions`, `refresh_tokens`, `password_reset_tokens`
- `TenantStatus` / `UserStatus` enums, UUID PKs, audit columns, soft
  deletes, snake_case mapping, unique constraints, indexes, FKs.
- Idempotent seed: permission catalog, system roles + mappings
  (SUPER_ADMIN gets the full catalog), platform tenant + super admin,
  demo hospital tenant with hospital admin and HR accounts.

**Auth module**

- Login (uniform failure, tenant + user status checks, last-login stamp)
- Refresh with rotation and token-family reuse detection (ADR-0004)
- Logout (family revocation, idempotent)
- Forgot password (enumeration-safe, hashed single-use tokens, async
  email through the BullMQ `mail` queue → Mailpit locally)
- Reset password (policy enforced, all sessions revoked)
- Change password (current-password check, all sessions revoked)
- Verify (`GET /auth/verify` returns the authenticated profile)

**Authorization**

- Global guard chain: Throttler → JwtAuth → Permissions → Roles
- `@Public`, `@RequirePermissions`, `@Roles`, `@CurrentUser` decorators
- Permission resolution from DB with 60s Redis cache (never from JWT)
- argon2id hashing; centralized password policy

**Users module**

- `GET /users/me`, `GET /users` (paginated, searchable, tenant-scoped,
  `User.View`), `GET /users/:id`, `PATCH /users/:id` (`User.Update`,
  self-status-change protection)
- Public serialization in exactly one place — no `passwordHash` leaks

**Frontend**

- `/login`, `/forgot-password`, `/reset-password` (RHF + Zod)
- Authenticated layout with client guard, role-aware navigation,
  `/account` (profile, permissions, sign-out, change password),
  `/account/users` (permission-gated tenant user list)
- Token store + single-flight 401→refresh→retry in the shared api-client

**Tests**: 43 unit (10 suites) + 9 e2e (2 suites) — login, refresh
rotation, reuse detection, logout, permission 403s, envelope shape.

## Verified

`pnpm lint` · `pnpm typecheck` · `pnpm test` · `pnpm test:e2e` ·
`pnpm build` — all green. Migration generated via `prisma migrate diff`
(applied by `prisma migrate deploy`).

## Next — Sprint 2: Hospital Management

Tenants become hospitals: hospital CRUD (permission-gated), staff
invitations (`User.Create`), hospital settings, departments.
