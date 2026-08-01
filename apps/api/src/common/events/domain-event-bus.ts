import type { DomainEvent } from "./domain-events";

/**
 * Domain event bus port (ADR-0007).
 *
 * Business services publish events through this interface only.
 * `publish` resolves after synchronous in-process subscribers (audit,
 * projections) have run — subscribers must never let a failure escape,
 * so a broken subscriber cannot break the business operation. A future
 * broker-backed adapter can relax this to fire-and-forget behind an
 * outbox without any service-level change.
 */
export interface DomainEventBus {
  publish(event: DomainEvent): Promise<void>;
}

export const DOMAIN_EVENT_BUS = Symbol("DOMAIN_EVENT_BUS");
