import { DOMAIN_EVENTS, domainEvent } from "../../common/events/domain-events";
import { PrismaAuditService } from "./prisma-audit.service";

function build(options: { failing?: boolean } = {}) {
  const prisma = {
    auditEvent: {
      create: options.failing
        ? jest.fn().mockRejectedValue(new Error("database unavailable"))
        : jest.fn().mockResolvedValue({ id: "audit-1" }),
    },
  };
  const logger = { setContext: jest.fn(), error: jest.fn() };
  const service = new PrismaAuditService(prisma as never, logger as never);
  return { service, prisma, logger };
}

const event = domainEvent({
  name: DOMAIN_EVENTS.ORGANIZATION_CREATED,
  actorId: "user-1",
  organizationId: "org-1",
  targetType: "organization",
  targetId: "org-1",
  metadata: { slug: "city-general" },
});

describe("PrismaAuditService", () => {
  it("persists the domain event as an append-only audit row", async () => {
    const { service, prisma } = build();
    await service.record(event);
    expect(prisma.auditEvent.create).toHaveBeenCalledWith({
      data: {
        occurredAt: event.occurredAt,
        actorId: "user-1",
        organizationId: "org-1",
        action: "organization.created",
        targetType: "organization",
        targetId: "org-1",
        metadata: { slug: "city-general" },
      },
    });
  });

  it("never lets an audit failure escape into business operations", async () => {
    const { service, logger } = build({ failing: true });
    await expect(service.record(event)).resolves.toBeUndefined();
    expect(logger.error).toHaveBeenCalled();
  });
});
