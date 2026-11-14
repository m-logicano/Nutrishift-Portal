# Tasks: Automated WhatsApp Outbox Dispatch and Queue Worker Fix

**Input**: Design documents from `specs/065-automated-whatsapp-fix/` (`spec.md`, `plan.md`, `research.md`, `data-model.md`, `contracts/`)  
**Prerequisites**: `spec.md`, `plan.md`, `.specify/memory/constitution.md`  
**Tests**: Automated tests required for all user stories per Constitution Principle VII.  
**Organization**: Tasks are grouped by user story to enable independent implementation and testing.

## Format: `[ID] [P?] [Story] Description`
- **[P]**: Can run in parallel (different files, no dependencies)
- **[Story]**: User story identifier (`[US1]`–`[US5]`)
- Include exact file paths in descriptions

---

## Phase 1: Setup (Contracts & Primitives)

**Purpose**: Scaffolding contract types and boundary definitions.

- [X] T001 Define `CommunicationOutboxPayloadSchema` and TypeScript types in `src/modules/communications/domain/outbox-payload.types.ts`
- [X] T002 [P] Create outbox consumer contract interface in `specs/065-automated-whatsapp-fix/contracts/outbox-consumer.contract.ts`

**Checkpoint**: Shared payload schema ready.

---

## Phase 2: Foundational (Blocking Prerequisites)

**Purpose**: Core configuration and schema validation that MUST be complete before ANY user story can execute.

**⚠️ CRITICAL**: Queue names must be fixed before starting any BullMQ queue or worker.

- [X] T003 Fix queue names in `src/config/communications.ts` (replace `:` with `-`: `comm-immediate`, `comm-standard`, `comm-batch`, `comm-dlq`)
- [X] T004 Update `src/lib/outbox/outbox-poller.service.ts` to map `comm.dispatch.batch` to `commBatchQueue`
- [X] T005 Create unit test verifying queue instantiation without colon errors in `test/lib/queue/queue-client-names.test.ts`
- [X] T006 Create unit test verifying `CommunicationOutboxPayloadSchema` in `test/modules/communications/outbox-payload-schema.test.ts`

**Checkpoint**: Foundation ready — queue names valid and outbox schemas enforced.

---

## Phase 3: User Story 1 - Colon-Free BullMQ Queue Infrastructure & Outbox Dispatch (Priority: P1) 🎯 MVP

**Goal**: Enable outbox poller to reliably dispatch pending outbox events to BullMQ queues without syntax errors.

**Independent Test**: Run `outboxPollerService.processPendingBatch()` against an inserted outbox event; verify successful enqueue to `comm-standard` and transition to `dispatched_to_queue`.

### Tests for User Story 1 ⚠️
- [X] T007 [P] [US1] Create unit test in `test/lib/outbox/outbox-poller-dispatch.test.ts` verifying routing for standard, immediate, and batch communication events

### Implementation for User Story 1
- [X] T008 [US1] Update `CommunicationService.sendMessage()` in `src/modules/communications/application/communication.service.ts` to validate payload with `CommunicationOutboxPayloadSchema` prior to calling `outboxRepo.insertEvent()`
- [X] T009 [US1] Verify poller transitions outbox event status to `dispatched_to_queue` upon BullMQ enqueue

**Checkpoint**: User Story 1 complete — outbox events successfully reach BullMQ queues.

---

## Phase 4: User Story 2 - Idempotent Outbox Consumer & Evolution API Dispatch (Priority: P1)

**Goal**: Consume queued outbox jobs, decrypt vault credentials, execute physical dispatch via Evolution API adapter, update existing message to `dispatched`, and skip already-dispatched messages on retry.

**Independent Test**: Process a `CommunicationOutboxPayload` job; verify adapter invocation, message row update to `dispatched`, and skipping re-dispatch if already terminal.

### Tests for User Story 2 ⚠️
- [X] T010 [P] [US2] Create unit test in `test/modules/communications/outbox-dispatch.test.ts` verifying `dispatchOutboxMessage()` executes adapter, updates status to `dispatched`, records usage, and obeys idempotency guard
- [X] T011 [P] [US2] Create unit test in `test/modules/communications/communication-worker.test.ts` verifying worker parses outbox payload and invokes `dispatchOutboxMessage()`

### Implementation for User Story 2
- [X] T012 [US2] Add `dispatchOutboxMessage(payload: CommunicationOutboxPayload)` method in `src/modules/communications/application/communication.service.ts` with idempotency guard
- [X] T013 [US2] Update `ICommunicationService` interface in `src/modules/communications/domain/contracts/communication-service.ts` to export `dispatchOutboxMessage`
- [X] T014 [US2] Refactor `createCommunicationWorker` in `src/modules/communications/infrastructure/worker.ts` to parse `CommunicationOutboxPayloadSchema` and call `dispatchOutboxMessage()`
- [X] T015 [US2] Wire DLQ routing on retry exhaustion in `src/modules/communications/infrastructure/worker.ts` targeting `COMMUNICATION_QUEUES.dlq`

**Checkpoint**: User Story 2 complete — workers process outbox jobs without duplicate rows or infinite loops.

---

## Phase 5: User Story 3 - Background Queue Worker Process Integration (Priority: P1)

**Goal**: Register communication workers in `startWorkers()` so they automatically start when the worker process runs.

**Independent Test**: Call `startWorkers()`; verify active listeners exist for `comm-standard`, `comm-immediate`, and `comm-batch`.

### Tests for User Story 3 ⚠️
- [X] T016 [P] [US3] Create integration test in `test/lib/queue/workers-bootstrap.test.ts` verifying all workers are instantiated and returned for graceful shutdown

### Implementation for User Story 3
- [X] T017 [US3] Instantiate `createCommunicationWorker` for `COMMUNICATION_QUEUES.standard` (concurrency 10), `COMMUNICATION_QUEUES.immediate` (concurrency 10), and `COMMUNICATION_QUEUES.batch` (concurrency 5) in `src/lib/queue/workers.ts`
- [X] T018 [US3] Attach error and completion loggers to communication workers in `src/lib/queue/workers.ts`
- [X] T019 [US3] Return communication worker instances from `startWorkers()` container object

**Checkpoint**: User Story 3 complete — worker process actively consumes all communication queues.

---

## Phase 6: User Story 4 - Accurate Dispatch Audit State & Assessment Status Mapping (Priority: P2)

**Goal**: Ensure `appointment_assessment_dispatches` accurately records `dispatch_status: 'queued'` when outbox-deferred, and `'sent'` only when dispatched.

**Independent Test**: Dispatch assessment invitation; verify returned status matches `queued` when outbox-deferred and `sent` when synchronous.

### Tests for User Story 4 ⚠️
- [X] T020 [P] [US4] Create unit test in `test/modules/assessments/assessment-dispatch-status.test.ts` verifying outbox response maps to `status: 'queued'`

### Implementation for User Story 4
- [X] T021 [US4] Update `ChannelDeliveryOutcome` in `src/modules/assessments/domain/assessment.types.ts` to include `'queued'` status
- [X] T022 [US4] Refactor `sendWhatsAppChannel` in `src/modules/assessments/application/dispatch-assessment-link.service.ts` to map `response.status === 'dispatched'` to `'sent'` and `'queued'` to `'queued'`
- [X] T023 [US4] Update `resolveAggregateStatus` in `src/modules/assessments/application/dispatch-assessment-link.service.ts` to handle `'queued'` state

**Checkpoint**: User Story 4 complete — clinic desk displays accurate, non-misleading dispatch states.

---

## Phase 7: User Story 5 - Outbox Backlog Flush Utility & End-to-End Verification (Priority: P3)

**Goal**: Drain stalled pending outbox events from MariaDB and verify complete end-to-end pipeline.

**Independent Test**: Run flush utility and execute full verification gate (`pnpm lint && pnpm type-check && pnpm test && pnpm build`).

### Implementation for User Story 5
- [X] T024 [US5] Create maintenance script in `scripts/maintenance/flush-pending-outbox.ts` that queries pending rows in `portal_outbox_events` and runs `outboxPollerService.processPendingBatch()`
- [X] T025 [US5] Create end-to-end pipeline test in `test/integration/automated-whatsapp-pipeline.test.ts` verifying booking -> outbox -> BullMQ -> worker -> Evolution API adapter -> status `dispatched`
- [X] T026 [US5] Run `pnpm lint && pnpm type-check && pnpm test && pnpm build` to verify clean build with zero warnings or errors

**Checkpoint**: User Story 5 complete — stalled backlog cleared and entire pipeline verified green.
