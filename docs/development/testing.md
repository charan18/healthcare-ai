# Testing Guide

---

## Test types

| Type     | Tool             | Location                           | Runs            |
| -------- | ---------------- | ---------------------------------- | --------------- |
| Unit     | Jest + ts-jest   | `*.spec.ts` co-located with source | `pnpm test`     |
| e2e      | Jest + Supertest | `apps/api/test/*.e2e-spec.ts`      | `pnpm test:e2e` |
| Web unit | Vitest           | `apps/web/**/*.test.ts`            | `pnpm test`     |

---

## Running tests

```bash
# All unit tests across all workspaces
pnpm test

# API unit tests only
pnpm --filter=@hwp/api test

# API e2e tests (requires PostgreSQL + Redis or in-memory fakes)
pnpm --filter=@hwp/api test:e2e

# Watch mode (unit)
pnpm --filter=@hwp/api test --watch
```

---

## Unit test conventions

### Location

Co-located with the file being tested:

```
modules/workforce/professionals/professionals.service.ts
modules/workforce/professionals/professionals.service.spec.ts
```

### What to test in a service spec

- **Happy path**: valid input → expected output / side effects.
- **Conflict detection**: duplicate resource → `ConflictException`.
- **Not found**: missing resource → `NotFoundException`.
- **Permission gates**: insufficient permission → `ForbiddenException`.
- **State machine**: valid transitions succeed; invalid transitions throw
  `UnprocessableEntityException`.
- **Event publishing**: after a mutation, `eventBus.publish` is called
  with the correct event name and PII-free metadata.
- **Boundary conditions**: page 0, empty results, max values.

### Mocking pattern

```typescript
const mockRepo = {
  findById: jest.fn(),
  create: jest.fn(),
  update: jest.fn(),
};

const mockEventBus = {
  publish: jest.fn(),
};

const service = new ProfessionalsService(mockRepo as any, mockEventBus as any);

beforeEach(() => jest.clearAllMocks());
```

### Testing event publishing

```typescript
it("publishes HEALTHCARE_PROFESSIONAL_CREATED after create", async () => {
  mockRepo.findByUserAndOrg.mockResolvedValue(null);
  mockRepo.create.mockResolvedValue(fakeProfessional);

  await service.create(createDto, actorId);

  expect(mockEventBus.publish).toHaveBeenCalledWith(
    expect.objectContaining({
      name: DOMAIN_EVENTS.HEALTHCARE_PROFESSIONAL_CREATED,
      targetId: fakeProfessional.id,
    }),
  );
});
```

---

## e2e test conventions

### Location

`apps/api/test/<feature>.e2e-spec.ts`

### What to test in e2e

Every new route group needs at minimum:

1. **Unauthenticated → 401**: no token provided.
2. **Permission denied → 403**: token valid, role without the permission.
3. **Tenant isolation → 403**: org A member cannot access org B's resources.
4. **Happy path → 200/201**: valid request with correct permissions.
5. **Validation → 400**: required fields missing or invalid.

### Using the test helpers

```typescript
import { createTestApp } from "./helpers/app";
import { signToken } from "./helpers/jwt";
import { seedState } from "./seed-state";

describe("Professionals e2e", () => {
  let app: INestApplication;
  let state: SeedState;

  beforeEach(async () => {
    state = await seedState();
    app = await createTestApp(state);
  });

  it("GET /organizations/:orgId/professionals returns 401 without token", async () => {
    await request(app.getHttpServer())
      .get(`/api/v1/organizations/${state.org.id}/professionals`)
      .expect(401);
  });

  it("GET /organizations/:orgId/professionals returns 403 for wrong org", async () => {
    const token = await signToken(state.otherOrgUser);
    await request(app.getHttpServer())
      .get(`/api/v1/organizations/${state.org.id}/professionals`)
      .set("Authorization", `Bearer ${token}`)
      .expect(403);
  });
});
```

### In-memory Prisma

The e2e suite uses in-memory Prisma model implementations to avoid a real
database. When adding a new model, extend `apps/api/test/helpers/prisma-mock.ts`
with the new model's in-memory implementation.

### Real RS256 tokens

The test helper signs JWTs with a local RSA key pair (never the production
Auth0 key). The `createTestApp` factory registers the test JWKS endpoint.
All tokens are expired-aware — use `signToken({ expiresIn: '1h' })`.

---

## Coverage expectations

| Layer           | Coverage target                                                  |
| --------------- | ---------------------------------------------------------------- |
| Service methods | Every public method has at least one test                        |
| Route groups    | Every group has auth + permission + isolation + happy path tests |
| State machines  | Every transition (valid and invalid) is tested                   |
| Configuration   | Env validation tested in `env.validation.spec.ts`                |

There is no numeric coverage threshold — quality of assertions matters more
than line coverage percentage.

---

## CI pipeline

GitHub Actions runs:

1. `pnpm lint` — ESLint across all workspaces
2. `pnpm typecheck` — TypeScript strict mode
3. `pnpm test` — all unit tests
4. `pnpm --filter=@hwp/api test:e2e` — API e2e with PostgreSQL/Redis service containers
5. `pnpm build` — full monorepo build

All steps must be green before merging. The e2e step uses GitHub Actions
service containers (the same images as Docker Compose).
