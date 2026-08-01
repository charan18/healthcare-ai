/**
 * Platform-wide enumerations.
 *
 * Healthcare professional worker types are deliberately generic:
 * the platform must never hardcode a single profession such as
 * "Doctor". New worker types are additive and data-driven.
 */

export enum WorkerType {
  DOCTOR = "DOCTOR",
  NURSE = "NURSE",
  PHYSIOTHERAPIST = "PHYSIOTHERAPIST",
  PHARMACIST = "PHARMACIST",
  RADIOGRAPHER = "RADIOGRAPHER",
  LAB_TECHNICIAN = "LAB_TECHNICIAN",
  CARE_ASSISTANT = "CARE_ASSISTANT",
  SUPPORT_STAFF = "SUPPORT_STAFF",
  OTHER = "OTHER",
}

export enum ShiftStatus {
  DRAFT = "DRAFT",
  PUBLISHED = "PUBLISHED",
  FILLED = "FILLED",
  IN_PROGRESS = "IN_PROGRESS",
  COMPLETED = "COMPLETED",
  CANCELLED = "CANCELLED",
}

export enum BookingStatus {
  PENDING = "PENDING",
  CONFIRMED = "CONFIRMED",
  CHECKED_IN = "CHECKED_IN",
  CHECKED_OUT = "CHECKED_OUT",
  COMPLETED = "COMPLETED",
  NO_SHOW = "NO_SHOW",
  CANCELLED = "CANCELLED",
}

export enum NotificationChannel {
  WHATSAPP = "WHATSAPP",
  EMAIL = "EMAIL",
  SMS = "SMS",
  PUSH = "PUSH",
  IN_APP = "IN_APP",
}

/** Health check payload returned by GET /api/v1/health. */
export interface HealthReport {
  status: "ok" | "error" | "shutting_down";
  info: Record<string, { status: "up" | "down" }>;
  error: Record<string, { status: "up" | "down"; message?: string }>;
  details: Record<string, { status: "up" | "down" }>;
}
