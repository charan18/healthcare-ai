import type { PermissionKey, RoleKey } from "./permissions";

export type OrganizationStatus = "ACTIVE" | "SUSPENDED";
export type MembershipStatus = "INVITED" | "ACTIVE" | "SUSPENDED";

/** Public organization representation (profile/identity fields only —
 *  operational configuration lives in PublicOrganizationSettings). */
export interface PublicOrganization {
  id: string;
  name: string;
  slug: string;
  registrationNumber: string | null;
  email: string | null;
  phone: string | null;
  address: string | null;
  status: OrganizationStatus;
  createdAt: string;
  updatedAt: string;
}

/**
 * Operational configuration of an organization (ADR-0007). Created with
 * defaults alongside every organization; updated via the settings
 * endpoints — future sprints (scheduling, notifications, payroll) read
 * it instead of requiring new migrations.
 */
export interface PublicOrganizationSettings {
  organizationId: string;
  /** IANA timezone name, e.g. "Europe/Berlin". */
  timezone: string;
  /** ISO-4217 currency code, e.g. "USD". */
  currency: string;
  /** First day of the work week: 0 = Sunday … 6 = Saturday. */
  weekStart: number;
  shiftApprovalRequired: boolean;
  /** Per-channel notification defaults (channel → enabled). */
  notificationDefaults: Record<string, unknown>;
  createdAt: string;
  updatedAt: string;
}

/** One organization the signed-in user belongs to (on the profile). */
export interface MembershipSummary {
  membershipId: string;
  organizationId: string;
  organizationName: string;
  organizationSlug: string;
  /** All roles the membership holds in this organization (ADR-0007). */
  roles: RoleKey[];
  status: MembershipStatus;
  joinedAt: string | null;
}

/**
 * The resolved organization context for the current request (ADR-0006).
 * Attached by the OrganizationContextGuard after membership validation
 * — never trusted raw from the client.
 */
export interface CurrentOrganization {
  organizationId: string;
  organizationSlug: string;
  organizationName: string;
  /** Null when the access rides on a SYSTEM-scope role without membership. */
  membershipId: string | null;
  /** Roles of the active membership, plus any SYSTEM-scope role keys. */
  roles: RoleKey[];
  /** Effective permissions: active membership roles ∪ SYSTEM-scope roles. */
  permissions: PermissionKey[];
  /** True when the user holds an ACTIVE SYSTEM-scope membership. */
  hasSystemAccess: boolean;
}

/** Member row as seen by organization administrators. */
export interface PublicMember {
  membershipId: string;
  userId: string;
  email: string;
  firstName: string;
  lastName: string;
  avatarUrl: string | null;
  /** Every role the membership holds (ADR-0007) — at least one. */
  roles: RoleKey[];
  status: MembershipStatus;
  invitedBy: string | null;
  joinedAt: string | null;
  invitationAcceptedAt: string | null;
  createdAt: string;
}

/** Returned once at invitation creation — the only time the token is visible. */
export interface CreatedInvitation {
  membershipId: string;
  email: string;
  /** The invited role — invitations always start with exactly one. */
  role: RoleKey;
  expiresAt: string;
  /** Raw invitation token — share it with the invitee out-of-band. */
  token: string;
  acceptUrl: string;
}

/** Safe preview of a pending invitation (token holder only). */
export interface InvitationPreview {
  organizationName: string;
  role: RoleKey;
  email: string;
  expiresAt: string;
}

export interface AcceptedInvitation {
  membershipId: string;
  organizationId: string;
  organizationName: string;
  role: RoleKey;
}

/** Payload for founding an organization. */
export interface CreateOrganizationInput {
  name: string;
  slug: string;
  registrationNumber?: string;
  email?: string;
  phone?: string;
  address?: string;
}

/** Payload for updating organization details (slug is immutable). */
export interface UpdateOrganizationInput {
  name?: string;
  registrationNumber?: string;
  email?: string;
  phone?: string;
  address?: string;
}

/** Payload for updating organization settings (all fields optional). */
export interface UpdateOrganizationSettingsInput {
  timezone?: string;
  currency?: string;
  weekStart?: number;
  shiftApprovalRequired?: boolean;
  notificationDefaults?: Record<string, unknown>;
}

/** Payload for inviting a member. */
export interface InviteMemberInput {
  email: string;
  role: RoleKey;
}

/** Payload for replacing the complete role set of a membership (ADR-0007). */
export interface SetMemberRolesInput {
  /** At least one role; all must be ORGANIZATION-scoped. */
  roles: RoleKey[];
}

/** Header through which clients select the active organization. */
export const ORGANIZATION_HEADER = "x-organization-id";
