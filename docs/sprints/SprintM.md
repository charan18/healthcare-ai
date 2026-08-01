# Sprint M — Repository Maturity

**Type:** Documentation and repository standards (zero business logic changes)  
**Goal:** Bring the repository documentation, developer tooling, and structural
standards to a level appropriate for a production healthcare platform — one that
any engineer can onboard to in under an hour.  
**Status:** Complete  
**Branch:** `cursor/repository-maturity-standards-a93b`

---

## Objectives

1. Establish a canonical documentation structure under `docs/` that mirrors the
   architecture and is easy to navigate.
2. Write an `ARCHITECTURE_LOCK.md` capturing the irreversible decisions that must
   not be changed without a new ADR.
3. Write `AI_DEVELOPMENT_GUIDELINES.md` so AI coding agents and new contributors
   follow the same architectural rules as the existing codebase.
4. Write product documentation (vision, personas, roadmap, domain glossary,
   non-functional requirements).
5. Rewrite the root `README.md` to be lean and link to the detailed docs.
6. Create `.github/` templates (PR template, CODEOWNERS, issue templates) to
   standardize contributions.
7. Add ADR-0009 deferring the `packages/api-client` → `packages/sdk` rename.
8. Fix all internal broken links caused by the `docs/decisions/` → `docs/adr/`
   migration and other moves.

---

## Deliverables

### Files Created

| Path                                                  | Description                                              |
| ----------------------------------------------------- | -------------------------------------------------------- |
| `docs/README_INDEX.md`                                | Master documentation index                               |
| `docs/ARCHITECTURE_LOCK.md`                           | Locked architectural decisions                           |
| `docs/AI_DEVELOPMENT_GUIDELINES.md`                   | AI/contributor coding guidelines                         |
| `docs/adr/ADR-0009-api-client-sdk-rename-deferral.md` | New ADR                                                  |
| `docs/architecture/folder-structure.md`               | Monorepo folder guide                                    |
| `docs/architecture/domain-model.md`                   | Domain model synthesis                                   |
| `docs/architecture/events.md`                         | Domain events catalog                                    |
| `docs/architecture/authentication.md`                 | Auth architecture (migrated from iam/)                   |
| `docs/architecture/security.md`                       | Security baseline (merged from security/ + iam/security) |
| `docs/database/schema.md`                             | Unified schema index                                     |
| `docs/database/migrations.md`                         | Migration history and conventions                        |
| `docs/database/er-diagram.md`                         | Mermaid ER diagram                                       |
| `docs/database/indexes.md`                            | Index inventory                                          |
| `docs/api/authentication.md`                          | API auth reference                                       |
| `docs/api/authorization.md`                           | RBAC / permission matrix (migrated from rbac/)           |
| `docs/api/versioning.md`                              | Versioning and envelope conventions                      |
| `docs/deployment/local-development.md`                | Local dev guide (extracted from README)                  |
| `docs/deployment/production.md`                       | Production deployment guide                              |
| `docs/deployment/environments.md`                     | Environment variable reference                           |
| `docs/development/coding-standards.md`                | Coding standards                                         |
| `docs/development/contributing.md`                    | Contribution workflow                                    |
| `docs/development/branching.md`                       | Branch strategy                                          |
| `docs/development/commit-conventions.md`              | Conventional commits guide                               |
| `docs/development/testing.md`                         | Testing conventions                                      |
| `docs/product/PRODUCT_SPECIFICATION.md`               | Full product specification                               |
| `docs/product/ROADMAP.md`                             | Sprint roadmap                                           |
| `docs/product/DOMAIN_GLOSSARY.md`                     | Domain terminology glossary                              |
| `docs/product/NON_FUNCTIONAL_REQUIREMENTS.md`         | NFR catalogue                                            |
| `docs/sprints/SprintX.md`                             | Sprint X (Auth0 IAM) archive                             |
| `docs/sprints/SprintM.md`                             | This file                                                |
| `.github/PULL_REQUEST_TEMPLATE.md`                    | PR template                                              |
| `.github/CODEOWNERS`                                  | Code ownership                                           |
| `.github/ISSUE_TEMPLATE/bug_report.md`                | Bug report template                                      |
| `.github/ISSUE_TEMPLATE/feature_request.md`           | Feature request template                                 |
| `.github/ISSUE_TEMPLATE/config.yml`                   | Issue chooser config                                     |

### Files Moved / Renamed

| From                           | To                        |
| ------------------------------ | ------------------------- |
| `docs/decisions/ADR-0001…0008` | `docs/adr/ADR-0001…0008`  |
| `docs/sprints/sprint-0.md`     | `docs/sprints/Sprint0.md` |
| `docs/sprints/sprint-3.md`     | `docs/sprints/Sprint3.md` |
| `docs/sprints/sprint-4.md`     | `docs/sprints/Sprint4.md` |

### Stub Redirects Added

| Path                             | Points To                           |
| -------------------------------- | ----------------------------------- |
| `docs/decisions/README.md`       | `../adr/`                           |
| `docs/iam/README.md`             | `../architecture/authentication.md` |
| `docs/rbac/permission-matrix.md` | `../api/authorization.md`           |
| `docs/security/baseline.md`      | `../architecture/security.md`       |

### Root README

Rewritten to be lean: project overview, tech stack, quick start, folder
layout, and a link to `docs/README_INDEX.md`. All detailed content (env
vars, troubleshooting, seed accounts, CI details) moved to the appropriate
`docs/` files.

---

## Constraints

- **Zero business logic changes.** No service, controller, repository, guard,
  DTO or module was modified.
- **Zero API contract changes.** No endpoint, request or response shape changed.
- **Zero database schema changes.** No migration was added or modified.
- All quality gates (lint, typecheck, tests) were kept green — documentation
  changes cannot break them.

---

## Architectural Decisions

[ADR-0009](../adr/ADR-0009-api-client-sdk-rename-deferral.md) — Defer
`packages/api-client` → `packages/sdk` rename until the mobile sprint.

---

## Lessons Learned

- Writing `AI_DEVELOPMENT_GUIDELINES.md` forced a thorough read of the
  existing codebase patterns, surfacing several implicit conventions that
  were not previously written down (e.g. the exact guard resolution order,
  the `@CurrentOrganization({ optional: true })` pattern, the "no cross-module
  repository imports" rule).
- The `docs/iam/` folder conflated authentication architecture, Auth0 setup
  operational guide, and troubleshooting. Splitting into
  `docs/architecture/authentication.md` (architecture) and keeping operational
  guides under `docs/deployment/` or `docs/architecture/authentication.md`
  with links made the structure clearer.
- A `README_INDEX.md` master index is preferable to a massive README — it
  forces authors to categorize their documentation rather than append to a
  single growing file.
- Link rot from moving `docs/decisions/` → `docs/adr/` affected six files;
  a systematic `grep` pass was needed at the end to catch all of them.
