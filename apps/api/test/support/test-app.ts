/**
 * Shared e2e harness: the full HTTP pipeline (routing, versioning,
 * envelope, global guard chain) with REAL RS256 token verification
 * (local JWKS, real signatures) and infrastructure faked in memory.
 */
import {
  Global,
  type INestApplication,
  Module,
  ValidationPipe,
  VersioningType,
} from "@nestjs/common";
import { ConfigModule } from "@nestjs/config";
import { APP_FILTER, APP_GUARD, APP_INTERCEPTOR, APP_PIPE } from "@nestjs/core";
import { Test, type TestingModule } from "@nestjs/testing";
import { createLocalJWKSet, exportJWK, generateKeyPair, SignJWT } from "jose";
import { PinoLogger } from "nestjs-pino";
import type { Server } from "node:http";

import { HttpExceptionFilter } from "../../src/common/filters/http-exception.filter";
import { OrganizationContextGuard } from "../../src/common/guards/organization-context.guard";
import { PermissionsGuard } from "../../src/common/guards/permissions.guard";
import { RolesGuard } from "../../src/common/guards/roles.guard";
import { EventsModule } from "../../src/common/events/events.module";
import { ResponseInterceptor } from "../../src/common/interceptors/response.interceptor";
import { validateEnvironment } from "../../src/config/env.validation";
import { PrismaService } from "../../src/infrastructure/prisma/prisma.service";
import { REDIS_CLIENT } from "../../src/infrastructure/redis/redis.constants";
import { AuditModule } from "../../src/modules/audit/audit.module";
import { Auth0ClaimsMapper } from "../../src/modules/iam/auth0/auth0-claims.mapper";
import { Auth0IdentityProvider } from "../../src/modules/iam/auth0/auth0-identity-provider";
import { JwtAuthGuard } from "../../src/modules/iam/guards/jwt-auth.guard";
import { IDENTITY_PROVIDER } from "../../src/modules/iam/iam.constants";
import { IamModule } from "../../src/modules/iam/iam.module";
import { MembershipsModule } from "../../src/modules/memberships/memberships.module";
import { OrganizationsModule } from "../../src/modules/organizations/organizations.module";
import { PermissionsModule } from "../../src/modules/permissions/permissions.module";
import { RolesModule } from "../../src/modules/roles/roles.module";
import { UsersModule } from "../../src/modules/users/users.module";
import { WorkforceModule } from "../../src/modules/workforce/workforce.module";
import type { InMemoryPrisma } from "./in-memory-prisma";

export const ISSUER = "https://hwp.test.auth0.com/";
export const AUDIENCE = "https://api.hwp.test";
export const NAMESPACE = "https://hwp.blueorbit.dev";

type SigningKey = Awaited<ReturnType<typeof generateKeyPair>>["privateKey"];

const redisFake = {
  get: jest.fn(async () => null),
  set: jest.fn(async () => "OK"),
  del: jest.fn(async () => 1),
  ping: jest.fn(async () => "PONG"),
  quit: jest.fn(async () => "OK"),
};

const loggerFake = {
  setContext: jest.fn(),
  error: jest.fn(),
  warn: jest.fn(),
  info: jest.fn(),
  debug: jest.fn(),
};

export interface TestApp {
  app: INestApplication;
  server: Server;
  sign: (
    claims: Record<string, unknown>,
    options?: { subject?: string; audience?: string; expiresIn?: string },
  ) => Promise<string>;
  close: () => Promise<void>;
}

export async function buildTestApp(
  prismaFake: InMemoryPrisma,
  env: Record<string, string> = {},
): Promise<TestApp> {
  const testEnv: Record<string, string> = {
    NODE_ENV: "test",
    PORT: "4000",
    DATABASE_URL: "postgresql://u:p@localhost:5432/hwp",
    REDIS_HOST: "localhost",
    REDIS_PORT: "6379",
    CORS_ORIGINS: "http://localhost:3000",
    LOG_LEVEL: "error",
    AUTH0_ISSUER_URL: ISSUER,
    AUTH0_AUDIENCE: AUDIENCE,
    IAM_AUTO_PROVISION: "false",
    WEB_BASE_URL: "https://app.hwp.test",
    ...env,
  };
  Object.assign(process.env, testEnv);

  @Global()
  @Module({
    providers: [
      { provide: PrismaService, useFactory: () => prismaFake },
      { provide: REDIS_CLIENT, useValue: redisFake },
      { provide: PinoLogger, useValue: loggerFake },
    ],
    exports: [PrismaService, REDIS_CLIENT, PinoLogger],
  })
  class TestInfrastructureModule {}

  const keyPair = await generateKeyPair("RS256");
  const privateKey: SigningKey = keyPair.privateKey;
  const publicJwk = await exportJWK(keyPair.publicKey);
  publicJwk.kid = "e2e-key";
  publicJwk.alg = "RS256";
  publicJwk.use = "sig";

  // Real provider, real signatures — only the JWKS transport is local.
  const claimsMapper = new Auth0ClaimsMapper({ get: () => NAMESPACE } as never);
  const identityProvider = new Auth0IdentityProvider(
    { issuer: ISSUER, audience: AUDIENCE, clockToleranceSeconds: 5 },
    claimsMapper,
    createLocalJWKSet({ keys: [publicJwk] }),
  );

  const moduleRef: TestingModule = await Test.createTestingModule({
    imports: [
      ConfigModule.forRoot({
        isGlobal: true,
        ignoreEnvFile: true,
        validate: validateEnvironment,
      }),
      TestInfrastructureModule,
      EventsModule,
      AuditModule,
      PermissionsModule,
      RolesModule,
      UsersModule,
      IamModule,
      OrganizationsModule,
      MembershipsModule,
      WorkforceModule,
    ],
    providers: [
      { provide: APP_GUARD, useClass: JwtAuthGuard },
      { provide: APP_GUARD, useClass: OrganizationContextGuard },
      { provide: APP_GUARD, useClass: PermissionsGuard },
      { provide: APP_GUARD, useClass: RolesGuard },
      {
        provide: APP_PIPE,
        useValue: new ValidationPipe({ whitelist: true, transform: true }),
      },
      { provide: APP_FILTER, useClass: HttpExceptionFilter },
      { provide: APP_INTERCEPTOR, useClass: ResponseInterceptor },
    ],
  })
    .overrideProvider(IDENTITY_PROVIDER)
    .useValue(identityProvider)
    .compile();

  const app = moduleRef.createNestApplication();
  app.setGlobalPrefix("api");
  app.enableVersioning({ type: VersioningType.URI, defaultVersion: "1" });
  await app.init();

  const sign = (
    claims: Record<string, unknown>,
    options: { subject?: string; audience?: string; expiresIn?: string } = {},
  ): Promise<string> =>
    new SignJWT(claims)
      .setProtectedHeader({ alg: "RS256", kid: "e2e-key" })
      .setSubject(options.subject ?? "auth0|admin")
      .setIssuer(ISSUER)
      .setAudience(options.audience ?? AUDIENCE)
      .setIssuedAt()
      .setExpirationTime(options.expiresIn ?? "10m")
      .sign(privateKey);

  return {
    app,
    server: app.getHttpServer() as Server,
    sign,
    close: () => app.close(),
  };
}
