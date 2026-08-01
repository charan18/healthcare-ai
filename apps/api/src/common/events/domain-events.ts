/**
 * Domain event catalog (ADR-0007).
 *
 * Every business mutation publishes exactly one event after it commits.
 * Services depend only on the DomainEventBus port — the transport
 * (EventEmitter2 today, Kafka/RabbitMQ/EventBridge tomorrow) is
 * interchangeable without touching business logic.
 *
 * Payloads are deliberately PII-free: identifiers, slugs, role keys and
 * counts only — never e-mails, names, tokens or profile data. The same
 * shape feeds the audit trail, so what is safe to audit is safe to
 * publish.
 */

export const DOMAIN_EVENTS = {
  ORGANIZATION_CREATED: "organization.created",
  ORGANIZATION_UPDATED: "organization.updated",
  ORGANIZATION_DEACTIVATED: "organization.deactivated",
  ORGANIZATION_SETTINGS_UPDATED: "organization.settings_updated",
  MEMBER_INVITED: "member.invited",
  MEMBER_INVITATION_ACCEPTED: "member.invitation_accepted",
  MEMBER_ROLES_CHANGED: "member.roles_changed",
  MEMBER_DEACTIVATED: "member.deactivated",
  MEMBER_REACTIVATED: "member.reactivated",
  MEMBER_REMOVED: "member.removed",
} as const;

export type DomainEventName = (typeof DOMAIN_EVENTS)[keyof typeof DOMAIN_EVENTS];

/**
 * Every event name in the catalog. Consumers: the audit listener spec
 * (guards that the subscription surface never drifts from the catalog)
 * and future broker adapters subscribing to topics by name.
 */
export const DOMAIN_EVENT_NAMES: readonly DomainEventName[] = Object.values(DOMAIN_EVENTS);

/** Canonical, transport-agnostic domain event envelope. */
export interface DomainEvent {
  name: DomainEventName;
  /** When the business mutation committed. */
  occurredAt: Date;
  /** User who performed the action; null for system-originated events. */
  actorId: string | null;
  /** Organization the action belongs to, when applicable. */
  organizationId: string | null;
  /** Aggregate type, e.g. "organization" | "membership". */
  targetType: string;
  targetId: string;
  /** PII-free structured details (ids, slugs, role keys, counts). */
  metadata: Record<string, unknown>;
}

export function domainEvent(input: Omit<DomainEvent, "occurredAt">): DomainEvent {
  return { ...input, occurredAt: new Date() };
}
