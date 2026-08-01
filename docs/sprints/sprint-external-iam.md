# Sprint — External Identity & Access Management (Auth0)

**Type:** architectural refactoring (no new business features)
**Goal:** production-ready authentication via Auth0 while the platform
remains the source of truth for users, roles, permissions and tenancy.

## Scope delivered

- Deleted the Sprint 1 credential stack end-to-end: password hashing
  (argon2), refresh-token service + table (rotation, families, reuse
  detection), password-reset service + table, mail module (SMTP,
  BullMQ mail queue), all `/api/v1/auth/*` endpoints and DTOs, and all
  password UI (login, forgot, reset, change-password pages/forms).
- New `modules/iam`: `IdentityProvider` port, `Auth0IdentityProvider`
  (RS256/JWKS via jose), `Auth0ClaimsMapper`, `IdentitySyncService`,
  relocated `JwtAuthGuard`. Vendor code is confined to
  `modules/iam/auth0/`; everything else depends on the port.
- User model: dropped `passwordHash`; added `auth0UserId` (unique,
  nullable until linked) and `avatarUrl`. Migration
  `20260731210000_external_identity_provider`.
- Identity lifecycle on every authenticated request: verify (JWKS,
  iss/aud/exp) → resolve (sync | link-by-verified-email |
  auto-provision-if-enabled | reject) → authorize (DB RBAC, unchanged).
- Web: Auth0 Next.js SDK v4 — Universal Login, PKCE, encrypted session
  cookies, middleware session boundary, `/auth/*` SDK routes; API
  tokens sourced from `/auth/access-token` (auto-refreshed). No
  password UI remains.
- Authorization untouched: permission catalog, guards, decorators,
  tenant isolation — verified by the e2e suite.

## Verification evidence

- `pnpm lint` — clean (5 workspaces)
- `pnpm -r typecheck` — clean (strict)
- `pnpm --filter=@hwp/api test` — 54 unit tests, 10 suites
- `pnpm --filter=@hwp/api test:e2e` — 13 e2e tests (real RS256
  signatures verified through the full HTTP pipeline)
- `pnpm --filter=@hwp/api build` / web `next build` — succeed
- Migration generated offline via `prisma migrate diff`

## Known limitations

- Auth0 dashboard configuration (API, application, Login Action,
  users) is manual — documented in docs/iam/auth0-setup-guide.md.
- Invitations (hospital staff onboarding) land in the next sprint;
  until then accounts are pre-provisioned (seed) or auto-provisioned
  behind the flag.
- Auth0 Management API credentials are intentionally unused so far.
- `jose` pinned to v5 (v6 is ESM-only; Jest CJS pipeline).
- Live Auth0 round-trip could not be exercised in CI (no tenant);
  verification uses real signatures against a local JWKS.

## Next sprint focus

Hospital Management: hospital/tenant CRUD behind `Hospital.*`
permissions, staff invitation flow (Auth0 Management API user creation

- local INVITED account, linked on first login), hospital settings,
  role-assignment writes with permission-cache invalidation.
