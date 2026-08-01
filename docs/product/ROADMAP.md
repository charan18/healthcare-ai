# Product Roadmap

---

## Completed sprints

### Sprint 0 — Repository Foundation

**Theme:** Everything engineers need to build fast, safely and consistently.

Delivered: Turborepo + pnpm monorepo, TypeScript strict, NestJS foundation,
Prisma + PostgreSQL, Redis, Docker Compose, GitHub Actions CI, shared packages
(`@hwp/types`, `@hwp/utils`, `@hwp/api-client`), Next.js web foundation,
health check endpoint.

---

### Sprint X — External Identity & Access Management

**Theme:** Production-ready authentication without credential risk.

Delivered: Auth0 Universal Login + PKCE, `IdentityProvider` port (vendor-agnostic),
identity sync (link-by-email), RS256/JWKS token verification, deletion of the
Sprint 1 credential stack. The authorization model (guards, permissions,
roles) was completely untouched.

---

### Sprint 3 — Multi-Tenant Organizations & RBAC

**Theme:** Hospitals as first-class tenants; permission-based security.

Delivered: `Organization` model (from `Tenant`), `Membership` pivot with
multi-role support, invitation flow (no email — link-based), organizational
context guard chain, permission-based RBAC with 24 permissions, 6 roles,
`OrganizationSettings`, append-only `AuditEvent` trail, domain events.

---

### Sprint 4 — Workforce Management

**Theme:** Professional profiles and the verification state machine.

Delivered: 14 new workforce tables, profession-driven data model (ADR-0008),
`HealthcareProfessional` profiles, registrations, credentials, skills,
documents, availability, formal verification state machine, 12 new permissions,
`StorageProvider` abstraction, 20 new domain events.

---

### Sprint M — Repository Maturity (current)

**Theme:** Documentation and repository standards for production readiness.

Delivered: Reorganized `docs/` structure, `ARCHITECTURE_LOCK.md`,
`AI_DEVELOPMENT_GUIDELINES.md`, product specification, roadmap, domain
glossary, NFR catalogue, `.github/` templates, ADR-0009, architecture/
database/api/deployment/development documentation, sprint archives.

---

## Upcoming sprints

### Sprint 5 — Open Shift Marketplace (next)

**Theme:** The core product — hospitals publish shifts, professionals apply.

Planned scope:

- `shift` table: profession, specialty, dates/times, rate, status
  (`DRAFT | PUBLISHED | FILLED | CANCELLED`).
- `shift_application` table: professional applies; hospital approves/rejects.
- Shift creation consumes `ProfessionConfiguration.defaultShiftDuration`.
- Eligibility check: profession, verification status, availability.
- Permissions: `shift.read`, `shift.create`, `shift.update`, `shift.publish`,
  `shift.assign` (already in the permission catalog, not yet enforced).
- API: `POST /organizations/:orgId/shifts`, `GET /organizations/:orgId/shifts`
  (filterable by date, profession, status), apply/assign endpoints.

---

### Sprint 6 — Attendance

**Theme:** Digital check-in/out.

Planned scope:

- QR code or NFC-based check-in for shift starts.
- `attendance_record` table.
- `attendance.check-in` and `attendance.check-out` permissions (already seeded).
- Automatic timesheet generation.

---

### Sprint 7 — AI Rota

**Theme:** ML-assisted scheduling.

Planned scope:

- Weekly rota generation based on availability, skills, shift requirements.
- Constraint solver: maximum weekly hours, notice periods, profession rules.
- Rota approval workflow.
- `reporting.view` data feeds.

---

### Sprint 8 — Leave Management

**Theme:** Absence planning integrated with rota.

Planned scope:

- Leave request and approval workflow.
- Leave types: annual, sick, maternity/paternity, study.
- Rota integration: leave blocks shift assignment.

---

### Sprint 9 — Hardening

**Theme:** Production readiness and observability.

Planned scope:

- OpenAPI / Swagger documentation generation.
- Prometheus metrics endpoint.
- Credential expiry alerts (notification pipeline).
- DPDPA compliance: right-to-erasure, data retention policies.
- Performance testing and index optimization.

---

### Sprint 10 — Payroll Export

**Theme:** Pay calculations from attendance data.

Planned scope:

- Timesheet aggregation from attendance records.
- Pay rate calculation (standard, overtime, weekend uplift).
- Export: CSV, PDF payslip, integration hooks for Razorpay, QuickBooks.

---

### Sprint 11 — Reporting & Analytics

**Theme:** Decision-support dashboards.

Planned scope:

- Org-level dashboards: shift fill rate, vacancy days, credential compliance.
- Individual professional dashboards: shifts worked, earnings, compliance status.
- `reporting.view` permission gates.

---

## Mobile sprint — React Native / Expo

**Theme:** Native app for healthcare professionals.

Planned scope:

- `apps/mobile` — React Native + Expo.
- `packages/api-client` renamed to `packages/sdk` (ADR-0009).
- Auth0 native SDK integration.
- Push notifications via `notification.send` permission.
- Shift marketplace, availability management, profile/verification.

---

## Long-term vision

- **AI-assisted matching**: recommendation engine for shift-to-professional
  matching based on skills, location, history.
- **Compliance automation**: automated regulatory reporting to DPDPA/NMC/GMC
  compliance bodies.
- **Credential blockchain anchoring**: immutable, verifiable credential records.
- **International expansion**: UK NHS integration, Middle East regulatory bodies.
- **Marketplace model**: professional-facing marketplace with public hospital
  profiles and competitive shift rates.
- **Enterprise SSO**: WorkOS or Auth0 Enterprise for hospital SSO/SCIM
  integration (the `IdentityProvider` port makes this an adapter swap).
