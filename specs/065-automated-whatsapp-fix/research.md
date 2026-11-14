# Research: Automated WhatsApp Outbox Dispatch and Queue Worker Fix

**Feature**: `065-automated-whatsapp-fix`  
**Date**: 2026-11-14  

---

## Decision 1: BullMQ Queue Naming Scheme

- **Decision**: Change all `COMMUNICATION_QUEUES` values in `src/config/communications.ts` from colons (`:`) to hyphens (`-`):
  ```typescript
  export const COMMUNICATION_QUEUES = {
    immediate: 'comm-immediate',
    standard: 'comm-standard',
    batch: 'comm-batch',
    dlq: 'comm-dlq',
  } as const;
  ```
- **Rationale**:
  BullMQ uses Redis keys of the pattern `bull:<queueName>:<id>`. When `new Queue('comm:standard')` is called, `QueueBase` in BullMQ asserts `!queueName.includes(':')` and throws `Error: Queue name cannot contain :`. Using hyphenated names (`comm-standard`) complies with BullMQ invariants while maintaining clear namespace segmentation.
- **Alternatives Considered**:
  - *Underscore names (`comm_standard`)*: Allowed, but all other queues in the repo use hyphens (e.g. `appointment-queue`, `payment-processing`). Hyphens provide stylistic consistency.
  - *Keep colons with custom prefix*: Disallowed by BullMQ core validation.

---

## Decision 2: Outbox Consumer Payload Contract

- **Decision**: Define a dedicated `CommunicationOutboxPayloadSchema` in `src/modules/communications/domain/outbox-payload.types.ts`:
  ```typescript
  export const CommunicationOutboxPayloadSchema = z.object({
    messageId: z.string().uuid(),
    tenantId: z.string().min(1),
    channel: z.enum(['email', 'sms', 'whatsapp', 'push', 'telegram']),
    providerAccountId: z.string().min(1),
    providerType: z.string().min(1),
    destination: z.string().min(1),
    priority: z.number().int().optional(),
    dispatchPayload: ChannelDispatchPayloadSchema,
  });
  ```
  And implement `CommunicationService.dispatchOutboxMessage(payload)` instead of calling `sendMessage()`.
- **Rationale**:
  `sendMessage()` generates a new UUID `messageId`, creates a new row in `communication_messages`, and re-inserts into `portal_outbox_events` if priority is 5/10. Passing outbox jobs back into `sendMessage()` causes infinite outbox recursion. `dispatchOutboxMessage()` takes the existing message, checks state, executes the adapter, updates the row to `'dispatched'`, and records usage.
- **Alternatives Considered**:
  - *Pass a flag `isOutboxExecution: true` to `sendMessage()`*: Violates Single Responsibility (SRP). `sendMessage()` handles client-facing ingestion, tier resolution, and outbox buffering. The consumer execution path is distinct.

---

## Decision 3: Worker Idempotency Guard

- **Decision**: Check `communication_messages.status` before executing `adapter.dispatch()`. If the message is already `dispatched`, `delivered`, or `read`, immediately acknowledge the job without calling the external gateway.
- **Rationale**:
  BullMQ retries jobs on unhandled exceptions or network timeouts. If Evolution API receives and sends the WhatsApp message but the HTTP response drops, BullMQ would re-run the job. Checking terminal/forward states in MariaDB prevents sending duplicate WhatsApp messages to the patient.
- **Alternatives Considered**:
  - *Rely solely on provider-level deduplication*: Evolution API does not support native idempotency keys across separate HTTP requests. Application-level state checking is required.

---

## Decision 4: Worker Lifecycle in `startWorkers()`

- **Decision**: Instantiate workers for `comm-standard` (concurrency 10), `comm-immediate` (concurrency 10), and `comm-batch` (concurrency 5) in `src/lib/queue/workers.ts`. Export them in the returned container object so graceful shutdown (`SIGTERM`) closes them properly.
- **Rationale**:
  The background worker process was running without communication queue consumers, causing jobs in Redis to remain unprocessed.
- **Alternatives Considered**:
  - *Run poller directly inside Next.js dev server*: Risky in serverless/production deployments. The existing architectural standard established in Feature 062 runs workers via a standalone process (`pnpm worker` in dev, systemd/PM2 in prod).

---

## Decision 5: Accurate Assessment Dispatch Status Mapping

- **Decision**: Update `AssessmentDispatcherService` to inspect the response from `CommunicationService.sendMessage()`. If `response.status === 'queued'`, record `dispatch_status = 'queued'`. If `response.status === 'dispatched'`, record `dispatch_status = 'sent'`.
- **Rationale**:
  Conforms to Constitution Principle I (*Fail Loud & State Integrity*). The reception desk and doctor appointment directory previously displayed "Sent" for WhatsApp invitations that were merely sitting in the outbox table.
- **Alternatives Considered**:
  - *Keep status 'pending'*: `'queued'` is more descriptive and matches the domain status in `communication_messages`.
