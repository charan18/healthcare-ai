# Docker Deployment

## Local development (recommended)

Run only the backing services in Docker; run the apps with pnpm for hot
reload:

```bash
./infra/scripts/setup.sh   # one-time: env files, deps, services, schema
pnpm dev                   # API :4000 + web :3000
```

## Full stack in Docker

```bash
pnpm docker:up     # builds and starts postgres, redis, api, web
pnpm docker:logs   # follow logs
pnpm docker:down   # stop everything
```

| Service | URL                                 |
| ------- | ----------------------------------- |
| Web     | http://localhost:3000               |
| API     | http://localhost:4000/api/v1/health |

## Images

Both images are multi-stage and built from the monorepo root with
`turbo prune --docker`, so each image ships only the dependencies of its
app. Runners are non-root (`nestjs` / `nextjs` users).

```bash
docker build -f apps/api/Dockerfile -t hwp-api .
docker build -f apps/web/Dockerfile -t hwp-web .
```

## Production notes

- Put nginx (`infra/nginx/nginx.conf`) or a cloud load balancer in front;
  terminate TLS there.
- Provide configuration via environment — the API refuses to boot on
  invalid env (see `apps/api/.env.example`).
- Apply migrations with `pnpm --filter=@hwp/api db:migrate:deploy` as a
  release step before rolling out new API instances.
