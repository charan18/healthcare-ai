import { Global, Module } from "@nestjs/common";
import { EventEmitterModule } from "@nestjs/event-emitter";

import { DOMAIN_EVENT_BUS } from "./domain-event-bus";
import { EventEmitterDomainEventBus } from "./event-emitter-domain-event-bus";

/**
 * Domain events wiring (ADR-0007) — global so every feature module can
 * inject DOMAIN_EVENT_BUS without imports. Transport: EventEmitter2
 * (in-process); swap the adapter, not the services, to go distributed.
 */
@Global()
@Module({
  imports: [EventEmitterModule.forRoot()],
  providers: [
    { provide: DOMAIN_EVENT_BUS, useClass: EventEmitterDomainEventBus },
  ],
  exports: [DOMAIN_EVENT_BUS],
})
export class EventsModule {}
