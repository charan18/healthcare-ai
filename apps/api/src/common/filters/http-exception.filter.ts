import {
  type ArgumentsHost,
  Catch,
  type ExceptionFilter,
  HttpException,
  HttpStatus,
} from "@nestjs/common";
import type { Request, Response } from "express";
import { PinoLogger } from "nestjs-pino";
import type { ApiErrorDetail, ApiErrorResponse } from "@hwp/types";

interface HttpExceptionBody {
  message?: string | string[];
  error?: string;
  code?: string;
}

/**
 * Global exception filter.
 *
 * Every error — expected or not — leaves the API in the shared
 * `ApiErrorResponse` envelope. Internal details are logged with
 * the correlation id but never leaked to clients in production.
 */
@Catch()
export class HttpExceptionFilter implements ExceptionFilter {
  constructor(private readonly logger: PinoLogger) {
    this.logger.setContext(HttpExceptionFilter.name);
  }

  catch(exception: unknown, host: ArgumentsHost): void {
    const ctx = host.switchToHttp();
    const response = ctx.getResponse<Response>();
    const request = ctx.getRequest<Request & { id?: string }>();

    const isProduction = process.env.NODE_ENV === "production";
    const requestId =
      request.id ??
      (request.headers["x-request-id"] as string | undefined) ??
      "unknown";

    let status = HttpStatus.INTERNAL_SERVER_ERROR;
    let code = "INTERNAL_ERROR";
    let message = "An unexpected error occurred";
    let details: ApiErrorDetail[] | undefined;

    if (exception instanceof HttpException) {
      status = exception.getStatus();
      const body = exception.getResponse() as string | HttpExceptionBody;

      if (typeof body === "string") {
        message = body;
      } else if (Array.isArray(body.message)) {
        // class-validator failures: one detail per violation.
        message = "Validation failed";
        code = "VALIDATION_ERROR";
        details = body.message.map((violation) => ({
          code: "INVALID_FIELD",
          message: String(violation),
        }));
      } else if (typeof body.message === "string") {
        message = body.message;
      }

      if (code === "INTERNAL_ERROR") {
        code =
          body && typeof body === "object" && body.code
            ? body.code
            : this.codeFromStatus(status);
      }
    } else {
      this.logger.error(
        { err: exception, requestId },
        "Unhandled exception reached the global filter",
      );
      if (!isProduction && exception instanceof Error) {
        message = exception.message;
      }
    }

    const payload: ApiErrorResponse = {
      success: false,
      error: { code, message, ...(details ? { details } : {}) },
      meta: {
        timestamp: new Date().toISOString(),
        requestId,
        version: "v1",
      },
    };

    response.status(status).json(payload);
  }

  private codeFromStatus(status: number): string {
    const map: Record<number, string> = {
      400: "BAD_REQUEST",
      401: "UNAUTHORIZED",
      403: "FORBIDDEN",
      404: "NOT_FOUND",
      409: "CONFLICT",
      422: "UNPROCESSABLE_ENTITY",
      429: "RATE_LIMITED",
    };
    return map[status] ?? "HTTP_ERROR";
  }
}
