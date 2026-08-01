import type { DomainEvent } from "../../common/events/domain-events";

/**
 * Audit service port (ADR-0007).
 *
 * One method: record(). Business code (or the domain-event subscriber)
 * calls it with the canonical event envelope; the implementation
 * decides where the trail lives. Entries are append-only by contract —
 * audit data is never updated or deleted through this port.
 */
export interface AuditService {
  record(event: DomainEvent): Promise<void>;
}

export const AUDIT_SERVICE = Symbol("AUDIT_SERVICE");
