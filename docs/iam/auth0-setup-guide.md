# Auth0 Setup Guide

Everything the platform needs from an Auth0 tenant, for local
development and production. Estimated time: 15 minutes.

## 1. Create the API (token audience)

Dashboard → **Applications → APIs → Create API**:

- **Identifier**: `https://api.hwp.blueorbit.dev` (dev and prod should
  use distinct identifiers, e.g. `…/dev` vs `…/prod`)
- **Signing algorithm**: RS256 (default)

Copy the identifier into both apps as `AUTH0_AUDIENCE`.

## 2. Create the web application

Dashboard → **Applications → Create Application → Regular Web
Application**:

- **Allowed Callback URLs**:
  `http://localhost:3000/auth/callback` (add your production URL too)
- **Allowed Logout URLs**: `http://localhost:3000` (+ production)
- **Allowed Web Origins**: `http://localhost:3000` (+ production)

Copy `Domain`, `Client ID`, `Client Secret` into `apps/web/.env`.

Generate the cookie secret:

```bash
openssl rand -hex 32   # → AUTH0_SECRET in apps/web/.env
```

## 3. Enrich tokens with profile + organization claims

Access tokens for a custom API audience contain only `sub` + scopes by
default. The platform needs `email` (required for account linking) and
optionally `organization_slug` (only if you use auto-provisioning).
Dashboard → **Actions → Flows → Login → Custom → +**:

```js
exports.onExecutePostLogin = async (event, api) => {
  const namespace = "https://hwp.blueorbit.dev"; // AUTH0_CLAIMS_NAMESPACE
  api.accessToken.setCustomClaim(`${namespace}/email`, event.user.email);
  api.accessToken.setCustomClaim(
    `${namespace}/email_verified`,
    event.user.email_verified,
  );
  api.accessToken.setCustomClaim(
    `${namespace}/first_name`,
    event.user.given_name ?? null,
  );
  api.accessToken.setCustomClaim(
    `${namespace}/last_name`,
    event.user.family_name ?? null,
  );
  // Only when the user belongs to exactly one known organization:
  // api.accessToken.setCustomClaim(`${namespace}/organization_slug`, "city-general-hospital");
};
```

Deploy the action and add it to the Login flow. Note: this claim
pass-through is plumbing, not business logic — organization resolution and
all decisions happen in the API (`IdentitySyncService`).

## 4. Create sign-in users

Dashboard → **User Management → Users → Create User** with emails
matching the seeded accounts (send a verification email, or tick
**Mark email as verified** for development):

| Email                           | Links to                               |
| ------------------------------- | -------------------------------------- |
| `admin@blueorbit.local`         | Platform Admin (platform organization) |
| `admin@citygeneral.example`     | Hospital Admin (demo hospital)         |
| `scheduler@citygeneral.example` | Scheduler (demo hospital)              |

On first login the verified email links the Auth0 identity to the
seeded account automatically. Unverified emails are rejected by design
(linking without proof of mailbox ownership would be account takeover).

## 5. Configure the apps

`apps/api/.env`:

```bash
AUTH0_ISSUER_URL=https://<your-tenant>.us.auth0.com/
AUTH0_AUDIENCE=https://api.hwp.blueorbit.dev
IAM_AUTO_PROVISION=false
```

`apps/web/.env`: see `apps/web/.env.example` (all values required).

Then:

```bash
docker compose -f infra/docker/docker-compose.yml up -d postgres redis
pnpm --filter=@hwp/api db:migrate:deploy && pnpm --filter=@hwp/api db:seed
pnpm dev
```

Sign in at `http://localhost:3000` → **Sign in**.

## 6. Production rollout checklist

- [ ] Separate Auth0 tenant (or at minimum separate API identifier +
      application) per environment.
- [ ] Production callback/logout/web-origin URLs registered; `APP_BASE_URL`
      set to the public HTTPS origin.
- [ ] `AUTH0_SECRET` unique per environment, from a secrets manager —
      never committed.
- [ ] Login Action deployed with the **same namespace** as the API's
      `AUTH0_CLAIMS_NAMESPACE`.
- [ ] MFA policy (Auth0 Guardian) enabled for hospital admin roles —
      enforced at Auth0, transparent to the platform.
- [ ] `IAM_AUTO_PROVISION=false` unless invitations explicitly rely on it.
- [ ] Apply the destructive schema migration during a maintenance window
      (it drops credential tables — see docs/database/identity-schema.md).
- [ ] Token lifetime: Auth0 default (24 h) is acceptable; the platform
      treats every token as untrusted input regardless.

## Mobile (React Native / Expo — future)

Use `react-native-auth0` with the same API audience. The API contract
is identical (Bearer RS256 tokens) — no backend change is required.
