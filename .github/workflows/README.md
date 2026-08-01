# Continuous Integration

Runs on every push and pull request targeting `main` or `develop`.

## Jobs

1. **quality** — install (frozen lockfile) → Prisma generate → lint → typecheck → unit tests
2. **e2e** — API e2e tests against Postgres and Redis service containers
3. **build** — full monorepo build (gated on quality)

Local equivalent:

```bash
pnpm install --frozen-lockfile
pnpm db:generate
pnpm lint && pnpm typecheck && pnpm test
pnpm --filter=@hwp/api test:e2e
pnpm build
```
