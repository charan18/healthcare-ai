import { Injectable } from "@nestjs/common";
import { Prisma } from "@prisma/client";
import { PinoLogger } from "nestjs-pino";

import type { DomainEvent } from "../../common/events/domain-events";
import { PrismaService } from "../../infrastructure/prisma/prisma.service";
import type { AuditService } from "./audit.service";

/**
 * Database-backed AuditService (ADR-0007): every domain event becomes
 * one append-only row in `audit_events`.
 *
 * Durability contract: audit must never break the business operation —
 * a write failure is logged (with the event, so nothing is silently
 * lost) and swallowed. No PII is persisted beyond what the PII-free
 * DomainEvent envelope already carries.
 */
@Injectable()
export class PrismaAuditService implements AuditService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly logger: PinoLogger,
  ) {
    this.logger.setContext(PrismaAuditService.name);
  }

  async record(event: DomainEvent): Promise<void> {
    try {
      await this.prisma.auditEvent.create({
        data: {
          occurredAt: event.occurredAt,
          actorId: event.actorId,
          organizationId: event.organizationId,
          action: event.name,
          targetType: event.targetType,
          targetId: event.targetId,
          metadata: event.metadata as Prisma.InputJsonValue,
        },
      });
    } catch (error) {
      this.logger.error(
        {
          err: error,
          auditEvent: {
            name: event.name,
            targetType: event.targetType,
            targetId: event.targetId,
          },
        },
        "Failed to persist audit event",
      );
    }
  }
}
