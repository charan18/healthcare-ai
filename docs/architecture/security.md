# Security Baseline

Merged from `docs/security/baseline.md` and `docs/iam/security.md`.  
Applied from Sprint 0 and extended every sprint. Aligned with OWASP ASVS
level 2 expectations for a healthcare platform handling personal data.

---

## What Auth0 owns (since Sprint X)

Moving authentication to Auth0 eliminated the highest-risk surface:

- **No credential material at rest.** No password hashes, refresh tokens or
  reset tokens exist in the platform database. The rows an attacker could
  previously steal are gone by design.
- **MFA, breach-password screening, brute-force protection and anomaly
  detection** are Auth0 features, not in-house code.
- **Refresh token rotation with reuse detection** is handled by the
  Auth0 SDK with hardened edge-case handling (clock skew, race conditions).
- **Universal Login** eliminates an entire class of phishing-adjacent UI bugs
  (credential forms, reset flows).

---

## What the platform owns (and must get right)

### Token verification

RS256 only, JWKS with issuer + audience + expiry validation (`jose` v5).
HS256 and algorithm-confusion attacks are rejected by construction
(`algorithms: ['RS256']`). No token is ever issued or refreshed by the platform.

### Account linking

Requires `email_verified = true` on the Auth0 claim. Without this check, an
attacker who registers a victim's email at the IdP could claim the victim's
pre-provisioned account. Keep email verification enforced in the Auth0
connection settings.

### Auto-provisioning

Off by default (`IAM_AUTO_PROVISION=false`). When enabled, additionally requires
a namespaced `organization_slug` claim and an active organization match.
Unknown identities get a uniform `403` — no account existence leaks.

### Authorization from the database

Roles and permissions are **always** resolved from the database per request
(60 s Redis cache). Demotions and suspensions take effect on the next request
without waiting for token expiry.

### Tenant isolation

The principal's `organizationId` comes from the local user's memberships
validated by `OrganizationContextGuard`, never from token claims or client
input. Inaccessible targets return a uniform `403` — existence is never
disclosed.

---

## Transport and headers

- HTTPS terminated at the edge (nginx / cloud load balancer);
  `X-Forwarded-Proto` honoured.
- `helmet` sets secure headers: HSTS, `X-Content-Type-Options`,
  `X-Frame-Options`, CSP baseline.
- CORS is an explicit allowlist (`CORS_ORIGINS`), credentials-scoped.
- No HTTP in production — all origins in `CORS_ORIGINS` and `APP_BASE_URL`
  must use `https://`.

---

## Input handling

- Every request body is validated by `class-validator` DTOs through the global
  `ValidationPipe` with `whitelist: true` and `forbidNonWhitelisted: true` —
  unknown fields are rejected, never silently stored.
- Prisma parameterizes all queries (SQL-injection safe by construction); raw
  SQL is confined to health checks and requires review.
- Rate limiting: global `ThrottlerGuard` (configurable via `THROTTLE_TTL_MS` /
  `THROTTLE_LIMIT`). Stricter per-route limits will be applied to
  code-based check-in endpoints in later sprints.

---

## Output handling

- Single `ApiErrorResponse` envelope; stack traces and internal details are
  logged server-side, never returned in responses.
- Production responses carry only error codes and safe messages.
- The `error.code` field is a stable constant — clients branch on codes, not
  message text.

---

## Logging and audit

- Structured JSON logs (pino + nestjs-pino) with `x-request-id` correlation.
- `Authorization` headers and `Cookie` headers are redacted at the pino
  transport level.
- The shared `redactSecrets` utility covers application-level payloads.

**Logged:** authentication success/failure (user id, reason class),
first-login provisioning, identity linking, profile syncs, JWT
validation failures, permission denials.

**Never logged:** tokens, authorization headers, cookies, passwords (none
exist), PII from event metadata.

- Append-only `audit_events` table receives every domain event via
  `AuditEventsListener`. Payloads are PII-free by construction.
  The table has no foreign keys so the trail survives tenant and user removal.

---

## Session security (web)

- Encrypted, `HttpOnly` session cookies (`AUTH0_SECRET`, 32-byte key via
  `openssl rand -hex 32`).
- Authorization Code + PKCE; state and nonce handled by the Auth0 Next.js SDK.
- Logout hits Auth0's `end_session_endpoint` via `/auth/logout`.
- `Secure` cookie attribute enforced by the SDK when `APP_BASE_URL` is HTTPS.

---

## Secrets management

- No secrets in the repository: `.env` is git-ignored; `.env.example`
  documents required variables with placeholders only.
- Boot-time Zod validation (`src/config/env.validation.ts`) fails fast on
  missing or invalid configuration — the API refuses to start.
- In production, secrets come from the hosting platform's secret store
  (e.g. Railway secrets, AWS Parameter Store, GCP Secret Manager).

---

## Dependency and supply chain

- Single `pnpm-lock.yaml`; CI installs with `--frozen-lockfile`.
- Docker images run as non-root users (see multi-stage Dockerfiles).
- `pnpm audit` is recommended as part of the weekly dependency review.

---

## Data handling (DPDPA / GDPR alignment)

India's Digital Personal Data Protection Act (DPDPA) is the primary
regulatory framework. Key obligations currently met:

- No PII in event metadata or audit trail payloads.
- Auth0 stores no personal health data.
- Soft deletes allow data to be physically purged on request without
  breaking referential integrity.
- `auth0UserId` is the only external identity reference stored.

Future work required before production:

- Data retention policies per entity type.
- Right-to-erasure implementation (physical delete after soft delete,
  clearing `auth0UserId` from platform records).
- Data processing agreements (DPAs) with Auth0 and cloud providers.
- Consent tracking for push notifications.

---

## Residual risks

| Risk                                         | Mitigation                                                                                     |
| -------------------------------------------- | ---------------------------------------------------------------------------------------------- |
| Auth0 availability blocks login              | JWKS and session caches soften this; existing sessions continue working until token expiry     |
| `email_verified` trust                       | Email verification must stay enforced in Auth0 connection settings; periodic audit recommended |
| DPoP / sender-constrained tokens not enabled | Evaluate during mobile hardening sprint                                                        |
| Per-MAU Auth0 pricing                        | Monitor against contract growth; WorkOS is the shortlisted fallback (see ADR-0005)             |
| Profession catalog drift across environments | Seed script is idempotent (`upsert`); run on every deploy                                      |
