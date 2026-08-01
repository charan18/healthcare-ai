# Domain Events Catalog

Source of truth: `apps/api/src/common/events/domain-events.ts`

Every business mutation publishes exactly one domain event after the database
commit (ADR-0007). Services depend only on the `DomainEventBus` **port** —
the transport (EventEmitter2 today, Kafka/RabbitMQ/EventBridge tomorrow) is
interchangeable without touching business logic.

---

## Event envelope

```typescript
interface DomainEvent {
  name: DomainEventName; // one of the catalog keys below
  occurredAt: Date; // when the business mutation committed
  actorId: string | null; // user who performed the action (null = system)
  organizationId: string | null; // organization scope (null = platform-level)
  targetType: string; // aggregate type, e.g. "organization"
  targetId: string; // aggregate id
  metadata: Record<string, unknown>; // PII-free structured details
}
```

**PII rule:** `metadata` must contain only identifiers, slugs, role keys, enum
values and counts — never email addresses, names, phone numbers, tokens or
profile data. The audit trail is built from events; what is safe to audit is
safe to publish.

---

## Publishing an event

```typescript
import { domainEvent, DOMAIN_EVENTS } from "../../common/events/domain-events";

await this.eventBus.publish(
  domainEvent({
    name: DOMAIN_EVENTS.HEALTHCARE_PROFESSIONAL_CREATED,
    actorId: actor.id,
    organizationId: organizationId,
    targetType: "healthcare_professional",
    targetId: professional.id,
    metadata: {
      professionKey: profession.key,
      employmentType: professional.employmentType,
    },
  }),
);
```

---

## Organization events (Sprint 3)

| Event name                    | `name` value                    | Trigger                                                |
| ----------------------------- | ------------------------------- | ------------------------------------------------------ |
| Organization created          | `organization.created`          | New org founded (self-service or platform-provisioned) |
| Organization updated          | `organization.updated`          | Org profile changed                                    |
| Organization deactivated      | `organization.deactivated`      | Org soft-deleted                                       |
| Organization settings updated | `organization.settings_updated` | Settings PATCH                                         |

---

## Membership events (Sprint 3)

| Event name           | `name` value                 | Trigger                          |
| -------------------- | ---------------------------- | -------------------------------- |
| Member invited       | `member.invited`             | Invitation created               |
| Invitation accepted  | `member.invitation_accepted` | Token accepted; status → ACTIVE  |
| Member roles changed | `member.roles_changed`       | Role set replaced atomically     |
| Member deactivated   | `member.deactivated`         | Membership suspended             |
| Member reactivated   | `member.reactivated`         | Membership re-activated          |
| Member removed       | `member.removed`             | Membership hard-removed from org |

---

## Workforce events (Sprint 4)

### Professional profile

| Event name           | `name` value                      | Trigger                              |
| -------------------- | --------------------------------- | ------------------------------------ |
| Professional created | `healthcare_professional.created` | Profile created for a user in an org |
| Professional updated | `healthcare_professional.updated` | Profile fields changed               |
| Professional deleted | `healthcare_professional.deleted` | Profile soft-deleted                 |

### Registrations

| Event name            | `name` value            | Trigger                           |
| --------------------- | ----------------------- | --------------------------------- |
| Registration added    | `registration.added`    | New registration record           |
| Registration updated  | `registration.updated`  | Registration details changed      |
| Registration verified | `registration.verified` | Registration approved or rejected |

### Credentials

| Event name         | `name` value         | Trigger                             |
| ------------------ | -------------------- | ----------------------------------- |
| Credential added   | `credential.added`   | Credential attached to professional |
| Credential removed | `credential.removed` | Credential detached                 |

### Skills

| Event name    | `name` value    | Trigger                        |
| ------------- | --------------- | ------------------------------ |
| Skill added   | `skill.added`   | Skill attached to professional |
| Skill removed | `skill.removed` | Skill detached                 |

### Documents

| Event name       | `name` value       | Trigger           |
| ---------------- | ------------------ | ----------------- |
| Document added   | `document.added`   | Document uploaded |
| Document removed | `document.removed` | Document deleted  |

### Availability

| Event name           | `name` value           | Trigger               |
| -------------------- | ---------------------- | --------------------- |
| Availability updated | `availability.updated` | Availability upserted |

### Verification workflow

| Event name             | `name` value             | Trigger                                 |
| ---------------------- | ------------------------ | --------------------------------------- |
| Verification submitted | `verification.submitted` | Professional submits profile for review |
| Verification approved  | `verification.approved`  | Verifier approves                       |
| Verification rejected  | `verification.rejected`  | Verifier rejects with reason            |

### Profession catalog

| Event name         | `name` value         | Trigger                             |
| ------------------ | -------------------- | ----------------------------------- |
| Profession created | `profession.created` | New profession added to catalog     |
| Profession updated | `profession.updated` | Profession or configuration changed |
| Specialty created  | `specialty.created`  | New specialty added                 |
| Specialty updated  | `specialty.updated`  | Specialty changed                   |

---

## Consumers

| Consumer              | Subscribes to                     | Purpose                                |
| --------------------- | --------------------------------- | -------------------------------------- |
| `AuditEventsListener` | All events (`DOMAIN_EVENT_NAMES`) | Writes append-only `audit_events` rows |

Future consumers (not yet implemented):

- Notification service — `member.invited`, `verification.approved`, `verification.rejected`
- Reporting aggregate — `healthcare_professional.created`, availability events
- Shift eligibility cache invalidation — `verification.*`, `registration.*`

---

## Adding a new event

1. Add the constant to `DOMAIN_EVENTS` in `apps/api/src/common/events/domain-events.ts`.
2. Add `DomainEventName` type is automatically updated (union of `typeof DOMAIN_EVENTS`).
3. Publish it from the service after the repository call.
4. Add a row to this document.
5. The `AuditEventsListener` subscription covers all events via `DOMAIN_EVENT_NAMES` —
   no listener change is required unless you need a custom handler.

---

## Transport

**Current:** `EventEmitter2` (in-process, synchronous await).  
`EventEmitter2` with array-style `@OnEvent([...])` decorators silently fails
to register — use stacked single-event decorators instead (pinned by a unit
spec in `event-emitter-domain-event-bus.spec.ts`).

**Future:** The `DomainEventBus` port has one method (`publish`). Replacing
the adapter with a Kafka or RabbitMQ producer requires only a new
`KafkaDomainEventBus` class implementing the same port and a one-line
module binding change. All publishing code (services) is unchanged.
