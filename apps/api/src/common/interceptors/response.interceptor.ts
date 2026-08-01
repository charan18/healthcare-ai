import {
  type CallHandler,
  type ExecutionContext,
  Injectable,
  type NestInterceptor,
} from "@nestjs/common";
import type { Request } from "express";
import { map, type Observable } from "rxjs";
import type { ApiResponse } from "@hwp/types";

/**
 * Global response interceptor.
 *
 * Wraps every successful payload in the shared `ApiResponse<T>`
 * envelope so web, mobile and third-party consumers parse one shape.
 */
@Injectable()
export class ResponseInterceptor<T> implements NestInterceptor<
  T,
  ApiResponse<T>
> {
  intercept(
    context: ExecutionContext,
    next: CallHandler<T>,
  ): Observable<ApiResponse<T>> {
    const request = context
      .switchToHttp()
      .getRequest<Request & { id?: string }>();

    return next.handle().pipe(
      map((data) => ({
        success: true as const,
        data,
        meta: {
          timestamp: new Date().toISOString(),
          requestId:
            request.id ??
            (request.headers["x-request-id"] as string) ??
            "unknown",
          version: "v1",
        },
      })),
    );
  }
}
