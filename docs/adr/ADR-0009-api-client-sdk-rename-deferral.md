# ADR-0009 — Defer `packages/api-client` → `packages/sdk` Rename

**Status:** Accepted  
**Date:** 2026-08-01  
**Sprint:** M (Repository Maturity)

---

## Context

The package `packages/api-client` is published internally as `@hwp/api-client`.
It provides a typed Axios client used by `apps/web` today, and will be the
primary integration surface for `apps/mobile` (React Native / Expo) when the
mobile app lands.

The name `api-client` accurately describes the current single-consumer shape
(one HTTP client, one `apps/web` consumer). However, as the mobile app arrives
and potentially a Node.js integration SDK is needed by third parties, a broader
name — `packages/sdk` / `@hwp/sdk` — better reflects the package's intended
scope:

- HTTP client (Axios, React Native compatible)
- Shared type guards / serialization helpers
- Mobile token injection adapter
- Future: WebSocket subscriptions, push notification helpers

---

## Decision

**The rename is deferred.** `packages/api-client` (`@hwp/api-client`) remains
the canonical package name until the mobile app (`apps/mobile`) is ready to
land in the monorepo.

The rename is **not** performed now because:

1. It is a breaking change for any consumer that imports `@hwp/api-client`
   (currently `apps/web`). While all consumers are in-repo, a needless rename
   now creates churn with no user-visible benefit.
2. The mobile app is the forcing function: when `apps/mobile` is introduced,
   it is the natural moment to broaden scope, rename, and publish a proper
   changelog.
3. Sprint M is a documentation and standards sprint — no code changes.

---

## Planned Future State (not binding until actioned)

When `apps/mobile` is introduced:

| Before                               | After                                          |
| ------------------------------------ | ---------------------------------------------- |
| `packages/api-client/`               | `packages/sdk/`                                |
| `@hwp/api-client`                    | `@hwp/sdk`                                     |
| `apps/web` imports `@hwp/api-client` | `apps/web` and `apps/mobile` import `@hwp/sdk` |

Migration steps (to be executed in the mobile sprint):

1. `git mv packages/api-client packages/sdk`
2. Update `package.json` `name` field to `@hwp/sdk`.
3. Update all in-repo imports (`apps/web`, `packages/*`) via codemod or find/replace.
4. Update `pnpm-workspace.yaml` if needed (wildcard already covers `packages/*`).
5. Tag the change in `CHANGELOG.md` as a breaking change.

---

## Consequences

- **No code change now.** `packages/api-client` continues to work as-is.
- The mobile sprint's PR must include the rename as its first commit so
  history is clear.
- This ADR serves as the documented intent so future contributors are not
  surprised by the mismatch between the current name and the broader scope.

---

## References

- [docs/architecture/folder-structure.md](../architecture/folder-structure.md)
- [packages/api-client/package.json](../../packages/api-client/package.json)
