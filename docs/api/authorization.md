# API Authorization — Roles & Permission Matrix

> Content migrated from `docs/rbac/permission-matrix.md`.
> The original file is kept as a stub pointing here.

Authorization is **permission-based end to end**: guards check permission codes,
never role names. Roles are seeded data —
`packages/types/src/permissions.ts` is the single source of truth.
This document mirrors and explains it.

Effective permissions per request = the **union of all roles** on the active
membership, union any SYSTEM-scope roles. See
[ADR-0006](../adr/ADR-0006-multi-tenant-organizations-rbac.md) and
[ADR-0007](../adr/ADR-0007-membership-roles-events-audit-settings.md).

---

## Roles

| Key                       | Name                    | Scope        | Purpose                                      |
| ------------------------- | ----------------------- | ------------ | -------------------------------------------- |
| `PLATFORM_ADMIN`          | Platform Admin          | SYSTEM       | Platform operator; cross-organization access |
| `HOSPITAL_ADMIN`          | Hospital Admin          | ORGANIZATION | Full administration of one hospital          |
| `SCHEDULER`               | Scheduler               | ORGANIZATION | Creates, publishes and assigns shifts        |
| `DEPARTMENT_MANAGER`      | Department Manager      | ORGANIZATION | Read-mostly department oversight             |
| `HEALTHCARE_PROFESSIONAL` | Healthcare Professional | ORGANIZATION | Works shifts; manages own profile            |
| `READ_ONLY`               | Read Only               | ORGANIZATION | Auditor-style read access                    |

**Notes:**

- `SYSTEM`-scope roles cannot be assigned via invitations or member role assignment.
- A membership holds **one or more** roles; the effective permission set is the union.
- Role assignment replaces the complete set atomically
  (`PUT /organizations/:orgId/members/:membershipId/roles`).
- The last ACTIVE `HOSPITAL_ADMIN` membership cannot be suspended, removed,
  or stripped of the `HOSPITAL_ADMIN` role (last-admin protection).

---

## Permission catalog

Codes use `<domain>.<action>` dot notation. Adding a permission = one entry
in `@hwp/types` + re-seed. `PLATFORM_ADMIN` receives the entire catalog
automatically on the next seed.

### Organization

| Permission                     | Description                          |
| ------------------------------ | ------------------------------------ |
| `organization.create`          | Create organizations                 |
| `organization.read`            | View organization details            |
| `organization.update`          | Update organization details          |
| `organization.delete`          | Delete organizations (platform only) |
| `organization.settings.read`   | View organization settings           |
| `organization.settings.update` | Update organization settings         |

### Members

| Permission      | Description                              |
| --------------- | ---------------------------------------- |
| `member.read`   | List and view organization members       |
| `member.invite` | Invite members to the organization       |
| `member.update` | Activate, suspend and reactivate members |
| `member.remove` | Remove members from the organization     |

### Roles and users

| Permission    | Description                           |
| ------------- | ------------------------------------- |
| `role.read`   | View roles and the permission catalog |
| `role.assign` | Assign roles to organization members  |
| `user.read`   | View user profiles                    |
| `user.update` | Update user profiles and status       |

### Workforce (Sprint 4)

| Permission          | Description                                          |
| ------------------- | ---------------------------------------------------- |
| `workforce.read`    | View healthcare professionals and workforce catalogs |
| `workforce.create`  | Create healthcare professional profiles              |
| `workforce.update`  | Update any professional profile in the organization  |
| `workforce.delete`  | Delete healthcare professional profiles              |
| `workforce.self`    | Manage own professional profile and availability     |
| `workforce.verify`  | Submit, approve and reject workforce verification    |
| `profession.read`   | View professions and registration authorities        |
| `profession.manage` | Manage professions, configurations and authorities   |
| `specialty.read`    | View specialties                                     |
| `specialty.manage`  | Manage specialties                                   |
| `credential.read`   | View the credential catalog                          |
| `credential.manage` | Manage the credential catalog                        |
| `skill.read`        | View the skill catalog                               |
| `skill.manage`      | Manage the skill catalog                             |

### Shifts (Sprint 5 — defined, not yet implemented)

| Permission      | Description                       |
| --------------- | --------------------------------- |
| `shift.read`    | View shifts                       |
| `shift.create`  | Create shifts                     |
| `shift.update`  | Update shifts                     |
| `shift.publish` | Publish shifts to the marketplace |
| `shift.assign`  | Assign professionals to shifts    |

### Attendance (future)

| Permission             | Description                 |
| ---------------------- | --------------------------- |
| `attendance.check-in`  | Check in to a booked shift  |
| `attendance.check-out` | Check out of a booked shift |
| `attendance.read`      | View attendance records     |
| `notification.send`    | Send notifications          |
| `reporting.view`       | View reports and analytics  |

---

## Permission matrix

| Permission                     | Platform Admin | Hospital Admin | Scheduler | Dept. Manager | HCP | Read Only |
| ------------------------------ | :------------: | :------------: | :-------: | :-----------: | :-: | :-------: |
| `organization.create`          |       ✓        |       —        |     —     |       —       |  —  |     —     |
| `organization.read`            |       ✓        |       ✓        |     ✓     |       ✓       |  ✓  |     ✓     |
| `organization.update`          |       ✓        |       ✓        |     —     |       —       |  —  |     —     |
| `organization.delete`          |       ✓        |       —        |     —     |       —       |  —  |     —     |
| `organization.settings.read`   |       ✓        |       ✓        |     ✓     |       ✓       |  ✓  |     ✓     |
| `organization.settings.update` |       ✓        |       ✓        |     —     |       —       |  —  |     —     |
| `member.read`                  |       ✓        |       ✓        |     ✓     |       ✓       |  —  |     ✓     |
| `member.invite`                |       ✓        |       ✓        |     —     |       —       |  —  |     —     |
| `member.update`                |       ✓        |       ✓        |     —     |       —       |  —  |     —     |
| `member.remove`                |       ✓        |       ✓        |     —     |       —       |  —  |     —     |
| `role.read`                    |       ✓        |       ✓        |     ✓     |       ✓       |  —  |     —     |
| `role.assign`                  |       ✓        |       ✓        |     —     |       —       |  —  |     —     |
| `user.read`                    |       ✓        |       ✓        |     ✓     |       ✓       |  —  |     —     |
| `user.update`                  |       ✓        |       ✓        |     —     |       —       |  —  |     —     |
| `workforce.read`               |       ✓        |       ✓        |     ✓     |       ✓       |  ✓  |     ✓     |
| `workforce.create`             |       ✓        |       ✓        |     ✓     |       —       |  —  |     —     |
| `workforce.update`             |       ✓        |       ✓        |     ✓     |       —       |  —  |     —     |
| `workforce.delete`             |       ✓        |       ✓        |     —     |       —       |  —  |     —     |
| `workforce.self`               |       ✓        |       ✓        |     ✓     |       —       |  ✓  |     —     |
| `workforce.verify`             |       ✓        |       ✓        |     ✓     |       —       |  —  |     —     |
| `profession.read`              |       ✓        |       ✓        |     ✓     |       ✓       |  ✓  |     ✓     |
| `profession.manage`            |       ✓        |       ✓        |     —     |       —       |  —  |     —     |
| `specialty.read`               |       ✓        |       ✓        |     ✓     |       ✓       |  ✓  |     ✓     |
| `specialty.manage`             |       ✓        |       ✓        |     —     |       —       |  —  |     —     |
| `credential.read`              |       ✓        |       ✓        |     ✓     |       ✓       |  ✓  |     ✓     |
| `credential.manage`            |       ✓        |       ✓        |     —     |       —       |  —  |     —     |
| `skill.read`                   |       ✓        |       ✓        |     ✓     |       ✓       |  ✓  |     ✓     |
| `skill.manage`                 |       ✓        |       ✓        |     —     |       —       |  —  |     —     |
| `shift.read`                   |       ✓        |       ✓        |     ✓     |       ✓       |  ✓  |     ✓     |
| `shift.create`                 |       ✓        |       ✓        |     ✓     |       —       |  —  |     —     |
| `shift.update`                 |       ✓        |       ✓        |     ✓     |       —       |  —  |     —     |
| `shift.publish`                |       ✓        |       ✓        |     ✓     |       —       |  —  |     —     |
| `shift.assign`                 |       ✓        |       ✓        |     ✓     |       —       |  —  |     —     |
| `attendance.check-in`          |       ✓        |       —        |     —     |       —       |  ✓  |     —     |
| `attendance.check-out`         |       ✓        |       —        |     —     |       —       |  ✓  |     —     |
| `attendance.read`              |       ✓        |       ✓        |     ✓     |       ✓       |  —  |     —     |
| `notification.send`            |       ✓        |       ✓        |     —     |       —       |  —  |     —     |
| `reporting.view`               |       ✓        |       ✓        |     ✓     |       ✓       |  —  |     ✓     |

---

## Notes

- `organization.create` is held by `PLATFORM_ADMIN` for platform-driven
  provisioning. Self-service founding (`POST /organizations`) is available to
  any authenticated user (who becomes the new org's first Hospital Admin)
  unless `ALLOW_SELF_SERVICE_ORGANIZATIONS=false` (ADR-0007).
- `workforce.self` allows a professional to manage **their own** profile and
  availability. Attempting to mutate another user's profile with only
  `workforce.self` returns `403`; `workforce.update` bypasses this restriction.
- `PLATFORM_ADMIN` receives the **entire permission catalog** automatically on
  each seed; no manual grants are required when new permissions are added.

---

## Adding a new permission

1. Add the constant to `packages/types/src/permissions.ts`.
2. Re-run `pnpm --filter=@hwp/api db:seed` — `PLATFORM_ADMIN` gets the new
   permission automatically; other roles need explicit assignment in the seed.
3. Update `docs/api/authorization.md` (this file) with the new row.
4. Use `@RequirePermissions('new.permission')` on the route.
