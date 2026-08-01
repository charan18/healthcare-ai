import { Module } from "@nestjs/common";

import { AuditEventsListener } from "./audit-events.listener";
import { AUDIT_SERVICE } from "./audit.service";
import { PrismaAuditService } from "./prisma-audit.service";

/**
 * Audit module (ADR-0007). Provides the AuditService port (Prisma-backed,
 * append-only) and the subscriber turning every domain event into an
 * audit row. Not global: feature modules interact with events, not with
 * audit directly.
 */
@Module({
  providers: [
    AuditEventsListener,
    { provide: AUDIT_SERVICE, useClass: PrismaAuditService },
  ],
  exports: [AUDIT_SERVICE],
})
export class AuditModule {}
