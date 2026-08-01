## Summary

<!-- What does this PR do? Explain the change and why it is needed. -->

## Type of change

- [ ] Feature (`feat`)
- [ ] Bug fix (`fix`)
- [ ] Documentation (`docs`)
- [ ] Refactoring (`refactor`)
- [ ] Tests (`test`)
- [ ] Infrastructure / tooling (`chore`, `ci`, `infra`)

## Related issues

<!-- Closes #, Refs # -->

## Architecture compliance

- [ ] Business logic is in the **service layer** (not controller or repository)
- [ ] New routes use `@RequirePermissions(...)` — not `@Roles(...)` unless SYSTEM-scope
- [ ] Organization id comes from `@CurrentOrganization()` guard context — not client input
- [ ] Domain events published for every mutation (PII-free metadata)
- [ ] No `TODO`, `FIXME` or placeholder code left in submitted files
- [ ] No `any` without an explanatory inline comment
- [ ] No Prisma in controllers or business logic in repositories

If any of the above do not apply, explain why:

## Database changes

- [ ] No database changes
- [ ] Migration included and named descriptively
- [ ] Migration is backward-compatible (additive only — no drops without prior column-agnostic deploy)
- [ ] Seed updated if new permissions/roles added

## Tests

- [ ] Unit tests cover: happy path, conflict/not-found, permission gates, state machine transitions
- [ ] e2e tests cover: 401 unauthenticated, 403 permission denied, 403 tenant isolation, 200 happy path
- [ ] `pnpm test` passes
- [ ] `pnpm test:e2e` passes

## Documentation

- [ ] No documentation required
- [ ] `docs/database/schema.md` updated (new tables)
- [ ] `docs/api/*.md` updated (new endpoints)
- [ ] `docs/architecture/events.md` updated (new domain events)
- [ ] `docs/api/authorization.md` updated (new permissions)
- [ ] ADR written in `docs/adr/` (if architectural decision)
- [ ] Sprint doc updated in `docs/sprints/`

## Quality gates

- [ ] `pnpm lint` — green
- [ ] `pnpm typecheck` — green
- [ ] `pnpm test` — green
- [ ] `pnpm build` — green

## Breaking changes

- [ ] No breaking changes
- [ ] Breaking change — described in commit message footer (`BREAKING CHANGE: ...`) and noted here:
