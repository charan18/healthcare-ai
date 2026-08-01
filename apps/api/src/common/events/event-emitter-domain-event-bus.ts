import { Injectable } from "@nestjs/common";
import { EventEmitter2 } from "@nestjs/event-emitter";

import type { DomainEventBus } from "./domain-event-bus";
import type { DomainEvent } from "./domain-events";

/**
 * In-process DomainEventBus on top of EventEmitter2 (ADR-0007).
 *
 * `emitAsync` awaits every listener, keeping subscribers (audit trail)
 * consistent with the request that triggered them. Replace this adapter
 * with a broker-backed one (Kafka/RabbitMQ/EventBridge) when events
 * need to cross process boundaries — the port stays identical.
 */
@Injectable()
export class EventEmitterDomainEventBus implements DomainEventBus {
  constructor(private readonly emitter: EventEmitter2) {}

  async publish(event: DomainEvent): Promise<void> {
    await this.emitter.emitAsync(event.name, event);
  }
}
