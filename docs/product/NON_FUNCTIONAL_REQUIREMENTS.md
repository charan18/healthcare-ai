# Non-Functional Requirements

---

## Performance

| Requirement                                | Target   | Current status                     |
| ------------------------------------------ | -------- | ---------------------------------- |
| API p95 response time (authenticated CRUD) | < 200 ms | Not yet measured in production     |
| API p99 response time                      | < 500 ms | Not yet measured                   |
| Database query p95                         | < 50 ms  | PostgreSQL + indexes; not profiled |
| Permission cache hit rate                  | > 95%    | 60 s Redis TTL per role key        |
| Health check response                      | < 100 ms | `GET /api/v1/health`               |
| Concurrent users per node                  | ≥ 500    | NestJS async I/O; not load-tested  |

**Note:** Performance testing is scheduled for Sprint 9 hardening. The current
architecture (indexed queries, Redis cache, Prisma connection pooling) is
designed for these targets.

---

## Scalability

| Dimension            | Approach                                                                                     |
| -------------------- | -------------------------------------------------------------------------------------------- |
| API horizontal scale | Stateless NestJS — multiple replicas behind nginx/load balancer                              |
| Database             | Single PostgreSQL 16 instance initially; vertical scale → read replicas → sharding as needed |
| Redis                | Single Redis 7 instance; Sentinel for HA; Cluster when permission cache grows                |
| Queue (future)       | BullMQ on Redis — horizontally scalable workers per queue                                    |
| Storage              | LocalStorageProvider (dev) → S3-compatible (Cloudflare R2) for cloud; scales infinitely      |

The modular monolith architecture (ADR-0001) means any module can be extracted
as a separate service when scale demands — no shared code, no shared tables
between modules.

---

## Availability

| Requirement                    | Target                                                             |
| ------------------------------ | ------------------------------------------------------------------ |
| API uptime                     | 99.9% (3 nines)                                                    |
| Auth0 dependency               | Cached JWKS and sessions buffer Auth0 downtime; new logins blocked |
| Database availability          | Managed PostgreSQL with automated backups and failover             |
| Recovery Point Objective (RPO) | < 1 hour (automated DB backups)                                    |
| Recovery Time Objective (RTO)  | < 30 minutes (container restart + migration)                       |

---

## Security

See [docs/architecture/security.md](../architecture/security.md) for the full
security baseline.

Key NFRs:

| Requirement           | Implementation                                                         |
| --------------------- | ---------------------------------------------------------------------- |
| No credential storage | Auth0 owns authentication; no passwords/tokens in platform DB          |
| OWASP ASVS level 2    | Security headers, input validation, output encoding, rate limiting     |
| Tenant isolation      | Organization context guard validates every request; no cross-org leaks |
| Audit trail           | Append-only `audit_events` table; all domain events logged             |
| PII in transit        | HTTPS only; Bearer tokens, no cookies in API                           |
| PII at rest           | Minimal PII in platform DB; no PII in event metadata or audit trail    |
| Dependency security   | `pnpm-lock.yaml` frozen in CI; periodic `pnpm audit`                   |

---

## Compliance

| Regulation      | Requirement                                            | Status                                                           |
| --------------- | ------------------------------------------------------ | ---------------------------------------------------------------- |
| India DPDPA     | Data processing purposes documented; data minimization | Partial — PII minimization done; consent tracking TBD            |
| India DPDPA     | Right to erasure                                       | Planned Sprint 9 — soft delete today, physical delete on request |
| HIPAA-adjacent  | Auth0 BAA available on enterprise plan                 | No PHI stored in platform; Auth0 handles authentication          |
| UK NHS (future) | NHS Information Governance                             | Planned for UK expansion                                         |

---

## Maintainability

| Requirement             | Implementation                                       |
| ----------------------- | ---------------------------------------------------- |
| TypeScript strict mode  | Enforced across all packages and apps                |
| Zero-warning lint       | ESLint with zero-tolerance CI gate                   |
| Consistent code style   | Prettier enforced via pre-commit hook                |
| Conventional commits    | Commitlint enforced via pre-commit hook              |
| Architecture documented | `ARCHITECTURE_LOCK.md` + ADRs in `docs/adr/`         |
| Onboarding time         | < 1 hour to first `pnpm dev` for a new engineer      |
| Definition of Done      | Explicit checklist in `AI_DEVELOPMENT_GUIDELINES.md` |

---

## Observability

| Requirement         | Current                                        | Planned                                    |
| ------------------- | ---------------------------------------------- | ------------------------------------------ |
| Structured logging  | pino JSON logs with `x-request-id` correlation | Done                                       |
| Request correlation | `x-request-id` header propagated               | Done                                       |
| Health check        | `GET /api/v1/health` (DB + Redis)              | Done                                       |
| Metrics             | Not yet                                        | Prometheus endpoint — Sprint 9             |
| Tracing             | Not yet                                        | OpenTelemetry — Sprint 9                   |
| Alerting            | Not yet                                        | Based on metrics — Sprint 9                |
| Log aggregation     | Not yet                                        | Loki / CloudWatch / Datadog — infra choice |

---

## Internationalization

| Requirement                | Status                                            |
| -------------------------- | ------------------------------------------------- |
| Timestamps in UTC ISO-8601 | Done — all DB timestamps are `TIMESTAMPTZ`        |
| Timezone per organization  | Done — `OrganizationSettings.timezone`            |
| Currency per organization  | Done — `OrganizationSettings.currency` (ISO 4217) |
| Week start configurable    | Done — `OrganizationSettings.weekStart`           |
| UI localization (web)      | Future — `next-intl` planned for web              |
| Mobile localization        | Future — `i18n-js` planned for Expo               |
| Multi-language content     | Future — copy localization deferred to post-MVP   |

---

## Developer Experience

| Requirement            | Implementation                                   |
| ---------------------- | ------------------------------------------------ |
| One-command setup      | `./infra/scripts/setup.sh`                       |
| Hot reload             | `pnpm dev` restarts on file change               |
| Idempotent seed        | `pnpm db:seed` safe to run any time              |
| Local DB reset         | `infra/scripts/reset-db.sh`                      |
| Type safety end-to-end | `@hwp/types` shared between API and web          |
| Fast CI                | Turborepo task caching; parallel lint/test/build |
