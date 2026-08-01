import { DOMAIN_EVENTS, domainEvent } from "./domain-events";
import { EventEmitterDomainEventBus } from "./event-emitter-domain-event-bus";

describe("EventEmitterDomainEventBus", () => {
  it("publishes events through the emitter and awaits its listeners", async () => {
    const emitter = { emitAsync: jest.fn().mockResolvedValue([]) };
    const bus = new EventEmitterDomainEventBus(emitter as never);

    const event = domainEvent({
      name: DOMAIN_EVENTS.MEMBER_INVITED,
      actorId: "admin-1",
      organizationId: "org-1",
      targetType: "membership",
      targetId: "membership-1",
      metadata: { roles: ["SCHEDULER"] },
    });
    await bus.publish(event);

    expect(emitter.emitAsync).toHaveBeenCalledWith("member.invited", event);
  });

  it("stamps events with an occurrence time", () => {
    const event = domainEvent({
      name: DOMAIN_EVENTS.ORGANIZATION_UPDATED,
      actorId: null,
      organizationId: "org-1",
      targetType: "organization",
      targetId: "org-1",
      metadata: {},
    });
    expect(event.occurredAt).toBeInstanceOf(Date);
  });
});
