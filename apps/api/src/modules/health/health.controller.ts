import { Controller, Get } from "@nestjs/common";
import {
  type HealthCheckResult,
  HealthCheck,
  HealthCheckService,
  PrismaHealthIndicator,
} from "@nestjs/terminus";

import { Public } from "../../common/decorators/public.decorator";
import { PrismaService } from "../../infrastructure/prisma/prisma.service";
import { RedisHealthIndicator } from "./redis-health.indicator";

/**
 * Liveness/readiness probe for load balancers, Docker and Kubernetes.
 * Unauthenticated by design — it exposes no sensitive data.
 */
@Public()
@Controller({ path: "health", version: "1" })
export class HealthController {
  constructor(
    private readonly health: HealthCheckService,
    private readonly prismaIndicator: PrismaHealthIndicator,
    private readonly redisIndicator: RedisHealthIndicator,
    private readonly prisma: PrismaService,
  ) {}

  @Get()
  @HealthCheck()
  check(): Promise<HealthCheckResult> {
    return this.health.check([
      () => this.prismaIndicator.pingCheck("database", this.prisma),
      () => this.redisIndicator.pingCheck("redis"),
    ]);
  }
}
