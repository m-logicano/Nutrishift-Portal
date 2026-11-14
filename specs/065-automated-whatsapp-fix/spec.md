# Feature Specification: Automated WhatsApp Outbox Dispatch and Queue Worker Fix

**Feature Branch**: `065-automated-whatsapp-fix`  
**Created**: 2026-11-14  
**Status**: Ready for Planning  
**Input**: System diagnosis of failed automated WhatsApp messages deferred to transactional outbox but never dispatched.

---

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Colon-Free BullMQ Queue Infrastructure & Outbox Dispatch (Priority: P1) 🎯 MVP

As a clinic operations coordinator and system administrator,  
I want automated WhatsApp messages (such as clinical assessment invitations and appointment notifications) placed in the Transactional Outbox to be enqueued into valid BullMQ queues without throwing colon-syntax errors and dispatched to patients reliably,  
So that patients immediately receive their intake links via WhatsApp upon appointment booking.

**Why this priority**:
Currently, all outbox communication messages stall in `portal_outbox_events` with `status: 'pending'` because BullMQ strictly forbids colons (`:`) in queue names, crashing the poller whenever it attempts to instantiate `comm:standard` or `comm:immediate`.

**Independent Test**:
Trigger a communication message with priority 5 into the outbox. Run the outbox poller. Verify the event is successfully dispatched to the BullMQ `comm-standard` queue without throwing `Error: Queue name cannot contain :`, and its status transitions to `dispatched_to_queue`.

**Acceptance Scenarios**:
1. **Given** `COMMUNICATION_QUEUES` configuration, **When** BullMQ queues are instantiated, **Then** none of the queue names contain colons (`:`) and all queues (`comm-immediate`, `comm-standard`, `comm-batch`, `comm-dlq`) initialize cleanly.
2. **Given** a pending outbox event with `event_type: 'comm.dispatch.standard'`, **When** `outboxPollerService.processPendingBatch()` executes, **Then** the job is enqueued to `comm-standard` and marked `dispatched_to_queue`.
3. **Given** a batch campaign outbox event (`comm.dispatch.batch`), **When** the poller resolves the queue, **Then** it routes to `comm-batch`.

---

### User Story 2 - Idempotent Outbox Consumer & Evolution API Dispatch (Priority: P1)

As a patient and clinic nutritionist,  
I want the BullMQ background worker to consume queued communication jobs, resolve decrypted provider credentials from the vault, and dispatch messages to WhatsApp via the Evolution API adapter without generating duplicate database rows or looping,  
So that messages actually arrive on the patient's phone and their status monotonically advances to `dispatched`.

**Why this priority**:
The existing worker code expected `SendMessageRequest` rather than the outbox payload structure. Calling `sendMessage()` inside the worker would create a new message ID and recursively re-insert into the outbox.

**Independent Test**:
Submit a job containing a valid `CommunicationOutboxPayload` to the `comm-standard` queue. Verify the worker executes `dispatchOutboxMessage()`, invokes `EvolutionApiAdapter.dispatch()`, updates the existing row in `communication_messages` to `dispatched`, and records usage stats.

**Acceptance Scenarios**:
1. **Given** a queued communication job, **When** consumed by `createCommunicationWorker`, **Then** the payload is validated against `CommunicationOutboxPayloadSchema` and dispatched via `dispatchOutboxMessage()`.
2. **Given** a message that has already been marked `dispatched`, `delivered`, or `read` in MariaDB, **When** BullMQ retries the job, **Then** the worker skips physical re-dispatch and acknowledges the job (idempotency guard).
3. **Given** an adapter failure, **When** dispatch fails, **Then** the message status is updated to `failed` with error context and rethrown to trigger BullMQ exponential backoff retry up to 5 attempts before DLQ routing.

---

### User Story 3 - Background Queue Worker Process Integration (Priority: P1)

As a platform DevOps engineer,  
I want all communication workers (`comm-standard`, `comm-immediate`, `comm-batch`) registered and running inside `startWorkers()` in `src/lib/queue/workers.ts`,  
So that background processing is active both in development (`pnpm worker`) and on the production server.

**Why this priority**:
Previously, `workers.ts` did not register any worker for communication queues, leaving jobs in Redis indefinitely.

**Independent Test**:
Call `startWorkers()`. Verify `commStandardWorker`, `commImmediateWorker`, and `commBatchWorker` are active and listening on their respective queues.

**Acceptance Scenarios**:
1. **Given** `startWorkers()` invocation, **When** workers initialize, **Then** workers for `comm-standard`, `comm-immediate`, and `comm-batch` are instantiated and returned in the worker container.
2. **Given** process termination (`SIGTERM`), **When** closing workers, **Then** communication workers close cleanly.

---

### User Story 4 - Accurate Dispatch Audit State & Assessment Status Mapping (Priority: P2)

As a clinic receptionist and dietitian,  
I want `appointment_assessment_dispatches` to accurately reflect `dispatch_status: 'queued'` when a WhatsApp invitation is deferred to the outbox, and only show `dispatch_status: 'sent'` once confirmed by the worker or when dispatched synchronously,  
So that clinic staff are never misled by false "Sent" confirmations while messages are still pending delivery.

**Why this priority**:
Violates Constitution Principle I (*Fail Loud & State Integrity*). The assessment dispatcher previously hardcoded `'sent'` whenever `sendMessage()` returned without throwing, even if the message was only queued.

**Independent Test**:
Invoke `AssessmentDispatcherService.dispatchAssessmentInvitation()`. Verify the returned status is `'queued'` when outbox-deferred, and `'sent'` when synchronous.

**Acceptance Scenarios**:
1. **Given** an appointment booking dispatch that defers to outbox, **When** `sendMessage()` returns `{ status: 'queued' }`, **Then** the outcome status is recorded as `'queued'`.
2. **Given** an appointment booking dispatch with `dispatchMode: 'sync'`, **When** `sendMessage()` dispatches immediately, **Then** the outcome status is recorded as `'sent'`.

---

### User Story 5 - Stalled Outbox Backlog Flush Utility (Priority: P3)

As a clinic administrator,  
I want a maintenance command that flushes previously accumulated pending outbox rows,  
So that historical test appointments and stalled patient messages are safely drained and delivered.

**Why this priority**:
Currently, rows like `41c121d0-c0a7-4cb9-b828-dbfb2d3ceca8` (+201277831932) are stalled in MariaDB.

**Independent Test**:
Execute `pnpm exec tsx scripts/maintenance/flush-pending-outbox.ts`. Verify pending rows are picked up by the poller and processed.

---

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: `COMMUNICATION_QUEUES` in `src/config/communications.ts` MUST NOT contain colons (`:`) and MUST use hyphenated identifiers (`comm-immediate`, `comm-standard`, `comm-batch`, `comm-dlq`).
- **FR-002**: `CommunicationOutboxPayloadSchema` MUST strictly validate all outbox job payloads entering BullMQ workers.
- **FR-003**: `CommunicationService.dispatchOutboxMessage()` MUST execute adapter dispatch on existing queued message rows without generating duplicate rows.
- **FR-004**: `CommunicationService.dispatchOutboxMessage()` MUST enforce idempotency by skipping physical dispatch if the message is already `dispatched`, `delivered`, or `read`.
- **FR-005**: `src/lib/queue/workers.ts` MUST instantiate and run workers for `comm-standard`, `comm-immediate`, and `comm-batch`.
- **FR-006**: `AssessmentDispatcherService` MUST NOT hardcode `status: 'sent'` when `CommunicationService.sendMessage()` returns `status: 'queued'`.
- **FR-007**: A maintenance script `scripts/maintenance/flush-pending-outbox.ts` MUST be provided to drain pending outbox rows on demand.

### Non-Functional Requirements

- **NFR-001**: Zero lint warnings, zero TypeScript errors (`strict: true`), all unit and integration tests passing (`pnpm lint && pnpm type-check && pnpm test && pnpm build`).
- **NFR-002**: Concurrency bounded per queue (10 for standard/immediate, 5 for batch) to protect provider rate limits.
