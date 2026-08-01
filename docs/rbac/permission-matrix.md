# RBAC — Roles & Permission Matrix (ADR-0006, ADR-0007)

Authorization is **permission-based end to end**: guards check
permissions, never role names. Roles are seeded data —
`packages/types/src/permissions.ts` is the single source of truth
and this document mirrors it. Effective permissions are resolved
per request inside the organization context: the union of **all
roles on the active membership** (ADR-0007 multi-role memberships),
union any SYSTEM-scope roles.

## Roles

| Key                       | Name                    | Scope        | Purpose                                                       |
| ------------------------- | ----------------------- | ------------ | ------------------------------------------------------------- |
| `PLATFORM_ADMIN`          | Platform Admin          | SYSTEM       | Platform operator; cross-organization access via SYSTEM scope |
| `HOSPITAL_ADMIN`          | Hospital Admin          | ORGANIZATION | Full administration of one hospital                           |
| `SCHEDULER`               | Scheduler               | ORGANIZATION | Creates, publishes and assigns shifts                         |
| `DEPARTMENT_MANAGER`      | Department Manager      | ORGANIZATION | Read-mostly oversight of a department                         |
| `HEALTHCARE_PROFESSIONAL` | Healthcare Professional | ORGANIZATION | Works shifts; checks in and out                               |
| `READ_ONLY`               | Read Only               | ORGANIZATION | Auditor-style read access                                     |

## Permission catalog

Codes use `<domain>.<action>` dot notation. Adding a permission =
one entry in `@hwp/types` + re-seed; PLATFORM_ADMIN receives the
whole catalog automatically on the next seed.

| Permission                     | Description                              |
| ------------------------------ | ---------------------------------------- |
| `organization.create`          | Create organizations                     |
| `organization.read`            | View organization details                |
| `organization.update`          | Update organization details              |
| `organization.delete`          | Delete organizations (platform only)     |
| `organization.settings.read`   | View organization settings               |
| `organization.settings.update` | Update organization settings             |
| `member.read`                  | List and view organization members       |
| `member.invite`        | Invite members to the organization       |
| `member.update`        | Activate, suspend and reactivate members |
| `member.remove`        | Remove members from the organization     |
| `role.read`            | View roles and the permission catalog    |
| `role.assign`          | Assign roles to organization members     |
| `user.read`            | View user profiles                       |
| `user.update`          | Update user profiles and status          |
| `shift.read`           | View shifts                              |
| `shift.create`         | Create shifts                            |
| `shift.update`         | Update shifts                            |
| `shift.publish`        | Publish shifts to the marketplace        |
| `shift.assign`         | Assign professionals to shifts           |
| `attendance.check-in`  | Check in to a booked shift               |
| `attendance.check-out` | Check out of a booked shift              |
| `attendance.read`      | View attendance records                  |
| `notification.send`    | Send notifications                       |
| `reporting.view`       | View reports and analytics               |

## Matrix

| Permission                     | Platform Admin | Hospital Admin | Scheduler | Department Manager | Healthcare Professional | Read Only |
| ------------------------------ | -------------- | -------------- | --------- | ------------------ | ----------------------- | --------- |
| `organization.create`          | ✓              | —              | —         | —                  | —                       | —         |
| `organization.read`            | ✓              | ✓              | ✓         | ✓                  | ✓                       | ✓         |
| `organization.update`          | ✓              | ✓              | —         | —                  | —                       | —         |
| `organization.delete`          | ✓              | —              | —         | —                  | —                       | —         |
| `organization.settings.read`   | ✓              | ✓              | ✓         | ✓                  | ✓                       | ✓         |
| `organization.settings.update` | ✓              | ✓              | —         | —                  | —                       | —         |
| `member.read`                  | ✓              | ✓              | ✓         | ✓                  | —                       | ✓         |
| `member.invite`        | ✓              | ✓              | —         | —                  | —                       | —         |
| `member.update`        | ✓              | ✓              | —         | —                  | —                       | —         |
| `member.remove`        | ✓              | ✓              | —         | —                  | —                       | —         |
| `role.read`            | ✓              | ✓              | ✓         | ✓                  | —                       | —         |
| `role.assign`          | ✓              | ✓              | —         | —                  | —                       | —         |
| `user.read`            | ✓              | ✓              | ✓         | ✓                  | —                       | —         |
| `user.update`          | ✓              | ✓              | —         | —                  | —                       | —         |
| `shift.read`           | ✓              | ✓              | ✓         | ✓                  | ✓                       | ✓         |
| `shift.create`         | ✓              | ✓              | ✓         | —                  | —                       | —         |
| `shift.update`         | ✓              | ✓              | ✓         | —                  | —                       | —         |
| `shift.publish`        | ✓              | ✓              | ✓         | —                  | —                       | —         |
| `shift.assign`         | ✓              | ✓              | ✓         | —                  | —                       | —         |
| `attendance.check-in`  | ✓              | —              | —         | —                  | ✓                       | —         |
| `attendance.check-out` | ✓              | —              | —         | —                  | ✓                       | —         |
| `attendance.read`      | ✓              | ✓              | ✓         | ✓                  | —                       | —         |
| `notification.send`    | ✓              | ✓              | —         | —                  | —                       | —         |
| `reporting.view`       | ✓              | ✓              | ✓         | ✓                  | —                       | ✓         |

## Notes

- `organization.create` is held by PLATFORM_ADMIN for future
  platform-driven provisioning; self-service founding
  (`POST /organizations`) is available to any authenticated user,
  who becomes the new organization's first Hospital Admin — unless
  `ALLOW_SELF_SERVICE_ORGANIZATIONS=false`, in which case only
  SYSTEM-scope access can create organizations (ADR-0007).
- A membership holds **one or more roles**; effective permissions are
  the union. Role assignment replaces the complete set atomically
  (`PUT …/members/:membershipId/roles`, ADR-0007).
- SYSTEM-scope roles cannot be assigned inside an organization;
  invitations and role assignment accept ORGANIZATION-scope roles only.
- The last ACTIVE Hospital Admin membership of an organization
  cannot be suspended, removed, or stripped of the HOSPITAL_ADMIN
  role.
