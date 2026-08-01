/**
 * Permission catalog — the single source of truth for authorization.
 *
 * Consumed by:
 *   - the API seed (creates Permission rows + role mappings),
 *   - the PermissionsGuard (via the database, resolved per membership),
 *   - the web app (role-aware navigation).
 *
 * Codes use `<domain>.<action>` lowercase dot notation (ADR-0006).
 * Adding a permission = adding one entry here and re-seeding.
 * Never check role names in feature code — check permissions.
 */

export const PERMISSIONS = [
  // Organizations
  { key: "organization.create", description: "Create organizations" },
  { key: "organization.read", description: "View organization details" },
  { key: "organization.update", description: "Update organization details" },
  {
    key: "organization.delete",
    description: "Delete organizations (platform only)",
  },
  {
    key: "organization.settings.read",
    description: "View organization settings",
  },
  {
    key: "organization.settings.update",
    description: "Update organization settings",
  },
  // Memberships
  { key: "member.read", description: "List and view organization members" },
  { key: "member.invite", description: "Invite members to the organization" },
  {
    key: "member.update",
    description: "Activate, suspend and reactivate members",
  },
  { key: "member.remove", description: "Remove members from the organization" },
  // Roles
  { key: "role.read", description: "View roles and the permission catalog" },
  { key: "role.assign", description: "Assign roles to organization members" },
  // Users (profile administration within the organization)
  { key: "user.read", description: "View user profiles" },
  { key: "user.update", description: "Update user profiles and status" },
  // Workforce (Sprint 4) — profession-driven profiles, credentialing, availability
  {
    key: "workforce.read",
    description: "View healthcare professionals and workforce catalogs",
  },
  {
    key: "workforce.create",
    description: "Create healthcare professional profiles",
  },
  {
    key: "workforce.update",
    description:
      "Update any healthcare professional profile in the organization",
  },
  {
    key: "workforce.delete",
    description: "Delete healthcare professional profiles",
  },
  {
    key: "workforce.self",
    description: "Manage own healthcare professional profile and availability",
  },
  {
    key: "workforce.verify",
    description: "Submit, approve and reject workforce verification",
  },
  {
    key: "profession.read",
    description: "View professions and registration authorities",
  },
  {
    key: "profession.manage",
    description: "Manage professions, configurations and authorities",
  },
  { key: "specialty.read", description: "View specialties" },
  { key: "specialty.manage", description: "Manage specialties" },
  { key: "credential.read", description: "View the credential catalog" },
  { key: "credential.manage", description: "Manage the credential catalog" },
  { key: "skill.read", description: "View the skill catalog" },
  { key: "skill.manage", description: "Manage the skill catalog" },
  // Shifts
  { key: "shift.read", description: "View shifts" },
  { key: "shift.create", description: "Create shifts" },
  { key: "shift.update", description: "Update shifts" },
  { key: "shift.publish", description: "Publish shifts to the marketplace" },
  { key: "shift.assign", description: "Assign professionals to shifts" },
  // Attendance
  { key: "attendance.check-in", description: "Check in to a booked shift" },
  { key: "attendance.check-out", description: "Check out of a booked shift" },
  { key: "attendance.read", description: "View attendance records" },
  // Notifications & reporting
  { key: "notification.send", description: "Send notifications" },
  { key: "reporting.view", description: "View reports and analytics" },
] as const;

export type PermissionKey = (typeof PERMISSIONS)[number]["key"];

export const PERMISSION_KEYS: readonly PermissionKey[] = PERMISSIONS.map(
  (permission) => permission.key,
);

/** Role scopes. SYSTEM roles operate platform-wide; ORGANIZATION roles within one organization. */
export const ROLE_SCOPES = {
  SYSTEM: "SYSTEM",
  ORGANIZATION: "ORGANIZATION",
} as const;

export type RoleScope = (typeof ROLE_SCOPES)[keyof typeof ROLE_SCOPES];

/**
 * System roles. Membership is data (memberships), never code.
 *
 * SCHEDULER covers the HR workforce-operations function from Sprint 3
 * (`HR → SCHEDULER`); it receives workforce manage/verify permissions.
 */
export const ROLE_KEYS = {
  PLATFORM_ADMIN: "PLATFORM_ADMIN",
  HOSPITAL_ADMIN: "HOSPITAL_ADMIN",
  SCHEDULER: "SCHEDULER",
  DEPARTMENT_MANAGER: "DEPARTMENT_MANAGER",
  HEALTHCARE_PROFESSIONAL: "HEALTHCARE_PROFESSIONAL",
  READ_ONLY: "READ_ONLY",
} as const;

export type RoleKey = (typeof ROLE_KEYS)[keyof typeof ROLE_KEYS];

/** Scope per system role — data-driven authorization, never a hardcoded role check. */
export const ROLE_SCOPE_MAP: Record<RoleKey, RoleScope> = {
  PLATFORM_ADMIN: "SYSTEM",
  HOSPITAL_ADMIN: "ORGANIZATION",
  SCHEDULER: "ORGANIZATION",
  DEPARTMENT_MANAGER: "ORGANIZATION",
  HEALTHCARE_PROFESSIONAL: "ORGANIZATION",
  READ_ONLY: "ORGANIZATION",
};

/**
 * Default role → permission mapping used by the seed.
 * PLATFORM_ADMIN is granted the entire catalog deliberately: guards
 * stay purely permission-based and new permissions flow to the
 * platform role automatically on the next seed.
 */
export const ROLE_PERMISSION_MATRIX: Record<RoleKey, readonly PermissionKey[]> =
  {
    PLATFORM_ADMIN: PERMISSION_KEYS,
    HOSPITAL_ADMIN: [
      "organization.read",
      "organization.update",
      "organization.settings.read",
      "organization.settings.update",
      "member.read",
      "member.invite",
      "member.update",
      "member.remove",
      "role.read",
      "role.assign",
      "user.read",
      "user.update",
      "workforce.read",
      "workforce.create",
      "workforce.update",
      "workforce.delete",
      "workforce.self",
      "workforce.verify",
      "profession.read",
      "profession.manage",
      "specialty.read",
      "specialty.manage",
      "credential.read",
      "credential.manage",
      "skill.read",
      "skill.manage",
      "shift.read",
      "shift.create",
      "shift.update",
      "shift.publish",
      "shift.assign",
      "attendance.read",
      "notification.send",
      "reporting.view",
    ],
    SCHEDULER: [
      "organization.read",
      "organization.settings.read",
      "member.read",
      "role.read",
      "user.read",
      "workforce.read",
      "workforce.create",
      "workforce.update",
      "workforce.self",
      "workforce.verify",
      "profession.read",
      "specialty.read",
      "credential.read",
      "skill.read",
      "shift.read",
      "shift.create",
      "shift.update",
      "shift.publish",
      "shift.assign",
      "attendance.read",
      "reporting.view",
    ],
    DEPARTMENT_MANAGER: [
      "organization.read",
      "organization.settings.read",
      "member.read",
      "role.read",
      "user.read",
      "workforce.read",
      "profession.read",
      "specialty.read",
      "credential.read",
      "skill.read",
      "shift.read",
      "attendance.read",
      "reporting.view",
    ],
    HEALTHCARE_PROFESSIONAL: [
      "organization.read",
      "organization.settings.read",
      "workforce.read",
      "workforce.self",
      "profession.read",
      "specialty.read",
      "credential.read",
      "skill.read",
      "shift.read",
      "attendance.check-in",
      "attendance.check-out",
    ],
    READ_ONLY: [
      "organization.read",
      "organization.settings.read",
      "member.read",
      "workforce.read",
      "profession.read",
      "specialty.read",
      "credential.read",
      "skill.read",
      "shift.read",
      "reporting.view",
    ],
  };

/** Role contract returned by the roles API. */
export interface PublicRole {
  id: string;
  key: RoleKey;
  name: string;
  description: string | null;
  scope: RoleScope;
  permissions: PermissionKey[];
}

/** Permission catalog entry returned by the permissions API. */
export interface PublicPermission {
  key: PermissionKey;
  description: string;
}
