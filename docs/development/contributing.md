# Contributing Guide

---

## Before you start

1. Read [docs/ARCHITECTURE_LOCK.md](../ARCHITECTURE_LOCK.md) — these rules
   cannot be bypassed.
2. Read [docs/AI_DEVELOPMENT_GUIDELINES.md](../AI_DEVELOPMENT_GUIDELINES.md) —
   the patterns every piece of new code must follow.
3. Read the sprint context in [docs/sprints/](../sprints/) to understand what
   has been built and why.

---

## Workflow

1. **Branch from `develop`** (never from `main`).

   ```bash
   git checkout develop && git pull
   git checkout -b feat/<scope>-<summary>
   ```

2. **Make changes** following the coding standards and architecture rules.

3. **Run quality checks locally** before pushing:

   ```bash
   pnpm lint
   pnpm typecheck
   pnpm test
   pnpm build
   ```

4. **Push and open a PR** against `develop`.
   - Fill in the PR template (`.github/PULL_REQUEST_TEMPLATE.md`).
   - Link any related issues.
   - Ensure CI is green before requesting review.

5. **Address review feedback** in new commits (do not force-push after
   review has started).

6. **Merge** — maintainer squash-merges to `develop` when approved and green.

---

## PR requirements

- Commit messages follow [conventional commits](commit-conventions.md).
- All quality gates pass: lint, typecheck, unit tests, e2e tests, build.
- New features include unit tests (service) and e2e tests (route group).
- New database tables are documented in `docs/database/schema.md`.
- New endpoints are documented in the appropriate `docs/api/*.md`.
- New architecture decisions have an ADR in `docs/adr/`.
- No `TODO`, `FIXME` or placeholder code left in submitted files.
- The PR description explains **what** changed and **why**, not just how.

---

## What to do when you're stuck

- Check the existing module that is closest to what you're building. The
  codebase is the ground truth.
- Check `docs/AI_DEVELOPMENT_GUIDELINES.md` for the pattern you need.
- Check the ADRs in `docs/adr/` for the decision rationale.
- Open a discussion issue before implementing a large change that might
  conflict with the architecture.

---

## Reporting bugs

Use the bug report issue template (`.github/ISSUE_TEMPLATE/bug_report.md`).
Include `x-request-id` from the response if the bug is a server error.

## Requesting features

Use the feature request template (`.github/ISSUE_TEMPLATE/feature_request.md`).
Frame requests in terms of user outcomes, not implementation.
