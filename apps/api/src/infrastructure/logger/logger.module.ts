import { Module } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { LoggerModule as PinoLoggerModule } from "nestjs-pino";
import { randomUUID } from "node:crypto";
import type { IncomingMessage, ServerResponse } from "node:http";

import type { Environment } from "../../config/env.validation";

/**
 * Structured logging (pino).
 *
 * - Correlation: honours incoming `x-request-id`, else generates one.
 * - Redaction: authorization headers and cookies never reach log sinks.
 * - Transport: pretty-printed in development, JSON in production.
 */
@Module({
  imports: [
    PinoLoggerModule.forRootAsync({
      inject: [ConfigService],
      useFactory: (config: ConfigService<Environment, true>) => ({
        pinoHttp: {
          level: config.get("LOG_LEVEL", { infer: true }),
          genReqId: (req: IncomingMessage, res: ServerResponse) => {
            const incoming = req.headers["x-request-id"];
            const id =
              typeof incoming === "string" && incoming.length > 0
                ? incoming
                : randomUUID();
            res.setHeader("x-request-id", id);
            return id;
          },
          redact: ["req.headers.authorization", "req.headers.cookie"],
          serializers: {
            req: (req: { id: string; method: string; url: string }) => ({
              id: req.id,
              method: req.method,
              url: req.url,
            }),
            res: (res: { statusCode: number }) => ({
              statusCode: res.statusCode,
            }),
          },
          transport:
            config.get("NODE_ENV", { infer: true }) === "development"
              ? { target: "pino-pretty", options: { singleLine: true } }
              : undefined,
        },
      }),
    }),
  ],
})
export class LoggerModule {}
