import { Inject, Injectable } from "@nestjs/common";
import {
  HealthIndicator,
  type HealthIndicatorResult,
  HealthCheckError,
} from "@nestjs/terminus";
import type { Redis } from "ioredis";

import { REDIS_CLIENT } from "../../infrastructure/redis/redis.constants";

/** Custom Terminus indicator for the shared Redis connection. */
@Injectable()
export class RedisHealthIndicator extends HealthIndicator {
  constructor(@Inject(REDIS_CLIENT) private readonly redis: Redis) {
    super();
  }

  async pingCheck(key: string): Promise<HealthIndicatorResult> {
    try {
      const reply = await this.redis.ping();
      const isHealthy = reply === "PONG";
      return this.getStatus(key, isHealthy, isHealthy ? undefined : { reply });
    } catch (error) {
      throw new HealthCheckError(
        "Redis ping failed",
        this.getStatus(key, false, {
          message: error instanceof Error ? error.message : "unknown error",
        }),
      );
    }
  }
}
