# Production Deployment Guide

---

## Architecture

```
Internet
  │ HTTPS
  ▼
Nginx (reverse proxy / SSL termination)
  ├── /          → apps/web (Next.js, port 3000)
  └── /api/*     → apps/api (NestJS, port 4000)

Backing services:
  PostgreSQL 16    (managed or self-hosted)
  Redis 7          (managed or self-hosted)
```

---

## Docker images

Multi-stage Dockerfiles in each app use `turbo prune` to produce a minimal
image with only the files needed for that app.

```bash
# Build images
docker build -f apps/api/Dockerfile -t hwp-api:latest .
docker build -f apps/web/Dockerfile -t hwp-web:latest .

# Or build with Docker Compose
docker compose -f infra/docker/docker-compose.yml build
```

Images run as a **non-root user** (uid 1001). Never override this in
production.

---

## Deployment steps

1. **Provision infrastructure**: PostgreSQL 16, Redis 7, compute for API and
   web containers, nginx (or cloud load balancer with TLS).

2. **Set environment variables** in the hosting platform's secrets store.
   See [docs/deployment/environments.md](environments.md) for the full list.

3. **Apply migrations before rolling out the new app version**:

   ```bash
   # Run in a migration job / init container before starting the API container
   prisma migrate deploy
   ```

   Never run `prisma migrate dev` or `db push` in production.

4. **Run the seed** on first deployment and after adding new permissions:

   ```bash
   npx ts-node apps/api/prisma/seed.ts
   # or via the package script if accessible
   pnpm --filter=@hwp/api db:seed
   ```

   The seed is idempotent — safe to run on every deployment.

5. **Start containers**: the API and web containers start automatically after
   the migration job completes.

6. **Verify health**:
   ```bash
   curl https://api.hwp.blueorbit.dev/api/v1/health
   ```
   Should return `{ "status": "ok" }` with database and Redis both `up`.

---

## Auth0 production checklist

- [ ] Separate Auth0 tenant (or at minimum separate API identifier and
      application) from development.
- [ ] Production callback, logout and web-origin URLs registered in Auth0.
- [ ] `APP_BASE_URL` set to the public HTTPS origin.
- [ ] `AUTH0_SECRET` unique per environment, sourced from a secrets manager —
      never committed.
- [ ] Login Action deployed to the production tenant with the same
      `AUTH0_CLAIMS_NAMESPACE` as the API config.
- [ ] MFA policy (Auth0 Guardian) enabled for hospital admin accounts —
      enforced at Auth0, transparent to the platform.
- [ ] `IAM_AUTO_PROVISION=false` unless invitations explicitly rely on it.
- [ ] Token lifetime: Auth0 default (24 h) is acceptable; the platform treats
      every token as untrusted input regardless.

---

## Zero-downtime deployments

The API is stateless (all state in PostgreSQL and Redis). Rolling deployments
are safe provided:

1. The new version's migrations are backward-compatible with the previous
   version (additive-only: new columns nullable, no drops without a
   preceding column-agnostic deploy).
2. Migrations are applied before the new version goes live (init container
   pattern).

---

## Rollback

If a release must be rolled back:

1. Roll back the container image to the previous tag.
2. If the migration was not destructive: no schema action required.
3. If the migration dropped or renamed columns: restore from a pre-migration
   snapshot. This is why destructive migrations require a maintenance window.

---

## Monitoring

- **Liveness**: `GET /api/v1/health` — checks PostgreSQL and Redis connectivity.
- **Logs**: structured JSON (pino). Pipe to Loki, CloudWatch, or Datadog.
  `x-request-id` correlates request logs across API responses.
- **Metrics**: Prometheus endpoint is planned (Sprint 9 hardening).

---

## Docker Compose (full stack)

For a single-server deployment or staging:

```bash
docker compose -f infra/docker/docker-compose.yml up -d
```

This starts: postgres, redis, api, web, nginx, and mailpit (dev only).
For production, remove mailpit and replace the nginx config with your
SSL-terminating reverse proxy.

See [docker.md](docker.md) for Docker Compose details.
