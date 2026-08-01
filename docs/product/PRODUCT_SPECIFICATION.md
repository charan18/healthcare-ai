# Product Specification — Healthcare Workforce Platform

**Organization:** Blue Orbit Innovation Labs  
**Version:** Sprint M (current)  
**Status:** Active development

---

## Vision

A healthcare workforce operating system that eliminates the friction between
hospitals and verified healthcare professionals. Hospitals publish open shifts;
verified professionals accept them in minutes. The platform grows from shift
marketplace into the complete workforce lifecycle: attendance, AI rota, leave,
compliance, credential management, payroll export and analytics.

---

## Problem Statement

Healthcare staffing is broken in India and globally:

1. **Verification lag.** Manually verifying a nurse's NMC registration or a
   doctor's GMC number takes days to weeks. Hospitals default to trusting
   documents, creating compliance risk.
2. **Shift gaps.** Last-minute cancellations leave wards understaffed with no
   rapid fill mechanism.
3. **Payroll friction.** Locum and contract pay calculations are manual,
   error-prone and delayed.
4. **No longitudinal workforce view.** Schedulers have no real-time visibility
   into who is verified, available and eligible for a given shift.
5. **Fragmented tools.** Most hospitals use a mix of WhatsApp, spreadsheets and
   legacy HR software with no integration.

---

## Market

- **Primary**: India (first market — data model is India-ready; time zones,
  currencies, regulatory bodies configurable per organization from day one).
- **Next**: UK / Middle East / Global.
- Regulatory context: India's Digital Personal Data Protection Act (DPDPA),
  UK's NHS Agenda for Change (international expansion).

---

## Personas

### Hospital Admin

The senior administrator responsible for an organization's presence on the
platform. Manages the hospital's profile, settings, billing and compliance
posture.

**Goals:** Full visibility into workforce roster; control over who has access;
compliance assurance.

**Role on platform:** `HOSPITAL_ADMIN` (ORGANIZATION scope).

**Key actions:** Invite and manage staff; update organization settings;
view audit trail; manage shift approval policy.

---

### Scheduler (HR)

The person who publishes shifts, manages rota and fills gaps. Previously called
"HR" — renamed to `SCHEDULER` in Sprint 3 to better reflect the primary job
function.

**Goals:** Fill open shifts quickly with verified professionals; avoid
understaffing; minimize manual coordination.

**Role on platform:** `SCHEDULER` (ORGANIZATION scope).

**Key actions:** Create and publish shifts; assign professionals; view
availability calendars; verify credentials.

---

### Doctor

A medical professional creating a profile and working shifts.

**Goals:** Easily declare availability; track own credential status; accept
shifts that match qualifications.

**Role on platform:** `HEALTHCARE_PROFESSIONAL` with profession = DOCTOR.

**Key actions:** Create/update professional profile; submit for verification;
declare availability; manage registrations (GMC).

---

### Nurse

A nursing professional — the largest professional group on the platform
initially.

**Goals:** Same as Doctor persona. NMC registration is the primary credential.

**Role on platform:** `HEALTHCARE_PROFESSIONAL` with profession = NURSE.

**Key actions:** Same as Doctor. NMC number verification is the first
registration type seeded.

---

### Platform Admin (Blue Orbit)

The Blue Orbit engineering/operations team member managing the platform.

**Goals:** Provision organizations; manage the profession/credential catalog;
monitor the platform; troubleshoot issues.

**Role on platform:** `PLATFORM_ADMIN` (SYSTEM scope — cross-organization).

**Key actions:** Create organizations (platform provisioning mode); manage
professions, credentials, skills; view any organization's data; manage seeded
roles and permissions.

---

## MVP Scope (Sprint 4 — current)

### Completed

| Feature               | Sprint | Description                                                    |
| --------------------- | ------ | -------------------------------------------------------------- |
| Repository foundation | 0      | Monorepo, CI, Docker, health check                             |
| External IAM          | X      | Auth0 authentication; in-house authorization                   |
| Organizations + RBAC  | 3      | Multi-tenant orgs, invitations, permission-based auth          |
| Workforce management  | 4      | Professional profiles, credentials, availability, verification |

### Core MVP capability

1. A hospital admin creates an organization and invites schedulers.
2. Schedulers invite healthcare professionals.
3. Professionals create their profiles with profession, credentials and
   registrations.
4. Professionals submit for verification; schedulers verify and approve.
5. Verified professionals declare availability.
6. Platform is ready for Shift Marketplace (Sprint 5).

---

## Future scope

| Feature                | Target Sprint | Description                                                |
| ---------------------- | ------------- | ---------------------------------------------------------- |
| Open Shift Marketplace | 5             | Publish shifts; professionals apply and are assigned       |
| Attendance             | 6             | Digital check-in/out with QR or NFC; attendance records    |
| AI Rota                | 7             | ML-assisted rota generation based on availability + skills |
| Leave management       | 8             | Leave requests, approvals, rota integration                |
| Compliance             | 9             | Automated credential expiry alerts; regulatory reporting   |
| Payroll export         | 10            | Timesheet aggregation; payroll system integrations         |
| Reporting & analytics  | 11            | Org-level dashboards; workforce KPIs                       |
| Mobile (React Native)  | Mobile sprint | Native app for professionals (iOS + Android)               |
| Public docs site       | Docs sprint   | API documentation and integration guide                    |

---

## Functional requirements

### Multi-tenancy

- One organization = one tenant (hospital).
- A user may belong to multiple organizations with different roles in each.
- Tenant isolation is enforced at the database query level by the guard chain —
  not by client-side filtering.
- Organization data is never accessible to members of another organization.

### Authentication

- Delegated to Auth0 (Universal Login + PKCE). No credentials stored.
- Mobile and web clients send identical Bearer tokens.
- Identity sync on every request: link-by-verified-email for new users.

### Authorization

- Permission-based: 44 permissions across 10 domains (Sprint 4).
- Roles are data, not code. Adding a permission = one config line.
- Effective permissions = union of all roles on the active membership.

### Workforce

- Profession-driven data model (ADR-0008): adding a new profession = seed record.
- Formal verification state machine (DRAFT → SUBMITTED → UNDER_REVIEW →
  VERIFIED | REJECTED).
- Storage provider abstraction: local FS in MVP; S3-compatible in production.

### API

- URI-versioned (`/api/v1/`), shared typed envelopes.
- Paginated list endpoints with consistent query params.
- No browser-only behaviour — mobile-ready from day one.

---

## Business rules

1. A user cannot be a member of the same organization twice (unique per pair).
2. The last active Hospital Admin of an organization cannot be removed,
   suspended or stripped of their role.
3. Invitation tokens are single-use, SHA-256 hashed at rest, expiry-enforced.
4. Account linking requires `email_verified = true` from Auth0.
5. Professions are data, not code — no profession-specific code branches.
6. A professional can submit for verification only their own profile
   (unless they hold `workforce.verify` or `workforce.update`).
7. A registration number is globally unique per registration authority.
8. Credentials and skills can only be attached after a professional profile
   exists in the organization.
9. `organization.create` is reserved for Platform Admin when
   `ALLOW_SELF_SERVICE_ORGANIZATIONS=false`.
10. Domain events are PII-free — no personal data in event metadata or the
    audit trail.

---

## Security requirements

See [docs/architecture/security.md](../architecture/security.md) for the full
security baseline.

Summary:

- No credentials stored in the platform database.
- OWASP ASVS level 2 alignment.
- All authorization resolved from the database per request.
- Append-only audit trail with no PII.
- HTTPS only in production.

---

## Domain glossary

See [DOMAIN_GLOSSARY.md](DOMAIN_GLOSSARY.md) for the full term list.
