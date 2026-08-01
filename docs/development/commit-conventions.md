# Commit Conventions

The repository uses [Conventional Commits](https://www.conventionalcommits.org)
enforced by `commitlint` (runs on every commit via Husky).

---

## Format

```
<type>(<scope>): <description>

[optional body]

[optional footer(s)]
```

### Types

| Type       | Use for                                   |
| ---------- | ----------------------------------------- |
| `feat`     | New feature or behaviour                  |
| `fix`      | Bug fix                                   |
| `docs`     | Documentation only                        |
| `refactor` | Code restructure without behaviour change |
| `test`     | Adding or fixing tests                    |
| `chore`    | Dependency updates, tooling, config       |
| `ci`       | CI/CD pipeline changes                    |
| `perf`     | Performance improvement                   |
| `style`    | Formatting (Prettier, no logic change)    |
| `revert`   | Reverts a previous commit                 |

### Scopes

Use the affected workspace or concern:

| Scope        | Applies to                        |
| ------------ | --------------------------------- |
| `api`        | `apps/api`                        |
| `web`        | `apps/web`                        |
| `types`      | `packages/types`                  |
| `utils`      | `packages/utils`                  |
| `api-client` | `packages/api-client`             |
| `infra`      | `infra/` (Docker, nginx, scripts) |
| `docs`       | `docs/`                           |
| `ci`         | `.github/workflows/`              |
| `db`         | Prisma schema or migrations       |

---

## Examples

```bash
feat(api): add workforce availability endpoint
fix(web): correct organization switcher persistence
docs: add Sprint M maturity sprint record
refactor(api): extract VerificationService from ProfessionalsService
test(api): add e2e tests for workforce tenant isolation
chore: upgrade nestjs to 11.x
ci: add e2e job to GitHub Actions
db: add indexes to professional_credential table
feat(api)!: remove deprecated single-role membership endpoint
```

### Breaking changes

Append `!` after the type+scope and explain in the footer:

```
feat(api)!: replace single-role endpoint with multi-role assignment

BREAKING CHANGE: PATCH /organizations/:orgId/members/:membershipId/role
is removed. Use PUT /organizations/:orgId/members/:membershipId/roles
with { roles: RoleKey[] } instead.
```

---

## Description rules

- Use present tense imperative: "add", "fix", "update" — not "added", "fixed".
- Start with a lowercase letter.
- No period at the end.
- Keep under 72 characters.

## Body rules

- Wrap at 72 characters.
- Explain **what** and **why**, not how.
- Reference issues: `Closes #42`, `Refs #17`.

---

## Commitlint config

See `commitlint.config.js` in the repo root. Runs automatically via Husky on
`commit-msg`.
