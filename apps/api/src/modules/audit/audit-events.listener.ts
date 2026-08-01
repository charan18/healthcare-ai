import { Inject, Injectable } from "@nestjs/common";
import { OnEvent } from "@nestjs/event-emitter";

import { DOMAIN_EVENTS, type DomainEvent } from "../../common/events/domain-events";
import { AUDIT_SERVICE, type AuditService } from "./audit.service";

/**
 * Writes every domain event to the audit trail (ADR-0007). Subscribing
 * to events — rather than calling audit inline in services — keeps
 * business logic free of cross-cutting concerns; the AuditService port
 * remains available for direct calls where no domain event exists.
 *
 * One stacked `@OnEvent` decorator per event, deliberately: the
 * underlying eventemitter2 transport does not fan out array-style
 * registrations (`@OnEvent([...])`) at runtime — the subscription is
 * stored but never matched on emit. Stacked decorators are the
 * supported multi-event mechanism and fail loudly if renamed.
 */
@Injectable()
export class AuditEventsListener {
  constructor(@Inject(AUDIT_SERVICE) private readonly auditService: AuditService) {}

  @OnEvent(DOMAIN_EVENTS.ORGANIZATION_CREATED)
  @OnEvent(DOMAIN_EVENTS.ORGANIZATION_UPDATED)
  @OnEvent(DOMAIN_EVENTS.ORGANIZATION_DEACTIVATED)
  @OnEvent(DOMAIN_EVENTS.ORGANIZATION_SETTINGS_UPDATED)
  @OnEvent(DOMAIN_EVENTS.MEMBER_INVITED)
  @OnEvent(DOMAIN_EVENTS.MEMBER_INVITATION_ACCEPTED)
  @OnEvent(DOMAIN_EVENTS.MEMBER_ROLES_CHANGED)
  @OnEvent(DOMAIN_EVENTS.MEMBER_DEACTIVATED)
  @OnEvent(DOMAIN_EVENTS.MEMBER_REACTIVATED)
  @OnEvent(DOMAIN_EVENTS.MEMBER_REMOVED)
  async onDomainEvent(event: DomainEvent): Promise<void> {
    await this.auditService.record(event);
  }
}
