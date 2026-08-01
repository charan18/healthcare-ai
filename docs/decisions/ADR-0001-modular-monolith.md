# ADR-0001: Modular monolith over microservices

- Status: accepted
- Date: 2026-07-30

## Context

The platform must evolve from a shift-marketplace MVP into a full healthcare
workforce operating system (attendance, AI rota, compliance, payroll,
analytics). Early microservices would impose distributed-transaction,
deployment-observability and team-coordination costs long before scale
justifies them.

## Decision

One NestJS application organized as strictly bounded feature modules with
clean-architecture layers (controller → service → repository) and
infrastructure behind provider tokens.

## Consequences

- One deployment, one database, one CI pipeline — fast iteration.
- Module boundaries are enforced by convention and review: no cross-module
  imports except through exported providers.
- Any module that later needs independent scaling (e.g. notifications,
  analytics) can be extracted because it never shares code or tables with
  other modules.
- Internal module boundaries give us async seams inside the monolith
  (queues are added per-feature, starting with invitation mail).
