# Tasks: Automation, Notification & Communication Engine

**Input**: Design documents from `/specs/062-automation-notification-communication-engine/`  
**Prerequisites**: `plan.md`, `spec.md`, `docs/superpowers/plans/2026-11-12-clean-architecture-communications-automation-plan.md`  
**Tests**: Included as explicit TDD verification steps per architectural contract.  
**Organization**: Tasks are grouped by user story to enable independent implementation and testing of each story.

## Format: `[ID] [P?] [Story] Description`
- **[P]**: Can run in parallel (different files, no dependencies)
- **[Story]**: User story from `spec.md` (`[US1]`–`[US7]`; omitted in Setup, Foundational, and Polish phases)
- Include exact file paths in descriptions

---

## Phase 1: Setup (Shared Infrastructure & Primitives)

**Purpose**: Database DDL additions, retention configurations, tenant security primitives, and tooling prerequisites.

- [X] T001 Add `PortalOutboxEventSchema` and `PORTAL_OUTBOX_EVENTS_TABLE_SQL` in `src/server/db/schema.ts`
- [X] T002 [P] Add `ERPNEXT_WEBHOOK_DEDUP_TABLE_SQL` in `src/server/db/schema.ts`
- [X] T003 [P] Add `RETENTION_POLICY` constants (90d body redaction, 30d outbox, 7d dedup, 180d step logs, 500 batch size) in `src/server/db/schema.ts`
- [X] T004 [P] Create `requireTenantId(tenantId, context)` utility in `src/lib/db/tenant-guard.ts`
- [X] T005 [P] Install `dependency-cruiser` as dev dependency in `package.json`

**Checkpoint**: Shared database tables, constants, and tenant primitives ready.

---

## Phase 2: Foundational (Blocking Prerequisites)

**Purpose**: Core cleanup removing inMemoryStore dead code, securing repository queries, and inverting action registration via the Composition Root.

**⚠️ CRITICAL**: Must be completed before ANY user story implementation begins.

- [X] T006 [P] Remove dead `inMemoryStore: Map<>` branches from 7 repos in Communications module: `src/modules/communications/infrastructure/{communication-message,provider-account,provider-metadata,telegram-link,usage-tracking,user-access,campaign}.repo.ts`
- [X] T007 [P] Remove dead `inMemoryStore: Map<>` branches from 3 repos in Notifications module: `src/modules/notifications/infrastructure/{in-app-notification,notification-broadcast,user-preference}.repo.ts`
- [X] T008 [P] Remove dead `inMemoryStore: Map<>` branches from 4 repos in Workflows module: `src/modules/workflows/infrastructure/repos/{workflow-definition,workflow-instance,workflow-step-log,workflow-webhook}.repo.ts`
- [X] T009 [P] Remove dead `inMemoryStore: Map<>` branches from remaining 3 repos: `src/modules/tenants/infrastructure/tenant.repo.ts`, `src/modules/service-reports/infrastructure/service-report.repo.ts`, and `src/modules/service-reports/infrastructure/inbody-assessment.repo.ts`
- [X] T010 Audit and enforce `requireTenantId` guard across all SQL queries in `src/modules/communications/infrastructure/*.repo.ts`
- [X] T011 [P] Audit and enforce `requireTenantId` guard across all SQL queries in `src/modules/notifications/infrastructure/*.repo.ts` and `src/modules/workflows/infrastructure/repos/*.repo.ts`
- [X] T012 Refactor `registerCommunicationsWorkflowActions(registry: IWorkflowRegistry)` in `src/modules/communications/application/workflow-actions.ts` to accept registry parameter instead of importing singleton
- [X] T013 [P] Refactor `registerNotificationsWorkflowActions(registry: IWorkflowRegistry)` in `src/modules/notifications/application/workflow-actions.ts` to accept registry parameter
- [X] T014 [P] Refactor `registerRosterWorkflowActions(registry: IWorkflowRegistry)` in `src/modules/roster/application/workflow-actions.ts` to accept registry parameter
- [X] T015 Create composition root `src/lib/bootstrap/register-workflow-actions.ts` and export `bootstrapAllWorkflowActions(registry)`
- [X] T016 Wire `bootstrapAllWorkflowActions(workflowRegistry)` into `startWorkers()` in `src/lib/queue/workers.ts` and delete `src/modules/workflows/application/bootstrap-default-actions.ts`
- [X] T017 Remove `bootstrapDefaultWorkflowActions()` from constructor in `src/modules/workflows/application/workflow-engine.service.ts` and from `src/modules/workflows/infrastructure/event-bus.listener.ts`
- [X] T018 Create and run unit test `test/lib/bootstrap/register-workflow-actions.test.ts` verifying composition root registration and zero domain imports from workflows

**Checkpoint**: Foundation ready — repositories use MariaDB exclusively, tenant guards are enforced, and circular workflow dependencies are eliminated.

---

## Phase 3: User Story 1 — Guaranteed Async Event Delivery via Transactional Outbox (Priority: P1) 🎯 MVP

**Goal**: Eliminate dual-write vulnerabilities between MariaDB and Redis by persisting async events atomically in MariaDB and dispatching them via a resilient poller.

**Independent Test**: Simulate Redis unreachable, emit a workflow domain event. Verify MariaDB commits workflow instance and outbox row. Start Redis, verify outbox poller picks up pending event, enqueues to BullMQ, and updates status to `dispatched_to_queue`.

### Tests for User Story 1 ⚠️
- [X] T019 [P] [US1] Create unit test `test/lib/outbox/outbox-poller.test.ts` verifying outbox event insertion, status transition to `dispatched_to_queue`, and dead-letter handling after 5 retries

### Implementation for User Story 1
- [X] T020 [US1] Implement `OutboxRepository` with `insertEvent(connection, event)` and `pollPending(limit)` with `FOR UPDATE SKIP LOCKED` in `src/lib/outbox/outbox.repo.ts`
- [X] T021 [US1] Implement `OutboxPollerService` polling every 500ms and dispatching to BullMQ queues in `src/lib/outbox/outbox-poller.service.ts`
- [X] T022 [US1] Start `outboxPollerService.start()` inside `startWorkers()` in `src/lib/queue/workers.ts`
- [X] T023 [US1] Add `createWithConnection(connection, ...)` method in `src/modules/workflows/infrastructure/repos/workflow-instance.repo.ts`
- [X] T024 [US1] Refactor `DomainEventBusListener.handleEvent()` in `src/modules/workflows/infrastructure/event-bus.listener.ts` to commit instance and outbox event in same MariaDB transaction, removing `'tenant-default'` fallback
- [X] T025 [US1] Create integration test `test/modules/workflows/event-bus-outbox.test.ts` verifying `handleEvent()` writes to `portal_outbox_events` and does not call Redis `queue.add()`

**Checkpoint**: User Story 1 complete — transactional outbox guarantees async job delivery without Redis coupling.

---

## Phase 4: User Story 2 — Monotonic Delivery Receipts & Inbound Webhook Reconciliation (Priority: P1)

**Goal**: Prevent out-of-order provider webhooks from regressing message states using SQL-level ordinal guards and deduplication.

**Independent Test**: Mark message as `delivered`. Submit an out-of-order `dispatched` webhook event. Verify update is rejected with `{ updated: false, reason: 'monotonic_guard' }` and message remains `delivered`.

### Tests for User Story 2 ⚠️
- [X] T026 [P] [US2] Create unit test `test/modules/communications/monotonic-status.test.ts` verifying forward transitions succeed and backward transitions (delivered -> dispatched, read -> delivered) are rejected
- [X] T030 [P] [US2] Create unit test `test/modules/communications/webhook-reconciler.test.ts` testing signature validation, dedup, and monotonic status updates

### Implementation for User Story 2
- [X] T027 [US2] Add `MESSAGE_STATUS_ORDINAL` and `getAllowedSourceStatuses` in `src/modules/communications/infrastructure/communication-message.repo.ts`
- [X] T028 [US2] Retrofit `updateStatus()` in `src/modules/communications/infrastructure/communication-message.repo.ts` with `AND status IN (?)` monotonic guard returning `{ updated: boolean; reason?: 'monotonic_guard' | 'not_found' }`
- [X] T029 [US2] Update `CommunicationService.sendMessage()` in `src/modules/communications/application/communication.service.ts` to handle `{ updated: false }` gracefully
- [X] T031 [US2] Implement `WebhookReconcilerService` in `src/modules/communications/application/webhook-reconciler.service.ts` consuming existing verifiers and monotonic `updateStatus()`
- [X] T032 [US2] Wire `webhookReconcilerService.reconcile()` into `src/app/api/webhooks/communications/[provider]/route.ts`

**Checkpoint**: User Story 2 complete — out-of-order delivery receipts cannot corrupt audit log states.

---

## Phase 5: User Story 3 — Dual-Mode Communication Dispatch & Clean Notification Contracts (Priority: P1)

**Goal**: Provide synchronous execution for urgent priority-1 messages, deferred outbox processing for standard messages, and eliminate stale spec imports.

**Independent Test**: Dispatch priority-1 message via `sendMessage()`; verify synchronous adapter execution and `status: 'dispatched'`. Dispatch priority-10 message; verify outbox event created and `status: 'queued'` returned immediately.

### Tests for User Story 3 ⚠️
- [X] T040 [P] [US3] Create unit test `test/modules/communications/send-message-contract.test.ts` verifying sync dispatch for priority 1 and outbox write for priority 10

### Implementation for User Story 3
- [X] T033 [P] [US3] Create `src/modules/notifications/domain/contracts/notification-orchestrator.contract.ts` declaring `NotificationEvent`, `OrchestrationResult`, and `INotificationOrchestrator`
- [X] T034 [P] [US3] Create `src/modules/notifications/domain/contracts/in-app-stream.contract.ts` declaring `InAppNotificationDTO`, `InAppFeedSummaryDTO`, and `InAppStreamEvent`
- [X] T035 [US3] Update imports in `src/modules/notifications/application/in-app-feed.service.ts` to use `../domain/contracts/in-app-stream.contract.ts` instead of `specs/017`
- [X] T036 [US3] Extend `SendMessageRequest` with `dispatchMode?: 'sync' | 'outbox'` and `SendMessageResponse` with `status: 'queued' | 'dispatched'` in `src/modules/communications/domain/contracts/communication-service.ts`
- [X] T037 [US3] Implement dual-mode dispatch in `CommunicationService.sendMessage()` in `src/modules/communications/application/communication.service.ts` (sync for priority-1; outbox for priority-5/10)
- [X] T038 [US3] Refactor `NotificationOrchestrator` in `src/modules/notifications/application/orchestrator.service.ts` to use constructor injection for `ICommunicationService` and eliminate deep singleton imports and `specs/017` references
- [X] T039 [US3] Wire `notificationOrchestrator` instance into `src/lib/bootstrap/register-workflow-actions.ts`

**Checkpoint**: User Story 3 complete — fast-path dispatch, outbox deferral, and contract ownership cleanly established.

---

## Phase 6: User Story 4 — Hardened ERPNext Clinical Webhook Ingestion (Priority: P2)

**Goal**: Guarantee idempotent ERPNext webhook processing, reject unattributable payloads, handle document renames, and write to outbox.

**Independent Test**: Post identical webhook event twice; verify second post returns `{ duplicate: true }`. Post event without tenantId; verify 422 Unprocessable Entity.

### Tests for User Story 4 ⚠️
- [X] T041 [P] [US4] Create unit test `test/server/erpnext/erpnext-webhook-dedup.test.ts` verifying duplicate webhook rejection, missing tenant rejection (422), and after_rename event emission

### Implementation for User Story 4
- [X] T042 [US4] Implement `WebhookDedupRepository.isDuplicate()` using `INSERT IGNORE` in `src/server/erpnext/webhook-dedup.repo.ts`
- [X] T043 [US4] Refactor `src/app/api/webhooks/erpnext/route.ts` to validate explicit `tenantId`, check dedup via `webhookDedupRepo`, dispatch `erpnext.rename.<DocType>` on `after_rename`, and replace direct `queue.add()` with outbox insert

**Checkpoint**: User Story 4 complete — ERPNext integration is idempotent, fail-closed, and outbox-protected.

---

## Phase 7: User Story 5 — Zero-Downtime Vault Master Key Rotation (Priority: P2)

**Goal**: Support seamless cryptographic master key rotation with multi-key decryption and automated credential re-encryption.

**Independent Test**: Encrypt with old master key. Reconfigure environment with new master key and previous key. Verify decryption succeeds and `rotateCredentials()` updates envelope.

### Tests for User Story 5 ⚠️
- [X] T044 [P] [US5] Create unit test `test/lib/crypto/vault-rotation.test.ts` verifying decryption with current key, fallback to previous key, rejection with unknown key, and `rotateCredentials()` re-encryption

### Implementation for User Story 5
- [X] T045 [US5] Add `COMMUNICATION_VAULT_KEY_PREVIOUS` optional 64-hex string to `EnvSchema` in `src/config/env.ts`
- [X] T046 [US5] Implement `getPreviousVaultMasterKey()`, fallback decryption in `decryptCredentials()`, and `rotateCredentials()` in `src/lib/crypto/vault.ts`

**Checkpoint**: User Story 5 complete — provider secrets can be rotated without outage.

---

## Phase 8: User Story 6 — PHI Data Retention, Redaction & Log Lifecycle Management (Priority: P3)

**Goal**: Enforce healthcare privacy standards by purging delivery receipts after 30 days and redacting patient PHI in message bodies after 90 days.

**Independent Test**: Insert mock message older than 90 days. Run `runRetentionPurge()`. Verify `body` is NULL while delivery metadata remains intact.

### Tests for User Story 6 ⚠️
- [X] T047 [P] [US6] Create unit test `test/lib/maintenance/retention-purge.test.ts` verifying 90-day message body redaction (`NULL`), 30-day outbox deletion, 7-day dedup deletion, and 180-day step log deletion

### Implementation for User Story 6
- [X] T048 [US6] Implement chunked `runRetentionPurge()` in `src/lib/maintenance/retention-purge.job.ts` using `RETENTION_POLICY` constants
- [X] T049 [US6] Wire repeatable `retention` queue worker scheduled daily at `03:00` (`Africa/Cairo`) in `src/lib/queue/workers.ts`

**Checkpoint**: User Story 6 complete — automated daily purge daemon guarantees PHI compliance.

---

## Phase 9: User Story 7 — Zero-Downtime Outbox Migration & Dual-Write Verification (Priority: P3)

**Goal**: Provide operational runbooks and data audit verification scripts for safe production rollout.

**Independent Test**: Run `migration-backfill.ts` against database; verify zero status inconsistencies.

- [X] T050 [P] [US7] Create migration playbook documenting Phase A (schema), Phase B (coexistence), and Phase C (cutover) in `docs/architecture/migration-playbook.md`
- [X] T051 [US7] Create verification backfill script `src/lib/maintenance/migration-backfill.ts` to audit `communication_messages` rows for status consistency

**Checkpoint**: User Story 7 complete — migration playbook and validation tooling ready.

---

## Phase 10: Polish, Boundary Linting & Architecture Record

**Purpose**: Automated boundary invariant enforcement, architecture documentation, and final system build verification.

- [X] T052 [P] Create `.dependency-cruiser.cjs` with 6 non-negotiable architectural boundary rules (workflows domain isolation, communications isolation, no spec imports, facade-only imports)
- [X] T053 Add `"lint:boundaries": "depcruise --config .dependency-cruiser.cjs src/modules src/lib src/app"` in `package.json`
- [X] T054 [P] Create `docs/architecture/adr-001-communications-automation-architecture.md` capturing all 12 key architectural decisions and trade-offs
- [X] T055 Execute complete verification gate: `pnpm lint && pnpm type-check && pnpm test && pnpm lint:boundaries && pnpm build`

---

## Dependencies & Execution Order

### Phase Dependencies
- **Setup (Phase 1)**: Can start immediately.
- **Foundational (Phase 2)**: Depends on Phase 1 — **BLOCKS all user stories**.
- **User Story 1 (Phase 3 - Outbox)**: Can start immediately after Foundational.
- **User Story 2 (Phase 4 - Monotonic Webhooks)**: Can start immediately after Foundational (parallel to US1).
- **User Story 3 (Phase 5 - Dual-Mode Dispatch)**: Depends on US1 (outbox repo) and US2 (monotonic status).
- **User Story 4 (Phase 6 - ERPNext Webhooks)**: Depends on US1 (outbox write).
- **User Story 5 (Phase 7 - Vault Rotation)**: Independent; can start after Foundational.
- **User Story 6 (Phase 8 - PHI Retention)**: Depends on US1 (outbox table) and US4 (dedup table).
- **User Story 7 (Phase 9 - Migration Playbook)**: Depends on US1, US2, and US3.
- **Polish (Phase 10)**: Depends on all user stories completing.

### Parallel Opportunities
- In Phase 1: T002, T003, T004, T005 can all run in parallel.
- In Phase 2: T006, T007, T008, T009 (inMemoryStore cleanup) can run in parallel across modules.
- In Phase 2: T013, T014 can run in parallel with T012.
- User Story 1 and User Story 2 can be developed concurrently by separate agents/engineers.
- All test tasks marked `[P]` can be authored prior to implementation.

---

## Implementation Strategy (MVP First)

1. **Step 1: Setup & Foundational**: Complete Phase 1 and Phase 2. Verify all `inMemoryStore` branches are gone and action registration is inverted.
2. **Step 2: MVP Delivery (User Story 1)**: Implement Transactional Outbox and Event Bus Listener wiring. Verify with Redis disruption test.
3. **Step 3: Webhook & Dispatch Hardening (US2 & US3)**: Implement monotonic status guards and dual-mode dispatch.
4. **Step 4: Integration & Security (US4 & US5)**: Hardened ERPNext webhooks and Vault key rotation.
5. **Step 5: Compliance & Operationalization (US6, US7 & Polish)**: Daily PHI retention cron, migration backfill script, `dependency-cruiser` boundary gate, and ADR.
