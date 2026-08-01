import "reflect-metadata";

import {
  DOMAIN_EVENT_NAMES,
  DOMAIN_EVENTS,
  domainEvent,
} from "../../common/events/domain-events";
import type { AuditService } from "./audit.service";
import { AuditEventsListener } from "./audit-events.listener";

/**
 * Guards the exact failure mode the e2e suite caught: the eventemitter2
 * transport silently drops array-style `@OnEvent([...])` registrations,
 * so the listener subscribes with one stacked decorator per event. This
 * spec fails the moment the subscription surface drifts from the
 * domain event catalog (event added, decorator forgotten).
 */
describe("AuditEventsListener", () => {
  it("subscribes to every event in the domain event catalog", () => {
    const metadata: Array<{ event: string }> =
      Reflect.getMetadata(
        "EVENT_LISTENER_METADATA",
        AuditEventsListener.prototype.onDomainEvent,
      ) ?? [];
    const subscribed = metadata.map((entry) => entry.event).sort();
    expect(subscribed).toEqual([...DOMAIN_EVENT_NAMES].sort());
    // Every subscription is a single event name — never an array.
    expect(metadata.every((entry) => typeof entry.event === "string")).toBe(
      true,
    );
  });

  it("forwards every received event to the audit service", async () => {
    const record = jest.fn().mockResolvedValue(undefined);
    const listener = new AuditEventsListener({
      record,
    } as unknown as AuditService);
    const event = domainEvent({
      name: DOMAIN_EVENTS.MEMBER_INVITED,
      actorId: "user-1",
      organizationId: "org-1",
      targetType: "membership",
      targetId: "membership-1",
      metadata: { roles: ["READ_ONLY"] },
    });
    await listener.onDomainEvent(event);
    expect(record).toHaveBeenCalledWith(event);
  });
});
