# ADR-0003: API contract — envelopes, versioning, error codes

- Status: accepted
- Date: 2026-07-30

## Context

Web, mobile and future third parties need one stable, self-describing
contract that can evolve without breaking clients.

## Decision

1. **URI versioning** under a global prefix: `/api/v1/…`. New breaking
   versions ship as `v2` alongside; old versions are deprecated, never
   silently changed.
2. **Response envelope** (shared TypeScript types in `@hwp/types`):
   - success → `{ success: true, data, meta }`
   - failure → `{ success: false, error: { code, message, details? }, meta }`
   - `meta` always carries `timestamp`, `requestId`, `version`.
3. **Machine-readable error codes** (`VALIDATION_ERROR`, `NOT_FOUND`, …)
   so clients branch on codes, not message text.
4. **Correlation**: every request carries `x-request-id`, echoed back and
   present in all logs.

## Consequences

- Clients (web today, mobile tomorrow) need exactly one response parser —
  implemented once in `@hwp/api-client`.
- Error codes become part of the public contract and are changed only in
  new API versions.
