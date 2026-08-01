#!/usr/bin/env bash
#
# One-command local environment setup.
# Usage: ./infra/scripts/setup.sh
set -euo pipefail

echo "==> Copying environment files (skipped if present)"
[ -f apps/api/.env ] || cp apps/api/.env.example apps/api/.env
[ -f apps/web/.env ] || cp apps/web/.env.example apps/web/.env

echo "==> Installing dependencies"
corepack enable
pnpm install

echo "==> Starting PostgreSQL and Redis"
docker compose -f infra/docker/docker-compose.yml up -d postgres redis

echo "==> Waiting for PostgreSQL to accept connections"
until docker compose -f infra/docker/docker-compose.yml exec -T postgres pg_isready -U hwp -d hwp >/dev/null 2>&1; do
  sleep 1
done

echo "==> Generating the Prisma client"
pnpm --filter=@hwp/api db:generate

echo "==> Applying database migrations"
pnpm --filter=@hwp/api db:migrate:deploy

echo "==> Seeding roles, permissions and development accounts"
pnpm --filter=@hwp/api db:seed

echo ""
echo "Setup complete."
echo ""
echo "Before starting, configure Auth0 (docs/iam/auth0-setup-guide.md):"
echo "  - apps/api/.env: AUTH0_ISSUER_URL, AUTH0_AUDIENCE"
echo "  - apps/web/.env: AUTH0_DOMAIN, AUTH0_CLIENT_ID, AUTH0_CLIENT_SECRET,"
echo "                   AUTH0_SECRET, APP_BASE_URL, AUTH0_AUDIENCE"
echo ""
echo "Then start the platform with:"
echo "  pnpm dev        # API on :4000, web on :3000"
