# Coding Standards

These standards apply to all code in the `healthcare-workforce-platform`
monorepo. They are enforced by ESLint, Prettier, TypeScript strict mode, and
code review.

---

## TypeScript

- **Strict mode everywhere.** All `tsconfig` files extend the shared
  `@hwp/tsconfig/base.json` which enables `strict: true`.
- **No `any` without justification.** If you need `any` at an adapter
  boundary, add an inline comment explaining why and date it.
- **No `ts-ignore` or `ts-expect-error` without a comment** explaining the
  root cause and what will fix it.
- **Explicit return types on public API methods.** Service and repository
  methods should have explicit return types.
- **Use `unknown` over `any`** when the type is genuinely unknown — it
  forces the caller to narrow before using.

## Formatting

Prettier is the formatter. Configuration is in `package.json` (root).
Never manually format — let Prettier do it.

```bash
pnpm format          # write
pnpm format:check    # check (used in CI)
```

Husky + lint-staged runs `prettier --write` on staged files before each commit.

## Linting

ESLint with `@hwp/eslint-config` rules. Run:

```bash
pnpm lint
```

Zero warnings policy — treat warnings as errors in CI.

## Imports

- Use relative imports for files within the same module.
- Use `@hwp/*` package imports for shared packages.
- Do NOT use NestJS module path aliases (e.g. `@api/...`) — they add
  configuration complexity without benefit in a monorepo with proper
  workspace resolution.
- Keep imports sorted (enforced by the ESLint import plugin).
- No barrel files (`index.ts`) in feature modules — they create circular
  dependency risk and obscure what a module exports.

## Naming conventions

See [docs/AI_DEVELOPMENT_GUIDELINES.md](../AI_DEVELOPMENT_GUIDELINES.md#8-naming-conventions)
for the full naming table.

Quick reference:

- Classes: `PascalCase`
- Files: `kebab-case.ts`
- Variables/functions: `camelCase`
- Constants/enums: `SCREAMING_SNAKE_CASE`
- Database tables: `snake_case` (Prisma `@map`)

## Comments

Write comments that explain **why**, not what. The code already shows what.

```typescript
// BAD: Creates a new professional
// GOOD: Profession configuration determines whether a registration is required
//       before the professional can be assigned to shifts (ADR-0008)
```

Do not leave TODO, FIXME or placeholder comments in committed code. Turn them
into GitHub issues.

## Error handling

- Throw NestJS HTTP exceptions from services (`NotFoundException`,
  `ConflictException`, `UnprocessableEntityException`).
- Never catch and silently swallow exceptions in services — let them
  propagate to the global `HttpExceptionFilter`.
- Audit failures (writing to `audit_events`) are the only exception: they are
  logged and swallowed so they never break business operations.
- Include a meaningful message in every exception for the server log.

## Security-sensitive patterns

- Never log PII (email addresses, names, tokens, authorization headers).
- Always validate organization context from `@CurrentOrganization()`, never
  from request params passed directly to repositories.
- Always validate foreign key ownership before mutating (a professional's
  org must match the current org context).
