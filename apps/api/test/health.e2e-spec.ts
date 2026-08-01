import {
  Global,
  type INestApplication,
  Module,
  ValidationPipe,
  VersioningType,
} from "@nestjs/common";
import { ConfigModule } from "@nestjs/config";
import { APP_FILTER, APP_INTERCEPTOR, APP_PIPE } from "@nestjs/core";
import { Test, type TestingModule } from "@nestjs/testing";
import { TerminusModule } from "@nestjs/terminus";
import { PinoLogger } from "nestjs-pino";
import request from "supertest";
import type { Server } from "node:http";

import { HttpExceptionFilter } from "../src/common/filters/http-exception.filter";
import { ResponseInterceptor } from "../src/common/interceptors/response.interceptor";
import { validateEnvironment } from "../src/config/env.validation";
import { PrismaService } from "../src/infrastructure/prisma/prisma.service";
import { REDIS_CLIENT } from "../src/infrastructure/redis/redis.constants";
import { HealthModule } from "../src/modules/health/health.module";

/**
 * Health endpoint e2e — boots the real module graph with infrastructure
 * replaced by fakes, exercising the actual HTTP pipeline (envelope,
 * versioning, filters) without needing live Postgres/Redis.
 */
describe("Health (e2e)", () => {
  let app: INestApplication;
  let server: Server;

  // Terminus pings SQL Prisma clients via $runCommandRaw (Mongo) →
  // expects the "mongodb provider" error → falls back to $queryRawUnsafe.
  const prismaFake = {
    $runCommandRaw: jest
      .fn()
      .mockRejectedValue(
        new Error("Use the mongodb provider for $runCommandRaw"),
      ),
    $queryRawUnsafe: jest.fn().mockResolvedValue([{ "?column?": 1 }]),
  };
  const redisFake = {
    ping: jest.fn().mockResolvedValue("PONG"),
    quit: jest.fn(),
  };
  const loggerFake = {
    setContext: jest.fn(),
    error: jest.fn(),
    warn: jest.fn(),
    info: jest.fn(),
  };

  /**
   * Mirrors the real global infrastructure modules (PrismaModule,
   * RedisModule) with fakes — global, so feature modules resolve
   * the tokens exactly as they do in production.
   */
  @Global()
  @Module({
    providers: [
      { provide: PrismaService, useValue: prismaFake },
      { provide: REDIS_CLIENT, useValue: redisFake },
      { provide: PinoLogger, useValue: loggerFake },
    ],
    exports: [PrismaService, REDIS_CLIENT, PinoLogger],
  })
  class TestInfrastructureModule {}

  // @nestjs/config's `validate` hook receives process.env-derived config
  // (load() results merge afterwards), so tests set real env vars.
  const testEnv: Record<string, string> = {
    NODE_ENV: "test",
    PORT: "4000",
    DATABASE_URL: "postgresql://u:p@localhost:5432/hwp",
    REDIS_HOST: "localhost",
    REDIS_PORT: "6379",
    CORS_ORIGINS: "http://localhost:3000",
    LOG_LEVEL: "error",
    AUTH0_ISSUER_URL: "https://hwp.test.auth0.com/",
    AUTH0_AUDIENCE: "https://api.hwp.test",
  };

  beforeAll(async () => {
    Object.assign(process.env, testEnv);

    const moduleRef: TestingModule = await Test.createTestingModule({
      imports: [
        ConfigModule.forRoot({
          isGlobal: true,
          ignoreEnvFile: true,
          validate: validateEnvironment,
        }),
        TerminusModule,
        HealthModule,
        TestInfrastructureModule,
      ],
      providers: [
        {
          provide: APP_PIPE,
          useValue: new ValidationPipe({ whitelist: true, transform: true }),
        },
        { provide: APP_FILTER, useClass: HttpExceptionFilter },
        { provide: APP_INTERCEPTOR, useClass: ResponseInterceptor },
      ],
    }).compile();

    app = moduleRef.createNestApplication();
    app.setGlobalPrefix("api");
    app.enableVersioning({ type: VersioningType.URI, defaultVersion: "1" });
    await app.init();
    server = app.getHttpServer() as Server;
  });

  afterAll(async () => {
    await app?.close();
  });

  it("GET /api/v1/health returns the shared success envelope", async () => {
    const response = await request(server).get("/api/v1/health").expect(200);

    expect(response.body.success).toBe(true);
    expect(response.body.meta.version).toBe("v1");
    expect(response.body.meta.requestId).toBeDefined();
    expect(response.body.data.status).toBe("ok");
    expect(response.body.data.details.database.status).toBe("up");
    expect(response.body.data.details.redis.status).toBe("up");
  });

  it("GET /api/v1/unknown returns the shared error envelope", async () => {
    const response = await request(server).get("/api/v1/unknown").expect(404);

    expect(response.body.success).toBe(false);
    expect(response.body.error.code).toBe("NOT_FOUND");
    expect(response.body.meta.version).toBe("v1");
  });
});
