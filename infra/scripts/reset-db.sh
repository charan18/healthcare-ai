#!/usr/bin/env bash
#
# Destructively reset the local development database.
# Usage: ./infra/scripts/reset-db.sh
set -euo pipefail

echo "WARNING: this destroys all local data in the hwp database."
read -r -p "Type 'reset' to continue: " confirmation
[ "$confirmation" = "reset" ] || { echo "Aborted."; exit 1; }

docker compose -f infra/docker/docker-compose.yml exec -T postgres \
  psql -U hwp -d hwp -c "DROP SCHEMA public CASCADE; CREATE SCHEMA public;"

pnpm --filter=@hwp/api db:migrate:deploy
pnpm --filter=@hwp/api db:seed

echo "Database reset complete."
