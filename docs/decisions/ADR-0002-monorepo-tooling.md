# ADR-0002: Turborepo + pnpm monorepo

- Status: accepted
- Date: 2026-07-30

## Context

API (NestJS), web (Next.js) and future mobile (Expo) must share types,
utilities and the API client. Divergent copies of the API contract are the
single biggest source of production bugs in multi-client systems.

## Decision

Turborepo with pnpm workspaces. Shared code lives in `packages/*`
(`types`, `utils`, `api-client`, `tsconfig`, `eslint-config`) and is
consumed as workspace dependencies.

## Consequences

- One lockfile, one dependency graph, content-addressed build cache.
- Docker images use `turbo prune --docker` so each image contains only
  what it needs.
- Mobile joins as `apps/mobile` and consumes the same packages unchanged.
