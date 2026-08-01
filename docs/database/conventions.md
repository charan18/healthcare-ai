# Database Conventions

PostgreSQL 16 via Prisma ORM. Rules enforced by review (Sprint 1+ models)
and, where possible, by CI linting of `schema.prisma`.

## Naming

| Scope               | Convention           | Example                       |
| ------------------- | -------------------- | ----------------------------- |
| Tables              | snake_case, plural   | `healthcare_professionals`    |
| Columns             | snake_case           | `license_number`              |
| Prisma model fields | camelCase            | `licenseNumber` (with `@map`) |
| Indexes             | `idx_<table>_<cols>` | `idx_shifts_tenant_start`     |
| Unique              | `uq_<table>_<cols>`  | `uq_users_tenant_email`       |

## Every table

- `id` UUID primary key (`@default(uuid())`, `@db.Uuid`).
- `created_at`, `updated_at` (managed by Prisma `@updatedAt`).
- `deleted_at DateTime?` — soft deletes; repositories filter
  `deletedAt: null` by default.
- `created_by`, `updated_by` UUID references to the acting user
  (populated by services from the authenticated context).

## Multi-tenancy

- Tenant-scoped tables carry `tenant_id` (FK to `tenants`) and composite
  indexes starting with `tenant_id` on every common query path.
- Unique constraints are tenant-scoped (`@@unique([tenantId, email])`),
  never global, unless the entity is genuinely global.

## Migrations

- All schema changes go through `prisma migrate dev` — never
  `db push` outside local development.
- Migrations are committed with the code that needs them and applied in
  deployment via `prisma migrate deploy`.
