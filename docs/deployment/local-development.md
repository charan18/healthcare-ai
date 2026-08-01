# Local Development Guide

Full guide to getting the healthcare-workforce-platform running locally,
including Auth0 setup.

---

## Prerequisites

| Tool                    | Version                | Install                                           |
| ----------------------- | ---------------------- | ------------------------------------------------- |
| Node.js                 | ≥ 20.11 (see `.nvmrc`) | `nvm install` or [nodejs.org](https://nodejs.org) |
| pnpm                    | ≥ 9                    | `corepack enable`                                 |
| Docker + Docker Compose | any recent             | [docker.com](https://docker.com)                  |

```bash
corepack enable   # activates the pnpm version pinned in package.json
```

---

## Quick start (automated)

```bash
git clone <repo> && cd healthcare-workforce-platform
corepack enable
./infra/scripts/setup.sh
```

The setup script:

1. Copies `.env.example` to `.env` for both apps.
2. Installs dependencies (`pnpm install`).
3. Starts PostgreSQL and Redis via Docker Compose.
4. Generates the Prisma client and applies migrations.
5. Seeds the database (idempotent).

After setup, configure Auth0 (see below), then `pnpm dev`.

---

## Manual setup

```bash
cp apps/api/.env.example apps/api/.env
cp apps/web/.env.example apps/web/.env

pnpm install

# Start backing services
docker compose -f infra/docker/docker-compose.yml up -d postgres redis

# Database
pnpm db:generate     # generate Prisma client
pnpm db:migrate      # create + apply migrations
pnpm db:seed         # seed permissions, roles, platform + demo accounts

# Start apps with hot reload
pnpm dev
```

---

## Auth0 setup (required for sign-in)

> Estimated time: 15 minutes.

### 1. Create the API (token audience)

Auth0 Dashboard → **Applications → APIs → Create API**:

- **Identifier**: `https://api.hwp.blueorbit.dev/dev` (use `/prod` for production)
- **Signing algorithm**: RS256

Copy the identifier into `apps/api/.env` as `AUTH0_AUDIENCE` and into
`apps/web/.env` as `AUTH0_AUDIENCE`.

### 2. Create the web application

Dashboard → **Applications → Create Application → Regular Web Application**:

- **Allowed Callback URLs**: `http://localhost:3000/auth/callback`
- **Allowed Logout URLs**: `http://localhost:3000`
- **Allowed Web Origins**: `http://localhost:3000`

Copy `Domain`, `Client ID`, `Client Secret` into `apps/web/.env`.

Generate the session cookie secret:

```bash
openssl rand -hex 32   # → AUTH0_SECRET in apps/web/.env
```

### 3. Enrich tokens with email claims

Dashboard → **Actions → Flows → Login → Custom → +**:

```js
exports.onExecutePostLogin = async (event, api) => {
  const namespace = "https://hwp.blueorbit.dev"; // must match AUTH0_CLAIMS_NAMESPACE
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
};
```

Deploy and add to the Login flow.

### 4. Create sign-in users

Dashboard → **User Management → Users → Create User** with the seeded emails.
Mark each email as verified (or send a verification email).

### 5. Configure env files

`apps/api/.env`:

```bash
AUTH0_ISSUER_URL=https://<your-tenant>.us.auth0.com/
AUTH0_AUDIENCE=https://api.hwp.blueorbit.dev/dev
AUTH0_CLAIMS_NAMESPACE=https://hwp.blueorbit.dev
IAM_AUTO_PROVISION=false
```

`apps/web/.env`:

```bash
AUTH0_DOMAIN=<your-tenant>.us.auth0.com
AUTH0_CLIENT_ID=<client-id>
AUTH0_CLIENT_SECRET=<client-secret>
AUTH0_SECRET=<openssl-rand-hex-32>
AUTH0_AUDIENCE=https://api.hwp.blueorbit.dev/dev
APP_BASE_URL=http://localhost:3000
NEXT_PUBLIC_API_URL=http://localhost:4000
```

Full Auth0 checklist: [docs/iam/auth0-setup-guide.md](../iam/auth0-setup-guide.md).  
Troubleshooting: [docs/iam/troubleshooting.md](../iam/troubleshooting.md).

---

## Seeded development accounts

After `pnpm db:seed`, these accounts exist. Create matching users in Auth0
with the same emails (mark as verified):

| Email                           | Role           | Org                   |
| ------------------------------- | -------------- | --------------------- |
| `admin@blueorbit.local`         | Platform Admin | Platform              |
| `admin@citygeneral.example`     | Hospital Admin | City General Hospital |
| `scheduler@citygeneral.example` | Scheduler      | City General Hospital |

On first login, the Auth0 identity is linked to the seeded account by
verified email automatically.

---

## Daily development workflow

```bash
# Start backing services (if not already running)
docker compose -f infra/docker/docker-compose.yml up -d postgres redis

# Start all apps with hot reload
pnpm dev

# Or start individually
pnpm dev:api    # http://localhost:4000 — health at /api/v1/health
pnpm dev:web    # http://localhost:3000
```

### Database commands

```bash
pnpm db:generate      # regenerate Prisma client after schema change
pnpm db:migrate       # create + apply new migration (dev)
pnpm db:push          # push schema without migration file (dev only, never in CI)
pnpm db:seed          # reseed (idempotent)
pnpm db:studio        # Prisma Studio at localhost:5555
infra/scripts/reset-db.sh   # DESTRUCTIVE: drop + recreate + migrate + seed
```

---

## Running tests

```bash
pnpm test                          # all unit tests
pnpm --filter=@hwp/api test:e2e   # API e2e (requires postgres + redis)
```

---

## Troubleshooting

| Symptom                                                       | Fix                                                                                             |
| ------------------------------------------------------------- | ----------------------------------------------------------------------------------------------- |
| `pnpm: command not found`                                     | `corepack enable`                                                                               |
| Typecheck: `Module '"@prisma/client"' has no exported member` | Run `pnpm db:generate` — Prisma client is stale                                                 |
| API fails with "Invalid environment configuration"            | Check `apps/api/.env` against `.env.example`; error message lists every invalid variable        |
| Prisma can't reach the database                               | Ensure Postgres is up: `docker compose -f infra/docker/docker-compose.yml ps`                   |
| Port already in use (3000/4000/5432/6379)                     | Stop the conflicting process or change the port in `.env` / compose                             |
| Web status page shows "API unreachable"                       | Start the API (`pnpm dev:api`) and verify `NEXT_PUBLIC_API_URL`                                 |
| Sign-in redirects back to landing page                        | Auth0 env mismatch in `apps/web/.env` — check `AUTH0_DOMAIN`, `AUTH0_CLIENT_ID`, `APP_BASE_URL` |
| API returns 401 with a valid Auth0 session                    | `AUTH0_AUDIENCE` / `AUTH0_ISSUER_URL` mismatch between API and Auth0 dashboard                  |
| 403 on first login (user not found)                           | User email not seeded — run `pnpm db:seed`                                                      |
| Stale dependencies after pulling                              | `pnpm install` — lockfile changed                                                               |
| Auth0 Login Action not firing                                 | Check the action is in the Login flow (drag to the flow in Auth0 dashboard)                     |
