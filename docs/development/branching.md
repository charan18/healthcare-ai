# Branch Strategy

---

## Branch types

| Branch                   | Description                                                                 |
| ------------------------ | --------------------------------------------------------------------------- |
| `main`                   | Production-ready. Protected, releases tagged here. Direct pushes forbidden. |
| `develop`                | Integration branch for the current sprint. CI must be green.                |
| `feat/<scope>-<summary>` | Feature branches. Branch from `develop`, PR into `develop`.                 |
| `fix/<scope>-<summary>`  | Bug-fix branches. Same workflow as `feat/`.                                 |
| `docs/<summary>`         | Documentation-only changes. CI green, no code changes.                      |
| `chore/<summary>`        | Dependency upgrades, tooling changes. No business logic.                    |
| `hotfix/<summary>`       | Emergency fixes. Branch from `main`, PR into `main` AND `develop`.          |

---

## Rules

- **Never commit directly to `main` or `develop`**.
- **Keep branches short-lived** — ideally closed within the sprint.
- **One feature per branch** — do not bundle unrelated changes.
- **Rebase on `develop`** before opening a PR if the branch has diverged.
- **Linear history preferred** — squash-merge to `develop`, rebase onto `main`
  for releases.

---

## Examples

```bash
git checkout develop && git pull
git checkout -b feat/api-shifts-crud
git checkout -b fix/web-auth-redirect-loop
git checkout -b docs/sprint-m-maturity
git checkout -b chore/upgrade-nestjs-11
```

---

## Release flow

1. `develop` passes all quality gates.
2. Maintainer opens a PR from `develop` → `main`.
3. PR is reviewed, CI passes.
4. Merged to `main`.
5. Tag: `git tag -a v1.X.0 -m "Sprint N" && git push --tags`

---

## Hotfix flow

```bash
git checkout main
git checkout -b hotfix/fix-critical-security-issue
# fix, commit
git checkout main && git merge hotfix/...   # fast-forward or PR
git checkout develop && git merge hotfix/...
```
