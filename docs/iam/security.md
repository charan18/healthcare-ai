# IAM Security Considerations

## What improved by moving authentication to Auth0

- **No credential material at rest.** No password hashes, no refresh
  tokens, no reset tokens exist in the platform database. The highest
  value rows an attacker could previously steal are gone.
- **MFA, breach-password screening, brute-force protection and
  anomaly detection** come from Auth0 instead of in-house code.
- **Refresh token rotation with reuse detection** is performed by the
  SDK/Auth0 with hardened edge-case handling (clock skew, races).
- **Universal Login** kills an entire class of phishing-adjacent UI
  bugs (credential forms, reset flows) in our frontend.

## What the platform still owns (and must get right)

- **Token verification**: RS256 only, JWKS with issuer + audience +
  expiry validation (`jose`). HS256 and alg-confusion are rejected by
  construction (`algorithms: ["RS256"]`).
- **Account linking** requires `email_verified=true`. Without this
  check, anyone registering a victim's email at the IdP could claim
  the victim's pre-provisioned account.
- **Auto-provisioning is off by default** and additionally requires a
  namespaced `organization_slug` claim + an active organization match. Unknown
  identities get a uniform 403 — no account existence leaks.
- **Authorization is never read from the token.** Roles/permissions
  come from the database per request (60 s cache), so demotions and
  suspensions take effect without waiting for token expiry.
- **Tenant isolation** is unchanged: the principal's `tenantId` comes
  from the local user record, not from claims.

## Logging rules (enforced in code)

Logged: authentication success/failure (user id, reason class),
first-login provisioning, identity linking, profile syncs, JWT
validation failures.

Never logged: tokens, authorization headers, cookies, passwords
(none exist). pino redaction strips `authorization` and `cookie`
headers at the transport level; the guard logs only error classes.

## Session security (web)

- Encrypted, HttpOnly session cookies (`AUTH0_SECRET`, 32-byte key).
- Authorization Code + PKCE; state and nonce handled by the SDK.
- Logout hits Auth0's `end_session_endpoint` via the SDK (`/auth/logout`).
- HTTPS-only assumption in production; secure cookies enforced by the
  SDK when `APP_BASE_URL` is HTTPS.

## Residual risks / notes

- Auth0 availability becomes a login dependency; cached sessions keep
  working until token expiry. JWKS responses are cached by `jose`
  (kid rotation tolerant).
- The platform trusts Auth0's `email_verified` flag — keep email
  verification enforced in the Auth0 connection settings.
- DPoP / sender-constrained tokens are supported by the SDK but not
  enabled; evaluate during mobile hardening.
