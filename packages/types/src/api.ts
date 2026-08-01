/**
 * Standard API response envelope shared by every client
 * (web today, React Native/Expo mobile tomorrow).
 *
 * Every successful endpoint returns `ApiResponse<T>`.
 * Every failure returns `ApiErrorResponse` with the same
 * top-level shape so clients only need one parser.
 */

export interface ApiMeta {
  /** ISO-8601 timestamp of the response. */
  timestamp: string;
  /** Correlation id propagated from the request (x-request-id). */
  requestId: string;
  /** API version that served the request, e.g. "v1". */
  version: string;
}

export interface ApiResponse<T> {
  success: true;
  data: T;
  meta: ApiMeta;
}

export interface ApiErrorDetail {
  field?: string;
  code: string;
  message: string;
}

export interface ApiErrorResponse {
  success: false;
  error: {
    code: string;
    message: string;
    details?: ApiErrorDetail[];
  };
  meta: ApiMeta;
}

export type ApiResult<T> = ApiResponse<T> | ApiErrorResponse;

export function isApiError(
  result: ApiResult<unknown>,
): result is ApiErrorResponse {
  return result.success === false;
}

/** Pagination contract reused by every list endpoint. */
export interface PaginationQuery {
  page: number;
  pageSize: number;
}

export interface Paginated<T> {
  items: T[];
  total: number;
  page: number;
  pageSize: number;
  totalPages: number;
}
