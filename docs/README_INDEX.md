# Documentation Index

**Healthcare Workforce Platform** — Blue Orbit Innovation Labs

Complete documentation for the platform. Start with the section most relevant
to your role. The root [`README.md`](../README.md) has the quick-start.

---

## For new engineers (start here)

1. [Root README](../README.md) — project overview, quick start, commands
2. [Local Development Guide](deployment/local-development.md) — detailed setup including Auth0
3. [Architecture Overview](architecture/overview.md) — system design
4. [AI Development Guidelines](AI_DEVELOPMENT_GUIDELINES.md) — coding rules and patterns
5. [Architecture Lock](ARCHITECTURE_LOCK.md) — what must not be changed without an ADR

---

## Architecture

| Document                                                             | Description                                            |
| -------------------------------------------------------------------- | ------------------------------------------------------ |
| [architecture/overview.md](architecture/overview.md)                 | System architecture, layers, request pipeline, modules |
| [architecture/folder-structure.md](architecture/folder-structure.md) | Monorepo layout, where things live                     |
| [architecture/domain-model.md](architecture/domain-model.md)         | Domain entities, aggregates, relationships             |
| [architecture/events.md](architecture/events.md)                     | Domain events catalog (all 26 events)                  |
| [architecture/multi-tenancy.md](architecture/multi-tenancy.md)       | Multi-tenancy model, org context pipeline              |
| [architecture/authentication.md](architecture/authentication.md)     | Auth0 integration, identity sync, JWT validation       |
| [architecture/security.md](architecture/security.md)                 | Security baseline, OWASP alignment, residual risks     |
| [ARCHITECTURE_LOCK.md](ARCHITECTURE_LOCK.md)                         | Locked decisions — require ADR to change               |

---

## Database

| Document                                                     | Description                                     |
| ------------------------------------------------------------ | ----------------------------------------------- |
| [database/schema.md](database/schema.md)                     | Table inventory, enum catalog, standard columns |
| [database/identity-schema.md](database/identity-schema.md)   | Identity + org schema (detailed)                |
| [database/workforce-schema.md](database/workforce-schema.md) | Workforce schema (detailed)                     |
| [database/conventions.md](database/conventions.md)           | Naming, column standards, migration rules       |
| [database/migrations.md](database/migrations.md)             | Migration history and conventions               |
| [database/er-diagram.md](database/er-diagram.md)             | Mermaid ER diagram (all tables)                 |
| [database/indexes.md](database/indexes.md)                   | Index inventory and purpose                     |

---

## API

| Document                                       | Description                                                  |
| ---------------------------------------------- | ------------------------------------------------------------ |
| [api/overview.md](api/overview.md)             | API conventions, endpoints summary                           |
| [api/authentication.md](api/authentication.md) | Obtaining tokens, Bearer auth, organization context          |
| [api/versioning.md](api/versioning.md)         | URI versioning, response envelopes, error codes              |
| [api/authorization.md](api/authorization.md)   | Roles, permissions, RBAC matrix (44 permissions)             |
| [api/organizations.md](api/organizations.md)   | Organizations, members, invitations API reference            |
| [api/workforce.md](api/workforce.md)           | Workforce API reference (professionals, registrations, etc.) |

---

## Deployment

| Document                                                           | Description                       |
| ------------------------------------------------------------------ | --------------------------------- |
| [deployment/local-development.md](deployment/local-development.md) | Full local setup guide with Auth0 |
| [deployment/docker.md](deployment/docker.md)                       | Docker Compose setup              |
| [deployment/production.md](deployment/production.md)               | Production deployment checklist   |
| [deployment/environments.md](deployment/environments.md)           | All environment variables         |

---

## Development

| Document                                                               | Description                           |
| ---------------------------------------------------------------------- | ------------------------------------- |
| [development/contributing.md](development/contributing.md)             | Contribution workflow                 |
| [development/coding-standards.md](development/coding-standards.md)     | TypeScript, formatting, imports       |
| [development/branching.md](development/branching.md)                   | Branch strategy and naming            |
| [development/commit-conventions.md](development/commit-conventions.md) | Conventional commits guide            |
| [development/testing.md](development/testing.md)                       | Unit and e2e testing conventions      |
| [AI_DEVELOPMENT_GUIDELINES.md](AI_DEVELOPMENT_GUIDELINES.md)           | Full architecture + coding guidelines |

---

## Product

| Document                                                                         | Description                                 |
| -------------------------------------------------------------------------------- | ------------------------------------------- |
| [product/PRODUCT_SPECIFICATION.md](product/PRODUCT_SPECIFICATION.md)             | Vision, personas, MVP scope, business rules |
| [product/ROADMAP.md](product/ROADMAP.md)                                         | Sprint history and upcoming sprints         |
| [product/DOMAIN_GLOSSARY.md](product/DOMAIN_GLOSSARY.md)                         | Authoritative term definitions              |
| [product/NON_FUNCTIONAL_REQUIREMENTS.md](product/NON_FUNCTIONAL_REQUIREMENTS.md) | Performance, scalability, compliance NFRs   |

---

## Architecture Decision Records

All ADRs live in [`docs/adr/`](adr/).

| ADR                                                                | Title                                         |
| ------------------------------------------------------------------ | --------------------------------------------- |
| [ADR-0001](adr/ADR-0001-modular-monolith.md)                       | Modular monolith over microservices           |
| [ADR-0002](adr/ADR-0002-monorepo-tooling.md)                       | Monorepo with Turborepo + pnpm                |
| [ADR-0003](adr/ADR-0003-api-contract.md)                           | URI-versioned API with typed envelopes        |
| [ADR-0004](adr/ADR-0004-identity-and-access-management.md)         | Permission-based authorization model          |
| [ADR-0005](adr/ADR-0005-external-identity-provider-auth0.md)       | Auth0 behind a provider-agnostic port         |
| [ADR-0006](adr/ADR-0006-multi-tenant-organizations-rbac.md)        | Multi-tenant organizations + RBAC             |
| [ADR-0007](adr/ADR-0007-membership-roles-events-audit-settings.md) | Multi-role memberships, domain events, audit  |
| [ADR-0008](adr/ADR-0008-workforce-profession-driven-model.md)      | Profession-driven data model (data, not code) |
| [ADR-0009](adr/ADR-0009-api-client-sdk-rename-deferral.md)         | Defer api-client → sdk rename until mobile    |

---

## Sprint records

| Sprint                           | Document                                 |
| -------------------------------- | ---------------------------------------- |
| Sprint 0 — Repository Foundation | [sprints/Sprint0.md](sprints/Sprint0.md) |
| Sprint X — External IAM (Auth0)  | [sprints/SprintX.md](sprints/SprintX.md) |
| Sprint 3 — Organizations + RBAC  | [sprints/Sprint3.md](sprints/Sprint3.md) |
| Sprint 4 — Workforce Management  | [sprints/Sprint4.md](sprints/Sprint4.md) |
| Sprint M — Repository Maturity   | [sprints/SprintM.md](sprints/SprintM.md) |

---

## Legacy / redirects

These paths are retained for backwards compatibility:

| Old path                         | New location                          |
| -------------------------------- | ------------------------------------- |
| `docs/decisions/`                | `docs/adr/`                           |
| `docs/iam/README.md`             | `docs/architecture/authentication.md` |
| `docs/rbac/permission-matrix.md` | `docs/api/authorization.md`           |
| `docs/security/baseline.md`      | `docs/architecture/security.md`       |
