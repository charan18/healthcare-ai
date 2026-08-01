import { Global, Module } from "@nestjs/common";

import { PrismaService } from "./prisma.service";

/**
 * Database module (repository infrastructure).
 *
 * Marked global so feature modules can inject `PrismaService`
 * inside their repositories without importing it everywhere.
 * Business logic never touches Prisma directly — repositories do.
 */
@Global()
@Module({
  providers: [PrismaService],
  exports: [PrismaService],
})
export class PrismaModule {}
