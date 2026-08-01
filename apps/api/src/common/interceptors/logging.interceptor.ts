import {
  type CallHandler,
  type ExecutionContext,
  Injectable,
  type NestInterceptor,
} from "@nestjs/common";
import type { Request, Response } from "express";
import { PinoLogger } from "nestjs-pino";
import { tap, type Observable } from "rxjs";

/**
 * Global logging interceptor.
 *
 * Complements pino-http with an application-layer completion record
 * that includes handler duration — the signal used for latency SLOs.
 */
@Injectable()
export class LoggingInterceptor implements NestInterceptor {
  constructor(private readonly logger: PinoLogger) {
    this.logger.setContext("HTTP");
  }

  intercept(context: ExecutionContext, next: CallHandler): Observable<unknown> {
    const request = context.switchToHttp().getRequest<Request>();
    const response = context.switchToHttp().getResponse<Response>();
    const startedAt = process.hrtime.bigint();

    return next.handle().pipe(
      tap({
        next: () => this.logCompletion(request, response, startedAt, undefined),
        error: (error: unknown) =>
          this.logCompletion(request, response, startedAt, error),
      }),
    );
  }

  private logCompletion(
    request: Request,
    response: Response,
    startedAt: bigint,
    error: unknown,
  ): void {
    const durationMs = Number(process.hrtime.bigint() - startedAt) / 1_000_000;
    const context = {
      method: request.method,
      url: request.originalUrl,
      statusCode: response.statusCode,
      durationMs: Math.round(durationMs * 100) / 100,
    };

    if (error) {
      this.logger.warn(context, "request completed with error");
    } else {
      this.logger.info(context, "request completed");
    }
  }
}
