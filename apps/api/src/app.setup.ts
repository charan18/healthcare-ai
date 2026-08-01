import { type INestApplication, VersioningType } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { Logger } from "nestjs-pino";
import compression from "compression";
import helmet from "helmet";

import type { Environment } from "./config/env.validation";

/**
 * Shared HTTP-layer configuration.
 *
 * Used by both `main.ts` (runtime) and the e2e test harness so tests
 * exercise the exact same pipeline as production: versioning, helmet,
 * compression, CORS and the pino logger.
 */
export function configureApp(app: INestApplication): INestApplication {
  const config = app.get(ConfigService<Environment, true>);

  app.useLogger(app.get(Logger));

  app.use(helmet());
  app.use(compression());

  app.enableCors({
    origin: config.get("CORS_ORIGINS", { infer: true }),
    credentials: true,
    methods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
    allowedHeaders: ["Content-Type", "Authorization", "x-request-id"],
    exposedHeaders: ["x-request-id"],
  });

  app.setGlobalPrefix("api");
  app.enableVersioning({ type: VersioningType.URI, defaultVersion: "1" });

  app.enableShutdownHooks();

  return app;
}
