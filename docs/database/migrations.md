# Database Migrations

All schema changes use `prisma migrate dev` (development) and
`prisma migrate deploy` (production/CI). Never use `db push` outside local
development — it does not create a migration file.

Migration files live in `apps/api/prisma/migrations/`.

---

## Migration history

| Migration                                        | Sprint | Description                                                                                                                                                                                                                                                                                                                                                                        |
| ------------------------------------------------ | ------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `20260730210000_identity_access_management`      | 1      | Initial schema: `tenants`, `users`, `roles`, `permissions`, `user_roles`, `role_permissions`, `refresh_tokens`, `password_reset_tokens`. Credential-based auth stack.                                                                                                                                                                                                              |
| `20260731210000_external_identity_provider`      | X      | Drop `refresh_tokens`, `password_reset_tokens`, `users.password_hash`. Add `users.auth0_user_id` (unique) and `users.avatar_url`. Auth0 takes ownership of credentials.                                                                                                                                                                                                            |
| `20260801090000_multi_tenant_organizations`      | 3      | Rename `tenant` → `organization` (table + enum). Add `Membership` pivot with invitation token hash + expiry. Add `registration_number`, `email`, `phone`, `address`, `timezone` to `Organization`. Add `Role.scope`. Rename roles: `SUPER_ADMIN` → `PLATFORM_ADMIN`, `HR` → `SCHEDULER`. Migrate `user_roles` → `ACTIVE` memberships. Drop `user_roles`. Remove `users.tenant_id`. |
| `20260801120000_membership_roles_settings_audit` | 3      | Replace `memberships.role_id` with `membership_roles` join table (data migrated). Add `organization_settings` (1:1, backfilled). Add `audit_events` (append-only, no FKs). Move `organizations.timezone` → `organization_settings`.                                                                                                                                                |
| `20260801_workforce`                             | 4      | Add all workforce tables: `profession`, `profession_configuration`, `profession_default_credential`, `profession_default_skill`, `specialty`, `registration_authority`, `credential`, `skill`, `healthcare_professional`, `professional_registration`, `professional_credential`, `professional_skill`, `document`, `availability`.                                                |

---

## Conventions

### Creating a migration

```bash
# Development — creates migration file + applies it
pnpm --filter=@hwp/api db:migrate

# Or: prisma migrate dev --name descriptive_name
```

### Applying in production / CI

```bash
pnpm --filter=@hwp/api db:migrate:deploy
# or: prisma migrate deploy
```

### Rules

1. **Never edit an applied migration.** If a migration has been applied to
   any environment, it is immutable. Fix forward with a new migration.
2. **Name migrations descriptively.** Use snake_case: `add_shift_table` not
   `migration_123`.
3. **Migrations ship with the code that needs them.** A PR that adds a
   service method using a new column must include the migration in the same PR.
4. **Data migrations in the same file.** If a schema change requires data
   migration (e.g. backfilling a new column), include the `UPDATE` statements
   in the migration SQL file — do not use a separate script.
5. **Destructive changes in a maintenance window.** Dropping columns or tables
   in production requires a maintenance window and coordination with the ops team.
   Two-step safe approach: (a) make the application code column-agnostic,
   deploy, then (b) drop the column in a subsequent migration.
6. **Test with `prisma migrate diff`.** Before committing, verify the generated
   SQL matches expectations:
   ```bash
   prisma migrate diff \
     --from-schema-datasource apps/api/prisma/schema.prisma \
     --to-schema-datamodel apps/api/prisma/schema.prisma \
     --script
   ```

---

## Seeding

The seed script (`apps/api/prisma/seed.ts`) is idempotent (`upsert` for every
row). Run it after every migration:

```bash
pnpm --filter=@hwp/api db:seed
```

Seeded data includes: the full permission catalog, all system roles with their
permission grants, a platform organization, and demo hospital accounts. New
permissions added to `packages/types/src/permissions.ts` are automatically
picked up by the seed and granted to `PLATFORM_ADMIN`.

---

## Local database reset

```bash
infra/scripts/reset-db.sh   # destructive: drop + recreate + migrate + seed
```

Useful after pulling a branch with migrations the local DB doesn't have.
