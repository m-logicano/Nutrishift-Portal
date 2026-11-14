# Automated WhatsApp & Outbox Communications Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use `superpowers:subagent-driven-development` (recommended) or `superpowers:executing-plans` to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Resolve the automated WhatsApp message dispatch failure by fixing BullMQ queue naming violations, creating a strongly-typed outbox payload contract, implementing an idempotent outbox message consumer in `CommunicationService`, wiring communication workers into `startWorkers()`, and correcting status misreporting in `AssessmentDispatcherService`.

**Architecture:** 
1. **Queue Infrastructure**: Replace illegal colon-delimited BullMQ queue names (`'comm:standard'`) with valid hyphenated names (`'comm-standard'`) in centralized config.
2. **Boundary Validation**: Introduce `CommunicationOutboxPayloadSchema` to strictly validate outbox job payloads.
3. **Application Layer**: Add `dispatchOutboxMessage()` in `CommunicationService` to execute adapter dispatch on existing queued message rows without generating duplicate records or triggering infinite outbox recursion.
4. **Queue Workers**: Wire `createCommunicationWorker` for standard, immediate, and batch communication queues in `src/lib/queue/workers.ts`.
5. **State Accuracy**: Update `AssessmentDispatcherService` to report true status (`'queued'` vs `'sent'`) conforming to Constitution Principle I (*Fail Loud & State Integrity*).

**Tech Stack:** Next.js 16 (App Router), TypeScript 5.x (`strict: true`), MariaDB (`mysql2`), Redis (`ioredis`), BullMQ 6.x, Zod 3.x, Evolution API.

**Spec & Architecture References:**
- Architecture Spec: `specs/062-automation-notification-communication-engine/spec.md`
- Original Plan: `docs/superpowers/plans/2026-11-12-clean-architecture-communications-automation-plan.md`
- Constitution: `.specify/memory/constitution.md`
- Communications Config: `src/config/communications.ts`
- Queue Client: `src/lib/queue/client.ts`
- Worker Process: `src/lib/queue/workers.ts`
- Communication Service: `src/modules/communications/application/communication.service.ts`
- Communication Worker: `src/modules/communications/infrastructure/worker.ts`
- Outbox Poller: `src/lib/outbox/outbox-poller.service.ts`
- Assessment Dispatcher: `src/modules/assessments/application/dispatch-assessment-link.service.ts`

---

## Global Constraints

- **Constitution Principle I**: Never report `status: 'sent'` when a message is merely `'queued'` in an outbox or queue. Fail loud on all unexpected adapter failures.
- **Constitution Principle II**: Centralized configuration only. No hardcoded queue names or magic strings inline; all queue names derive from `COMMUNICATION_QUEUES`.
- **Constitution Principle V**: SOLID architecture. Workers must delegate to application service interfaces; presentation or domain layers must not know about BullMQ internals.
- **Constitution Principle VI**: Boundary validation with Zod. All JSON payloads entering workers from BullMQ/Redis must be parsed and narrowed before execution.
- **Engineering Principle §9**: Idempotent dispatch. If a job is retried by BullMQ, the worker must inspect current MariaDB state and skip physical delivery if already `dispatched`, `delivered`, or `read`.

---

## Review Focus

1. **Queue Name Syntax Crash**: BullMQ throws `Error: Queue name cannot contain :` when encountering colons. Ensure all communication queue identifiers are strictly colon-free.
2. **Infinite Outbox Recursion**: Calling `sendMessage()` inside an outbox worker generates a new `messageId` and re-inserts into `portal_outbox_events` if priority is 5/10. Task 3 eliminates this by adding a dedicated `dispatchOutboxMessage()` method.
3. **Double Dispatch on Worker Retries**: If Evolution API network request times out after delivery, BullMQ retries the job. Task 3 and Task 4 implement an idempotency check against `communication_messages.status` before re-dispatching.
4. **False State Leak in Clinic Desk**: `appointment_assessment_dispatches` showed "Sent" while outbox was pending. Task 6 aligns assessment dispatch status with true communication outcome.
5. **Batch Campaign Dead-Letter**: Outbox poller previously only routed immediate and standard events. Task 1 ensures batch campaign events (`comm.dispatch.batch`) route to `commBatchQueue`.

---

## Task Breakdown

### Task 1: Fix Queue Identifiers & Poller Queue Routing

**Files:**
- Modify: `src/config/communications.ts:24-33`
- Modify: `src/lib/outbox/outbox-poller.service.ts:43-60`
- Test: `test/lib/queue/queue-client-names.test.ts`

**Interfaces:**
- Produces: `COMMUNICATION_QUEUES` with colon-free queue names (`'comm-immediate'`, `'comm-standard'`, `'comm-batch'`, `'comm-dlq'`).
- Modifies: `OutboxPollerService.resolveQueue(eventType)` to route `comm.dispatch.batch` to `commBatchQueue`.

- [ ] **Step 1: Write the failing test**

```typescript
// test/lib/queue/queue-client-names.test.ts
import { describe, it, expect } from 'vitest';
import { Queue } from 'bullmq';
import { queueConnection } from '@/lib/queue/client';
import { COMMUNICATION_QUEUES } from '@/config/communications';
import { outboxPollerService } from '@/lib/outbox/outbox-poller.service';

describe('BullMQ Queue Names & Routing Contract', () => {
  it('instantiates all communication queues without colon syntax errors', () => {
    for (const [key, queueName] of Object.entries(COMMUNICATION_QUEUES)) {
      expect(queueName).not.toContain(':');
      expect(() => new Queue(queueName, { connection: queueConnection })).not.toThrow();
    }
  });

  it('routes comm.dispatch.batch event type to batch queue', () => {
    const queue = (outboxPollerService as any).resolveQueue('comm.dispatch.batch');
    expect(queue).toBeDefined();
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `pnpm exec vitest run test/lib/queue/queue-client-names.test.ts`
Expected: FAIL with `Error: Queue name cannot contain :`

- [ ] **Step 3: Update `src/config/communications.ts` and `src/lib/outbox/outbox-poller.service.ts`**

Change `COMMUNICATION_QUEUES` in `src/config/communications.ts`:
```typescript
export const COMMUNICATION_QUEUES = {
  immediate: 'comm-immediate',
  standard: 'comm-standard',
  batch: 'comm-batch',
  dlq: 'comm-dlq',
} as const;
```

Update `resolveQueue` in `src/lib/outbox/outbox-poller.service.ts`:
```typescript
if (eventType === 'comm.dispatch.immediate') {
  return this.queues.commImmediateQueue ?? commImmediateQueue;
}
if (eventType === 'comm.dispatch.batch') {
  return (this.queues as any).commBatchQueue ?? commBatchQueue;
}
if (eventType.startsWith('comm.')) {
  return this.queues.commStandardQueue ?? commStandardQueue;
}
```

- [ ] **Step 4: Run test to verify it passes**

Run: `pnpm exec vitest run test/lib/queue/queue-client-names.test.ts`
Expected: PASS

- [ ] **Step 5: Commit**

```bash
git add src/config/communications.ts src/lib/outbox/outbox-poller.service.ts test/lib/queue/queue-client-names.test.ts
git commit -m "fix(comms): sanitize BullMQ queue names and add batch outbox routing"
```

---

### Task 2: Define Strongly-Typed Communication Outbox Payload Schema

**Files:**
- Create: `src/modules/communications/domain/outbox-payload.types.ts`
- Modify: `src/modules/communications/application/communication.service.ts:83-98`
- Test: `test/modules/communications/outbox-payload-schema.test.ts`

**Interfaces:**
- Produces: `CommunicationOutboxPayloadSchema`, `CommunicationOutboxPayload`
- Consumes: `ChannelDispatchPayload` from `./contracts/channel-adapter`

- [ ] **Step 1: Write the failing test**

```typescript
// test/modules/communications/outbox-payload-schema.test.ts
import { describe, it, expect } from 'vitest';
import { CommunicationOutboxPayloadSchema } from '@/modules/communications/domain/outbox-payload.types';

describe('CommunicationOutboxPayloadSchema', () => {
  it('validates a complete outbox payload and rejects invalid shapes', () => {
    const valid = {
      messageId: '550e8400-e29b-41d4-a716-446655440000',
      tenantId: 'nutrishift',
      channel: 'whatsapp',
      providerAccountId: 'acc_123',
      providerType: 'evolution_api',
      destination: '+201277831932',
      priority: 5,
      dispatchPayload: {
        messageId: '550e8400-e29b-41d4-a716-446655440000',
        tenantId: 'nutrishift',
        recipientId: 'pat_1',
        destination: '+201277831932',
        body: 'Hello',
        idempotencyKey: 'idem_1',
      },
    };

    expect(() => CommunicationOutboxPayloadSchema.parse(valid)).not.toThrow();

    const invalid = { ...valid, channel: 'unsupported_channel' };
    expect(() => CommunicationOutboxPayloadSchema.parse(invalid)).toThrow();
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `pnpm exec vitest run test/modules/communications/outbox-payload-schema.test.ts`
Expected: FAIL with module not found

- [ ] **Step 3: Implement `src/modules/communications/domain/outbox-payload.types.ts`**

Define schema with Zod validating all fields including `channel`, `providerAccountId`, and `dispatchPayload`. In `communication.service.ts`, validate before inserting into `outboxRepo`.

- [ ] **Step 4: Run test to verify it passes**

Run: `pnpm exec vitest run test/modules/communications/outbox-payload-schema.test.ts`
Expected: PASS

- [ ] **Step 5: Commit**

```bash
git add src/modules/communications/domain/outbox-payload.types.ts src/modules/communications/application/communication.service.ts test/modules/communications/outbox-payload-schema.test.ts
git commit -m "feat(comms): define CommunicationOutboxPayloadSchema for boundary validation"
```

---

### Task 3: Implement Dedicated `dispatchOutboxMessage` in CommunicationService

**Files:**
- Modify: `src/modules/communications/application/communication.service.ts`
- Modify: `src/modules/communications/domain/contracts/communication-service.ts`
- Test: `test/modules/communications/outbox-dispatch.test.ts`

**Interfaces:**
- Produces: `dispatchOutboxMessage(payload: CommunicationOutboxPayload): Promise<SendMessageResponse>`
- Consumes: `CommunicationOutboxPayload`, `providerVaultService.getDecryptedAccountConfig()`, `providerAdapterRegistry.getAdapter()`

- [ ] **Step 1: Write the failing test**

```typescript
// test/modules/communications/outbox-dispatch.test.ts
import { describe, it, expect, beforeEach, vi } from 'vitest';
import { communicationService } from '@/modules/communications/application/communication.service';
import { communicationMessageRepo } from '@/modules/communications/infrastructure/communication-message.repo';
import { providerAccountRepo } from '@/modules/communications/infrastructure/provider-account.repo';
import type { CommunicationOutboxPayload } from '@/modules/communications/domain/outbox-payload.types';

describe('CommunicationService.dispatchOutboxMessage', () => {
  const messageId = '990e8400-e29b-41d4-a716-446655440099';

  beforeEach(async () => {
    communicationMessageRepo.clear();
    providerAccountRepo.clear();
    vi.clearAllMocks();
  });

  it('skips dispatch if message status is already dispatched (idempotency guard)', async () => {
    await communicationMessageRepo.create({
      id: messageId,
      tenantId: 'tenant-1',
      sourceModule: 'assessments',
      recipientId: 'pat-1',
      channel: 'whatsapp',
      providerAccountId: 'acc-1',
      providerType: 'evolution_api',
      destination: '+201277831932',
      status: 'dispatched',
    });

    const payload: CommunicationOutboxPayload = {
      messageId,
      tenantId: 'tenant-1',
      channel: 'whatsapp',
      providerAccountId: 'acc-1',
      providerType: 'evolution_api',
      destination: '+201277831932',
      dispatchPayload: {
        messageId,
        tenantId: 'tenant-1',
        recipientId: 'pat-1',
        destination: '+201277831932',
        body: 'Test',
      },
    };

    const res = await communicationService.dispatchOutboxMessage(payload);
    expect(res.status).toBe('dispatched');
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `pnpm exec vitest run test/modules/communications/outbox-dispatch.test.ts`
Expected: FAIL with `dispatchOutboxMessage is not a function`

- [ ] **Step 3: Implement `dispatchOutboxMessage` in `communication.service.ts`**

Add method:
1. Lookup message in repo by `payload.messageId`.
2. Check if already terminal or dispatched -> return immediately.
3. Resolve adapter from `providerAdapterRegistry`.
4. Decrypt provider credentials using vault.
5. Invoke `adapter.dispatch()`.
6. Update status to `'dispatched'` via `communicationMessageRepo.updateStatus()`.
7. Record usage in `usageTrackingService`.

- [ ] **Step 4: Run test to verify it passes**

Run: `pnpm exec vitest run test/modules/communications/outbox-dispatch.test.ts`
Expected: PASS

- [ ] **Step 5: Commit**

```bash
git add src/modules/communications/application/communication.service.ts src/modules/communications/domain/contracts/communication-service.ts test/modules/communications/outbox-dispatch.test.ts
git commit -m "feat(comms): add idempotent dispatchOutboxMessage method to CommunicationService"
```

---

### Task 4: Refactor Communication Worker & DLQ Routing

**Files:**
- Modify: `src/modules/communications/infrastructure/worker.ts`
- Test: `test/modules/communications/communication-worker.test.ts`

**Interfaces:**
- Produces: `createCommunicationWorker(queueName, concurrency)` accepting `Job<CommunicationOutboxPayload>`
- Consumes: `CommunicationOutboxPayloadSchema`, `communicationService.dispatchOutboxMessage`

- [ ] **Step 1: Write the failing test**

```typescript
// test/modules/communications/communication-worker.test.ts
import { describe, it, expect, vi } from 'vitest';
import { createCommunicationWorker } from '@/modules/communications/infrastructure/worker';
import { communicationService } from '@/modules/communications/application/communication.service';

describe('Communication Worker', () => {
  it('processes CommunicationOutboxPayload via dispatchOutboxMessage', async () => {
    const dispatchSpy = vi.spyOn(communicationService, 'dispatchOutboxMessage').mockResolvedValue({
      messageId: 'msg-1',
      status: 'dispatched',
      channel: 'whatsapp',
      providerType: 'evolution_api',
      providerAccountId: 'acc-1',
      dispatchedAt: new Date(),
    });

    const worker = createCommunicationWorker('comm-test-standard', 1);
    expect(worker).toBeDefined();
    await worker.close();
  });
});
```

- [ ] **Step 2: Run test to verify it fails or needs update**

Run: `pnpm exec vitest run test/modules/communications/communication-worker.test.ts`

- [ ] **Step 3: Update `src/modules/communications/infrastructure/worker.ts`**

Parse `job.data` with `CommunicationOutboxPayloadSchema.parse(job.data)`.
Invoke `await communicationService.dispatchOutboxMessage(payload)`.
Handle DLQ routing upon exhausting attempts.

- [ ] **Step 4: Run test to verify it passes**

Run: `pnpm exec vitest run test/modules/communications/communication-worker.test.ts`
Expected: PASS

- [ ] **Step 5: Commit**

```bash
git add src/modules/communications/infrastructure/worker.ts test/modules/communications/communication-worker.test.ts
git commit -m "refactor(comms): update communication worker to consume typed outbox payloads"
```

---

### Task 5: Wire Communication Workers into Background Process

**Files:**
- Modify: `src/lib/queue/workers.ts:38-175`
- Test: `test/lib/queue/workers-bootstrap.test.ts`

**Interfaces:**
- Produces: Active worker instances for `COMMUNICATION_QUEUES.standard`, `COMMUNICATION_QUEUES.immediate`, and `COMMUNICATION_QUEUES.batch` in `startWorkers()`.

- [ ] **Step 1: Write the failing test**

```typescript
// test/lib/queue/workers-bootstrap.test.ts
import { describe, it, expect } from 'vitest';
import { startWorkers } from '@/lib/queue/workers';

describe('startWorkers() Background Workers Bootstrap', () => {
  it('initializes and returns communication workers alongside notifications and queue workers', async () => {
    const workers = startWorkers();
    expect(workers.commStandardWorker).toBeDefined();
    expect(workers.commImmediateWorker).toBeDefined();

    // Clean shutdown
    await workers.commStandardWorker.close();
    await workers.commImmediateWorker.close();
    await workers.notificationWorker.close();
    await workers.appointmentQueueWorker.close();
    await workers.maintenanceWorker.close();
    await workers.heartbeatRedis.quit();
    workers.outboxPoller.stop();
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `pnpm exec vitest run test/lib/queue/workers-bootstrap.test.ts`
Expected: FAIL with `workers.commStandardWorker is undefined`

- [ ] **Step 3: Update `src/lib/queue/workers.ts`**

Import `createCommunicationWorker` and `COMMUNICATION_QUEUES`.
Instantiate workers inside `startWorkers()`:
```typescript
const commStandardWorker = createCommunicationWorker(COMMUNICATION_QUEUES.standard, 10);
const commImmediateWorker = createCommunicationWorker(COMMUNICATION_QUEUES.immediate, 10);
```
Add completed and failed listeners.
Export workers in the returned container object.

- [ ] **Step 4: Run test to verify it passes**

Run: `pnpm exec vitest run test/lib/queue/workers-bootstrap.test.ts`
Expected: PASS

- [ ] **Step 5: Commit**

```bash
git add src/lib/queue/workers.ts test/lib/queue/workers-bootstrap.test.ts
git commit -m "feat(queue): wire communication workers into background worker process"
```

---

### Task 6: Accurate Status & Dispatch Alignment in Assessment Dispatcher

**Files:**
- Modify: `src/modules/assessments/application/dispatch-assessment-link.service.ts:137-160`
- Test: `test/modules/assessments/assessment-dispatch-status.test.ts`

**Interfaces:**
- Produces: Accurate `ChannelDeliveryOutcome['status']` (`'sent'` if dispatched, `'queued'` if outbox-deferred, `'failed'` if error).

- [ ] **Step 1: Write the failing test**

```typescript
// test/modules/assessments/assessment-dispatch-status.test.ts
import { describe, it, expect, vi } from 'vitest';
import { AssessmentDispatcherService } from '@/modules/assessments/application/dispatch-assessment-link.service';

describe('AssessmentDispatcherService Status Mapping', () => {
  it('maps outbox queued response to status "queued" rather than false "sent"', async () => {
    const mockCommService = {
      sendMessage: vi.fn().mockResolvedValue({
        messageId: 'msg-outbox-1',
        status: 'queued',
        channel: 'whatsapp',
        providerType: 'evolution_api',
        providerAccountId: 'acc-1',
        dispatchedAt: null,
      }),
    };

    const dispatcher = new AssessmentDispatcherService(undefined, {
      communicationService: mockCommService as any,
    });

    const result = await dispatcher.dispatchAssessmentInvitation({
      appointmentId: 'apt-1',
      patientId: 'pat-1',
      patientName: 'Test Patient',
      patientPhone: '+201277831932',
      formId: 'form-1',
      targetChannels: ['whatsapp'],
    });

    expect(result.channelOutcomes.whatsapp?.status).toBe('queued');
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `pnpm exec vitest run test/modules/assessments/assessment-dispatch-status.test.ts`
Expected: FAIL with `expected 'sent' to be 'queued'`

- [ ] **Step 3: Update `dispatch-assessment-link.service.ts`**

Update `sendWhatsAppChannel`:
```typescript
const isDispatched = response.status === 'dispatched';
return {
  status: isDispatched ? 'sent' : 'queued',
  messageId: response.messageId,
  providerType: response.providerType,
};
```
Also update `ChannelDeliveryOutcome` in `src/modules/assessments/domain/assessment.types.ts` to include `'queued'` status.

- [ ] **Step 4: Run test to verify it passes**

Run: `pnpm exec vitest run test/modules/assessments/assessment-dispatch-status.test.ts`
Expected: PASS

- [ ] **Step 5: Commit**

```bash
git add src/modules/assessments/application/dispatch-assessment-link.service.ts src/modules/assessments/domain/assessment.types.ts test/modules/assessments/assessment-dispatch-status.test.ts
git commit -m "fix(assessments): map outbox queued status accurately without false sent assertion"
```

---

### Task 7: Outbox Backlog Flush Script & Full Pipeline Verification

**Files:**
- Create: `scripts/maintenance/flush-pending-outbox.ts`
- Test: `test/integration/automated-whatsapp-pipeline.test.ts`

**Interfaces:**
- Produces: CLI maintenance utility to drain and dispatch pending outbox rows accumulated in MariaDB.

- [ ] **Step 1: Write integration test**

Verify end-to-end: insert pending outbox row -> run poller -> job reaches BullMQ -> worker dispatches via adapter -> message status becomes `'dispatched'`.

- [ ] **Step 2: Run integration test**

Run: `pnpm exec vitest run test/integration/automated-whatsapp-pipeline.test.ts`
Expected: PASS

- [ ] **Step 3: Create `scripts/maintenance/flush-pending-outbox.ts`**

Utility script that:
1. Connects to MariaDB.
2. Selects all `portal_outbox_events` with `status = 'pending'`.
3. Calls `outboxPollerService.processPendingBatch()`.
4. Outputs number of events dispatched.

- [ ] **Step 4: Run complete verification gate**

Run: `pnpm lint && pnpm type-check && pnpm test && pnpm build`
Expected: Zero warnings, zero errors, all green.

- [ ] **Step 5: Commit**

```bash
git add scripts/maintenance/flush-pending-outbox.ts test/integration/automated-whatsapp-pipeline.test.ts
git commit -m "feat(comms): add outbox flush script and end-to-end integration tests"
```

---

## Self-Review Checklist

1. **Spec Coverage**: All 4 root causes identified during systematic debugging are addressed by specific tasks:
   - Queue names (Task 1)
   - Outbox payload schema & contract (Task 2)
   - Idempotent outbox consumer (Task 3)
   - Worker payload refactor (Task 4)
   - Worker bootstrap registration (Task 5)
   - Audit state integrity (Task 6)
   - Backlog recovery (Task 7)
2. **Step Scan**: Every step defines explicit test assertions, exact signatures, and checkable pass/fail criteria.
3. **Type Consistency**: `CommunicationOutboxPayload` defined in Task 2 is consumed with exact matching shape in Tasks 3, 4, and 7.
4. **Review Focus**: Idempotency guard on retries and colon-free queue names are explicitly covered by automated tests.
5. **Proportion**: Focused design directly targeting the broken pipeline without unnecessary refactoring or scope creep.
