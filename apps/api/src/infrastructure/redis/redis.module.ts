import {
  Global,
  Inject,
  Module,
  type OnApplicationShutdown,
} from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { Redis } from "ioredis";

import type { Environment } from "../../config/env.validation";
import { REDIS_CLIENT } from "./redis.constants";

/**
 * Redis infrastructure module.
 *
 * A single shared connection backs health checks and the permission cache.
 * The provider token keeps consumers decoupled from ioredis —
 * the client is replaceable without touching feature modules.
 */
@Global()
@Module({
  providers: [
    {
      provide: REDIS_CLIENT,
      inject: [ConfigService],
      useFactory: (config: ConfigService<Environment, true>): Redis =>
        new Redis({
          host: config.get("REDIS_HOST", { infer: true }),
          port: config.get("REDIS_PORT", { infer: true }),
          password: config.get("REDIS_PASSWORD", { infer: true }),
          maxRetriesPerRequest: null,
          lazyConnect: true,
        }),
    },
  ],
  exports: [REDIS_CLIENT],
})
export class RedisModule implements OnApplicationShutdown {
  constructor(@Inject(REDIS_CLIENT) private readonly redis: Redis) {}

  async onApplicationShutdown(): Promise<void> {
    await this.redis.quit();
  }
}
