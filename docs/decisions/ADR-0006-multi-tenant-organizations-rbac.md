# ADR-0006: Multi-tenant organizations & RBAC foundation (in-app, membership-based)

- Status: accepted (items 2, 6, 7 amended by ADR-0007)
- Date: 2026-07-31

## Context

The platform is multi-tenant: one user (authenticated via Auth0) can
belong to several hospitals, with a different role in each. Sprint X
deliberately kept authorization internal — Auth0 owns authentication,
the platform owns roles and permissions (ADR-0005). This sprint adds
the organizational layer those permissions operate in.

Auth0 offers _Organizations_ for multi-tenancy. The sprint brief rules
it out, and we agree: business relationships (membership, roles per
hospital, invitations, suspension) are core domain data. Putting them
in the identity provider would split the domain model across two
systems, couple authorization to a vendor, and make the future
Clerk/WorkOS/Keycloak adapters (ADR-0005) responsible for
reimplementing tenancy. The identity provider sees _nothing_ about
organizations.

## Decision

1. **Multi-tenancy is fully in-app.** `Organization` (renamed from
   `Tenant`), `Membership`, `Role` (now scoped) and `Permission` are
   platform-owned. Auth0 is untouched except that the optional
   auto-provisioning claim is renamed `tenant_slug` →
   `organization_slug`.
2. **Membership is the authorization pivot.** A `Membership` links one
   user to one organization with exactly one role (unique per pair) and
   a status (`INVITED` / `ACTIVE` / `SUSPENDED`). Invitations _are_
   memberships in `INVITED` state carrying a SHA-256-hashed, expiring
   token — one lifecycle, no parallel invitation table.
3. **Role scope replaces hardcoded platform checks.** `Role.scope` is
   `SYSTEM` or `ORGANIZATION`. System access (the platform
   administrator) is an ACTIVE membership whose role is SYSTEM-scoped —
   data, not code. Guards never branch on role names.
4. **Organization context is resolved per request** by the global
   `OrganizationContextGuard` (between authentication and permission
   authorization):
   `CurrentUser → Membership(s) → CurrentOrganization`.
   - Explicit selection: `:orgId` route parameter or the
     `x-organization-id` header (route parameter wins on conflict for
     SYSTEM-scope access; a mismatch is 403 for everyone else).
   - Default: the single ACTIVE membership, or the earliest joined.
   - None: context is `null`; only org-free endpoints (profile,
     organization founding, invitation acceptance, preview) remain
     reachable.
   - SYSTEM-scope memberships resolve a cross-organization context
     (`membershipId: null`) after an existence check.
5. **Isolation is uniform and non-disclosing.** Every organization the
   caller cannot access — non-member, suspended membership, suspended
   or deleted organization, _or nonexistent_ — gets the same 403.
   Probing cannot distinguish "does not exist" from "not a member".
   Handlers read the organization exclusively from the resolved
   context, never from client input.
6. **Permissions remain data-driven and context-scoped.** Effective
   permissions = active membership role ∪ SYSTEM-scope roles, computed
   per request from the loaded memberships. Permission caching (Redis,
   60 s) is keyed **by role** — membership changes therefore take
   effect on the very next request without cache invalidation.
7. **Founding an organization is self-service.** Any authenticated
   user may `POST /organizations` and becomes its first
   `HOSPITAL_ADMIN` (atomically). The `organization.create` permission
   stays in the catalog for future platform-driven provisioning; it
   does not gate self-service founding.
8. **Invitations carry no e-mail (yet).** The token (32 random bytes,
   hex-encoded) is returned exactly once in the invite response and
   shared out-of-band; only its SHA-256 hash is stored, with an expiry
   (`INVITATION_TTL_HOURS`, default 72 h). Acceptance requires an
   authenticated session whose email matches the invited address;
   acceptance activates both membership and account. The notifications
   sprint adds delivery without changing this flow.
9. **Safety invariants.** Users cannot change their own role,
   suspend themselves or remove themselves; the last ACTIVE
   `HOSPITAL_ADMIN` membership of an organization cannot be suspended
   or removed; SYSTEM-scope roles cannot be assigned inside an
   organization (uniform 422).

## Consequences

- `Tenant` → `Organization` rename touches schema (migration renames
  table, enum and columns, migrates `user_roles` into `memberships`),
  shared types, and the user module — completed auth (ADR-0005) is
  preserved except the principal shrinks to `{ id, email }` and the
  claim rename above. No breaking change for clients that only consume
  `/users/me` plus `/users`.
- `INVITED` users may authenticate (to accept invitations) but hold no
  organization context and therefore no permissions.
- The web app sends `x-organization-id` from a client-side selector;
  forging it is harmless (membership is re-validated every request).
- Future modules (Departments, Shifts, Scheduling, Notifications,
  Payroll, Analytics) inherit isolation by taking the resolved context
  — no new machinery required.

## Alternatives considered

- **Auth0 Organizations** — rejected (see Context): splits the domain
  model and couples tenancy to one vendor.
- **Shared "platform admin" bypass flag on User** — rejected: a boolean
  special case in guards; role scope expresses the same thing as data.
- **Permission cache keyed by user** — rejected: membership writes
  would need invalidation fan-out; role-keyed caching makes them
  effective next-request for free.
