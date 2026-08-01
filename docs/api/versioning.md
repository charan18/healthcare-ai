# API Versioning and Conventions

Based on [ADR-0003](../adr/ADR-0003-api-contract.md).

---

## Versioning

The API uses **URI versioning**: all endpoints are prefixed `/api/v1/`.

```
Base URL (local):       http://localhost:4000
Base URL (production):  https://api.hwp.blueorbit.dev
Versioned prefix:       /api/v1/
```

### Versioning rules

- A new major version (`/api/v2/`) is introduced only for breaking changes
  to the response envelope or a widely-consumed endpoint shape.
- Additive changes (new fields in response, new optional request fields, new
  endpoints) are non-breaking and do not require a version bump.
- Removing or renaming fields, changing error code semantics, or altering
  required request fields are breaking changes requiring a version increment.
- `v1` and the new version may coexist temporarily during a migration window.

### OpenAPI / Swagger

OpenAPI generation is scheduled for Sprint 9 hardening. Until then this
document and the module-specific API docs are the authoritative reference.

---

## Response envelope

Every response uses one of three shapes defined in `packages/types/src/api.ts`:

### Success: `ApiResponse<T>`

```json
{
  "success": true,
  "data": { ... },
  "meta": {
    "timestamp": "2026-08-01T23:08:00.000Z",
    "requestId": "01924a3b-...",
    "version": "v1"
  }
}
```

### Paginated list: `Paginated<T>`

```json
{
  "success": true,
  "data": [ ... ],
  "meta": {
    "timestamp": "...",
    "requestId": "...",
    "version": "v1",
    "pagination": {
      "page": 1,
      "pageSize": 20,
      "total": 47,
      "totalPages": 3
    }
  }
}
```

Pagination query params: `page` (default 1) and `pageSize` (default 20, max 100).

### Error: `ApiErrorResponse`

```json
{
  "success": false,
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "Validation failed",
    "details": [{ "field": "email", "message": "must be a valid email" }]
  },
  "meta": {
    "timestamp": "...",
    "requestId": "...",
    "version": "v1"
  }
}
```

---

## Error codes

Branch on `error.code`, never on `error.message` (messages may change).

| Code                   | HTTP Status | Meaning                                                                   |
| ---------------------- | ----------- | ------------------------------------------------------------------------- |
| `VALIDATION_ERROR`     | 400         | Invalid request body or query params; `details` contains per-field errors |
| `UNAUTHORIZED`         | 401         | Missing, expired or invalid token; email not verified; inactive account   |
| `FORBIDDEN`            | 403         | Valid identity but no permission or inaccessible resource                 |
| `NOT_FOUND`            | 404         | Resource does not exist (and existence is safe to disclose)               |
| `CONFLICT`             | 409         | Resource already exists or a uniqueness constraint was violated           |
| `UNPROCESSABLE_ENTITY` | 422         | Business rule violation (e.g. invalid state machine transition)           |
| `RATE_LIMITED`         | 429         | Rate limit exceeded                                                       |
| `INTERNAL_ERROR`       | 500         | Unexpected server error; reference `requestId` when reporting             |

---

## Common conventions

### Correlation / request id

Every response includes `meta.requestId`. You can propagate your own id by
sending `x-request-id: <uuid>` in the request; it will be echoed back.
Include it in bug reports.

```bash
curl /api/v1/users/me \
  -H "Authorization: Bearer <token>" \
  -H "x-request-id: my-trace-id-123"
```

### Organization context header

For routes that require an organization context without an `:orgId` path param:

```
x-organization-id: <organization-uuid>
```

This is a selector, not a credential — it is re-validated against memberships
server-side on every request.

### Content type

All request bodies and responses use `application/json`. File uploads use
`multipart/form-data`.

### Timestamps

All timestamps are UTC ISO-8601 (`2026-08-01T23:08:00.000Z`). Never assume a
timezone — localization is the client's responsibility.

### Soft-deleted resources

Soft-deleted resources return `404` or `403` on direct access. They are
excluded from list endpoints. Deleted resources cannot be undeleted via the API
(restore is an admin operation).

### Pagination defaults

| Param      | Default | Maximum |
| ---------- | ------- | ------- |
| `page`     | `1`     | —       |
| `pageSize` | `20`    | `100`   |

---

## Health check

```http
GET /api/v1/health
```

No authentication required. Returns database and Redis connectivity status.

```json
{
  "status": "ok",
  "info": {
    "database": { "status": "up" },
    "redis": { "status": "up" }
  }
}
```
