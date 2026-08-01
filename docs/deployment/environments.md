# Environment Variables Reference

All environment variables for `apps/api` and `apps/web`. No secrets are ever
committed — `.env` is git-ignored. `.env.example` files document every
required variable with placeholders.

The API validates its environment with Zod at boot
(`apps/api/src/config/env.validation.ts`) and refuses to start on invalid
configuration. The error message lists every invalid variable.

---

## `apps/api` environment variables

| Variable                           | Required | Default       | Description                                                                                  |
| ---------------------------------- | -------- | ------------- | -------------------------------------------------------------------------------------------- |
| `DATABASE_URL`                     | Yes      | —             | PostgreSQL connection string (`postgresql://user:pass@host:5432/db`)                         |
| `REDIS_HOST`                       | Yes      | —             | Redis hostname                                                                               |
| `REDIS_PORT`                       | No       | `6379`        | Redis port                                                                                   |
| `NODE_ENV`                         | No       | `development` | `development` \| `production` \| `test`                                                      |
| `PORT`                             | No       | `4000`        | API listen port                                                                              |
| `CORS_ORIGINS`                     | Yes      | —             | Comma-separated allowed origins (e.g. `http://localhost:3000`)                               |
| `LOG_LEVEL`                        | No       | `info`        | pino log level: `fatal` \| `error` \| `warn` \| `info` \| `debug` \| `trace`                 |
| `THROTTLE_TTL_MS`                  | No       | `60000`       | Rate limit window in milliseconds                                                            |
| `THROTTLE_LIMIT`                   | No       | `100`         | Max requests per window                                                                      |
| `AUTH0_ISSUER_URL`                 | Yes      | —             | Auth0 tenant issuer URL (e.g. `https://your-tenant.us.auth0.com/`) — trailing slash required |
| `AUTH0_AUDIENCE`                   | Yes      | —             | Auth0 API identifier (same as web)                                                           |
| `AUTH0_CLAIMS_NAMESPACE`           | Yes      | —             | Namespace for custom token claims (e.g. `https://hwp.blueorbit.dev`)                         |
| `IAM_AUTO_PROVISION`               | No       | `false`       | Auto-provision unknown identities on first login (requires `organization_slug` claim)        |
| `WEB_BASE_URL`                     | Yes      | —             | Web app base URL (used in invitation links)                                                  |
| `INVITATION_TTL_HOURS`             | No       | `72`          | Invitation token lifetime in hours                                                           |
| `ALLOW_SELF_SERVICE_ORGANIZATIONS` | No       | `true`        | Allow any authenticated user to found an organization                                        |

---

## `apps/web` environment variables

| Variable              | Required | Default | Description                                                         |
| --------------------- | -------- | ------- | ------------------------------------------------------------------- |
| `AUTH0_DOMAIN`        | Yes      | —       | Auth0 tenant domain (e.g. `your-tenant.us.auth0.com`)               |
| `AUTH0_CLIENT_ID`     | Yes      | —       | Regular Web Application client ID                                   |
| `AUTH0_CLIENT_SECRET` | Yes      | —       | Regular Web Application client secret                               |
| `AUTH0_SECRET`        | Yes      | —       | Session cookie encryption key (32-byte hex: `openssl rand -hex 32`) |
| `AUTH0_AUDIENCE`      | Yes      | —       | Auth0 API identifier (same as API)                                  |
| `APP_BASE_URL`        | Yes      | —       | Public app URL for Auth0 callbacks (e.g. `http://localhost:3000`)   |
| `NEXT_PUBLIC_API_URL` | Yes      | —       | API base URL (inlined at build time, e.g. `http://localhost:4000`)  |

---

## Notes

- `AUTH0_AUDIENCE` must be identical in both apps and must match the Auth0 API
  identifier exactly (including trailing slash or path if used).
- `AUTH0_ISSUER_URL` must end with a trailing slash (`https://tenant.auth0.com/`).
- `AUTH0_CLAIMS_NAMESPACE` must match the namespace used in the Auth0 Login
  Action (see [docs/architecture/authentication.md](../architecture/authentication.md)).
- `NEXT_PUBLIC_*` variables are inlined at Next.js **build time** — rebuild
  the web app when this variable changes.
- Never commit `.env` files. Use the hosting platform's secret store for
  production values (Railway secrets, AWS Parameter Store, GCP Secret Manager,
  etc.).

---

## Example `.env` files

See `apps/api/.env.example` and `apps/web/.env.example` in the repository.
These contain all variables with placeholder values and comments explaining
each one.
