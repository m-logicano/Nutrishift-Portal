# Final Clean Architecture Plan: Scalable Automation, Notification & Communication Engine

> **For agentic workers:** REQUIRED SUB-SKILL: Use `superpowers:subagent-driven-development` (recommended) or `superpowers:executing-plans` to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Harden the existing Automation, Notification, and Communication modules into a production-grade, fault-tolerant system by introducing transactional outbox guaranteed delivery, monotonic webhook state reconciliation, composition-root dependency inversion, sendMessage contract redesign, inMemoryStore cleanup, PHI retention, migration strategy, and architectural boundary enforcement — all grounded in the actual codebase as it exists today.

**Architecture:** Three-layer model:

```
┌─────────────────────────────────────────────────────────┐
│              INFRASTRUCTURE / PLATFORM LAYER            │
│              (Domain-Agnostic — No Business Logic)      │
│                                                         │
│  ┌──────────────┐  ┌──────────┐  ┌───────────────────┐  │
│  │ Workflow      │  │ Queue    │  │ Transactional     │  │
│  │ Engine + AST  │  │ (BullMQ) │  │ Outbox            │  │
│  └──────────────┘  └──────────┘  └───────────────────┘  │
│  ┌──────────────┐  ┌──────────┐  ┌───────────────────┐  │
│  │ Event Bus     │  │ Vault    │  │ Rate Limiter      │  │
│  └──────────────┘  └──────────┘  └───────────────────┘  │
└─────────────────────────────────────────────────────────┘

┌─────────────────────────────────────────────────────────┐
│              DOMAIN MODULES (peers, not a chain)        │
│                                                         │
│  ┌────────────┐ ┌──────────────┐ ┌──────────┐          │
│  │ Patients   │ │ Appointments │ │ Roster   │          │
│  └────────────┘ └──────────────┘ └──────────┘          │
│  ┌────────────┐ ┌──────────────┐ ┌──────────┐          │
│  │ Billing    │ │ Assessments  │ │ Clinical │          │
│  └────────────┘ └──────────────┘ └──────────┘          │
│  ┌───────────────────┐  ┌────────────────────────────┐  │
│  │ Notifications     │──│ Communications (Transport) │  │
│  │ (User Intent)     │  │ (SMTP, WhatsApp, SMS, TG)  │  │
│  └───────────────────┘  └────────────────────────────┘  │
└─────────────────────────────────────────────────────────┘

┌─────────────────────────────────────────────────────────┐
│              BOOTSTRAP / COMPOSITION ROOT               │
│  (Worker entry point: registers all module actions      │
│   into workflow registry — no module imports another)   │
└─────────────────────────────────────────────────────────┘
```

**Key insight:** The Workflow Engine is **domain-agnostic infrastructure**. It calls `registry.getAction(actionId)` — a string lookup with zero imports from any domain module. Any module (patients, billing, roster, communications, notifications) registers actions into it at boot via the Composition Root. The only fixed directional domain dependency is `Notifications → Communications` (fan-out to transport channels).

**Tech Stack:** Next.js 16 (App Router), TypeScript 5.x (`strict: true`), MariaDB (`mysql2`), Redis (`ioredis`), BullMQ, Zod, Sentry, Node.js Crypto (AES-256-GCM).

**Spec & Context References:**
- Roadmap: `specs/052-communications-architecture-roadmap/spec.md`
- Spec-052 Research (remediation decisions): `specs/052-communications-architecture-roadmap/research.md`
- DB Schema: `src/server/db/schema.ts` (14 tables, ~597 lines)
- DB Pool: `src/server/db/pool.ts` (connection pool + `assertMariaDbOrTest`)
- Existing Vault: `src/lib/crypto/vault.ts` (AES-256-GCM, tenant-bound AAD)
- Queue Client: `src/lib/queue/client.ts` (7 BullMQ queues)
- Worker Process: `src/lib/queue/workers.ts` (standalone PM2 process)
- Workflow Engine: `src/modules/workflows/application/workflow-engine.service.ts` (395 lines, DAG executor)
- Workflow Registry: `src/modules/workflows/application/workflow-registry.service.ts`
- Bootstrap (violation): `src/modules/workflows/application/bootstrap-default-actions.ts`
- Communication Service: `src/modules/communications/application/communication.service.ts` (205 lines, synchronous inline dispatch)
- Channel Adapter Contract: `src/modules/communications/domain/contracts/channel-adapter.ts`
- Provider Adapter Registry: `src/modules/communications/infrastructure/provider-adapter.registry.ts` (8 adapters)
- Message Repo: `src/modules/communications/infrastructure/communication-message.repo.ts` (289 lines, dual-driver)
- Notification Orchestrator: `src/modules/notifications/application/orchestrator.service.ts` (98 lines, 2 stale imports)
- Preference Engine: `src/modules/notifications/domain/preference-engine.ts`
- In-App Feed: `src/modules/notifications/application/in-app-feed.service.ts`
- SSE Broker: `src/modules/notifications/infrastructure/sse-broker.ts` (distributed Redis Pub/Sub, 246 lines)
- ERPNext Webhook: `src/app/api/webhooks/erpnext/route.ts` (existing, 105 lines)
- Comm Webhook Verifiers: `src/modules/communications/infrastructure/webhook-verifiers/*.ts` (5 verifiers)

---

## Global Constraints

1. **Workflows is Infrastructure**: Zero domain imports in `src/modules/workflows/`. Action registration happens exclusively in the Composition Root.
2. **Only Directional Dependency**: `Notifications → Communications` (fan-out to transport). All other cross-module coordination is event-driven or via action registry.
3. **Two Databases**: ERPNext MariaDB (clinical SoR) + Portal MariaDB (`nutrishift`). No 3rd datastore.
4. **Transactional Outbox**: Business operations that trigger async work write to `portal_outbox_events` in the same MariaDB transaction. Unprotected `queue.add()` calls are replaced.
5. **Monotonic Status Guards**: `communication_messages.status` updates use `WHERE status IN (...)` to prevent webhook race regression.
6. **Fail-Closed**: Missing webhook signatures → 401/403. Missing vault keys → throw. Missing Redis → `CommunicationRateLimitUnavailableError`. No silent fallbacks. No `'tenant-default'` or `'nutrishift'` fallbacks.
7. **PHI Retention**: 30-day raw webhook purge. 90-day message body redaction. Zero PHI in Sentry/logs.
8. **No inMemoryStore in Production**: All `inMemoryStore` branches guarded by `assertMariaDbOrTest` — dead code in production, active only in `NODE_ENV === 'test'`.

---

## Review Focus (Critical Bugs)

1. **Out-of-order webhook race**: `delivered` arrives before worker writes `dispatched`. Current `updateStatus()` at `communication-message.repo.ts:128-179` has no guard — blind `SET status = ?` will regress state. Task 3 fixes this.
2. **Redis-down job loss**: `event-bus.listener.ts:39-52` does `queue.add()` outside any transaction. If Redis is unreachable, the workflow instance was created in MariaDB but never executed. Task 2 fixes this.
3. **SSE latency vs. outbox**: In-app notifications must remain synchronous (instant SSE push via `sse-broker.ts`). The outbox is for cross-system async work only. Task 5 makes this boundary explicit.
4. **Tenant default fallback**: `event-bus.listener.ts:17` uses `'tenant-default'` when tenantId is missing. `AGENTS.md` forbids silent fallbacks. Task 6 fixes this.
5. **Key rotation**: Current `vault.ts` supports only `v1` envelope prefix. Task 8 adds version-tagged key rotation.
6. **sendMessage() contract ambiguity**: Current `CommunicationService.sendMessage()` does synchronous inline dispatch (resolve → create → dispatch → update). Moving to outbox changes the caller contract. Task 5 defines the split.
7. **Stale spec imports**: `orchestrator.service.ts` imports from `../../../../specs/017-omnichannel-notifications/contracts/...` — dead spec paths. Task 5 fixes this.
8. **inMemoryStore dead branches**: 17 repos contain `inMemoryStore: Map<>` fallback branches guarded by `assertMariaDbOrTest`. These are dead code in production and a maintenance risk. Task 11 removes them.

---

## Task Breakdown

### Task 1: Composition Root — Dependency Inversion for Workflow Action Registration

The bidirectional coupling: `communications/workflow-actions.ts` and `notifications/workflow-actions.ts` import `workflowRegistry` FROM the workflows module to register actions. Meanwhile `workflows/bootstrap-default-actions.ts` imports FROM communications, notifications, and roster. This creates a cycle where every module reaches into every other module.

**Files:**
- Delete: `src/modules/workflows/application/bootstrap-default-actions.ts`
- Create: `src/lib/bootstrap/register-workflow-actions.ts`
- Modify: `src/lib/queue/workers.ts` (add bootstrap call at process entry)
- Modify: `src/modules/workflows/application/workflow-engine.service.ts:41` (remove `bootstrapDefaultWorkflowActions()` call from constructor)
- Modify: `src/modules/workflows/infrastructure/event-bus.listener.ts:15` (remove `bootstrapDefaultWorkflowActions()` call)
- Modify: `src/modules/communications/application/workflow-actions.ts` (accept `IWorkflowRegistry` as parameter)
- Modify: `src/modules/notifications/application/workflow-actions.ts` (same)
- Modify: `src/modules/roster/application/workflow-actions.ts` (same)
- Test: `test/lib/bootstrap/register-workflow-actions.test.ts`

**Interfaces:**
- Produces: `bootstrapAllWorkflowActions(registry: IWorkflowRegistry): void`
- Each module's `register*WorkflowActions` changes from `(): void` to `(registry: IWorkflowRegistry): void`

- [ ] **Step 1: Write failing test** — Test that `bootstrapAllWorkflowActions(mockRegistry)` registers all expected action IDs into the provided registry, and that no file under `src/modules/workflows/` imports from `@/modules/communications`, `@/modules/notifications`, or `@/modules/roster`.
- [ ] **Step 2: Run test to verify it fails** — `pnpm test test/lib/bootstrap/register-workflow-actions.test.ts` → FAIL.
- [ ] **Step 3: Refactor each module's `workflow-actions.ts`** — Accept registry as parameter, remove direct `import { workflowRegistry } from '@/modules/workflows/...'`.
- [ ] **Step 4: Create composition root** — `src/lib/bootstrap/register-workflow-actions.ts` imports all three module registration functions and the `workflowRegistry` singleton.
- [ ] **Step 5: Wire composition root into worker entry point** — In `workers.ts`, call `bootstrapAllWorkflowActions(workflowRegistry)` inside `startWorkers()`. Remove `bootstrapDefaultWorkflowActions()` calls from `WorkflowEngineService` constructor and `DomainEventBusListener.handleEvent`.
- [ ] **Step 6: Delete old bootstrap file** — Delete `src/modules/workflows/application/bootstrap-default-actions.ts`.
- [ ] **Step 7: Run full test suite** — `pnpm test` → PASS.
- [ ] **Step 8: Commit** — `refactor(workflows): move action registration to composition root, invert dependencies`

---

### Task 2: Transactional Outbox Schema & Poller

Replace unprotected `queue.add()` calls (which silently fail when Redis is down) with a MariaDB outbox table written in the same transaction as business operations. The outbox poller feeds BullMQ.

**Files:**
- Modify: `src/server/db/schema.ts` (add `PortalOutboxEventEntity` and `PORTAL_OUTBOX_EVENTS_TABLE_SQL`)
- Create: `src/lib/outbox/outbox.repo.ts`
- Create: `src/lib/outbox/outbox-poller.service.ts`
- Modify: `src/lib/queue/workers.ts` (start outbox poller alongside BullMQ workers)
- Test: `test/lib/outbox/outbox-poller.test.ts`

**Design decision — How Outbox and BullMQ interact:**
The outbox does NOT replace BullMQ. It replaces the unprotected `queue.add()` calls:
1. Business code opens a MariaDB transaction → writes to domain tables → writes to `portal_outbox_events` → commits.
2. Outbox poller (inside worker process) polls pending events every 500ms → enqueues into appropriate BullMQ queue → marks `dispatched_to_queue`.
3. BullMQ workers process jobs as before (retries, DLQ, concurrency).

This gives: transactional guarantees (outbox) + robust async processing (BullMQ retries/DLQ).

**Outbox event schema:** `{ id, tenant_id, event_type, aggregate_type, aggregate_id, payload_json, status, retry_count, created_at, processed_at }`

- [ ] **Step 1: Write failing test** — (a) inserting an outbox event and polling picks it up, (b) polling marks it `dispatched_to_queue`, (c) polling skips dispatched events, (d) after 5 failed retries → `dead_letter`.
- [ ] **Step 2: Run test** → FAIL.
- [ ] **Step 3: Add outbox schema to `schema.ts`** — `PORTAL_OUTBOX_EVENTS_TABLE_SQL` with `SELECT ... FOR UPDATE SKIP LOCKED` support. Index on `(status, created_at)`.
- [ ] **Step 4: Implement `outbox.repo.ts`** — `insertEvent(connection, event)` uses provided PoolConnection for transactional writes. `pollPending(limit)` uses `FOR UPDATE SKIP LOCKED`.
- [ ] **Step 5: Implement `outbox-poller.service.ts`** — Routes to BullMQ queues by `event_type`. On enqueue failure: increment `retry_count`; after 5 → `dead_letter` + Sentry.
- [ ] **Step 6: Start poller in `workers.ts`** — `outboxPoller.start()` inside `startWorkers()`.
- [ ] **Step 7: Run tests** → PASS.
- [ ] **Step 8: Commit** — `feat(outbox): add transactional outbox with MariaDB-to-BullMQ poller`

---

### Task 3: Monotonic Status Guard — Retrofit Existing `updateStatus()`

The existing `communication-message.repo.ts:128-179` does a blind `SET status = ?` with no guard. Out-of-order webhooks will regress `delivered` back to `dispatched`.

**Files:**
- Modify: `src/modules/communications/infrastructure/communication-message.repo.ts:128-179`
- Test: `test/modules/communications/monotonic-status.test.ts`

**Status ordinal map:**
```
queued: 1, dispatched: 2, delivered: 3, read: 4, failed: 99, bounced: 99
```
Terminal states (`failed`, `bounced`) can only be set from `queued` or `dispatched`.

- [ ] **Step 1: Write failing test** — (1) queued→dispatched: succeeds, (2) dispatched→delivered: succeeds, (3) delivered→dispatched: **rejected** `{ updated: false, reason: 'monotonic_guard' }`, (4) read→delivered: rejected, (5) queued→failed: succeeds, (6) delivered→failed: rejected.
- [ ] **Step 2: Run test** → FAIL (current allows all transitions).
- [ ] **Step 3: Modify `updateStatus()`** — Change `WHERE id = ?` to `WHERE id = ? AND status IN (?)`. Return `{ updated: boolean }` based on `affectedRows`.
- [ ] **Step 4: Update callers** — `communication.service.ts:98` and webhook handlers handle `{ updated: false }` gracefully (log, don't throw).
- [ ] **Step 5: Run tests** → PASS.
- [ ] **Step 6: Commit** — `fix(communications): add monotonic status guard to prevent webhook state regression`

---

### Task 4: Wire Outbox into Existing Business Operations

Replace unprotected `queue.add()` calls with outbox writes inside MariaDB transactions.

**Files:**
- Modify: `src/modules/workflows/infrastructure/event-bus.listener.ts:38-55` (replace `queue.add()` with outbox insert)
- Modify: `src/app/api/webhooks/erpnext/route.ts:71-84` (replace `queue.add()` with outbox insert)
- Test: `test/modules/workflows/event-bus-outbox.test.ts`

- [ ] **Step 1: Write failing test** — `DomainEventBusListener.handleEvent()` writes to `portal_outbox_events` in a MariaDB transaction instead of calling `queue.add()`.
- [ ] **Step 2: Run test** → FAIL.
- [ ] **Step 3: Refactor `event-bus.listener.ts`** — Replace `queue.add()` with `outboxRepo.insertEvent(connection, ...)` inside the same transaction. Remove `'tenant-default'` fallback — require explicit `tenantId` or throw.
- [ ] **Step 4: Refactor ERPNext webhook route** — Replace `queue.add()` with outbox insert. Outbox poller routes `event_type: 'appointment.recalculate'` to appointment queue.
- [ ] **Step 5: Run tests** → PASS.
- [ ] **Step 6: Commit** — `feat(outbox): replace unprotected queue.add calls with transactional outbox writes`

---

### Task 5: sendMessage() Contract Redesign & Notification Orchestrator Cleanup

This is the single most critical transformation. Today, `CommunicationService.sendMessage()` does **synchronous inline dispatch**: resolve account → insert `queued` row → dispatch via adapter → update to `dispatched`. It runs inside the calling context (BullMQ worker or server action). The Notification Orchestrator calls it directly and expects `status: 'dispatched'` back.

Additionally, `orchestrator.service.ts` has two stale imports:
- Line 1: `import from '../../../../specs/017-omnichannel-notifications/contracts/notification-orchestrator.contract'` — dead spec path
- Line 11: `import { communicationService } from '@/modules/communications/application/communication.service'` — deep singleton import, bypasses facade

**Files:**
- Modify: `src/modules/communications/application/communication.service.ts`
- Modify: `src/modules/communications/domain/contracts/communication-service.ts` (extend `SendMessageResponse`)
- Modify: `src/modules/notifications/application/orchestrator.service.ts` (fix stale spec imports + singleton import)
- Create: `src/modules/notifications/domain/contracts/notification-orchestrator.contract.ts` (move contract from specs/)
- Test: `test/modules/communications/send-message-contract.test.ts`

**Design decision — Two dispatch paths:**

| Path | When | Mechanism | Caller sees |
|---|---|---|---|
| **Synchronous fast-path** | Priority 1 (OTP, payment receipts) + BullMQ worker context (already async) | Direct `adapter.dispatch()` as today | `status: 'dispatched'` |
| **Outbox-deferred** | Priority 5/10 (reminders, marketing) from server actions/API routes | Write to outbox only | `status: 'queued'` |
| **In-app (always sync)** | All in-app notifications | Direct DB write + SSE push via `sse-broker.ts` | Instant real-time |

The `sendMessage()` method gains an optional `dispatchMode` parameter:
- `'sync'` (default in BullMQ worker context, default for priority 1): synchronous dispatch as today
- `'outbox'` (default for priority 5/10 from server actions): write to outbox only, return `status: 'queued'`

This avoids breaking existing BullMQ worker callers which already expect `status: 'dispatched'`.

- [ ] **Step 1: Write failing test** — (a) priority-1 message dispatches synchronously → `status: 'dispatched'`, (b) priority-10 message via outbox → `status: 'queued'`, (c) explicit `dispatchMode: 'sync'` overrides default.
- [ ] **Step 2: Run test** → FAIL.
- [ ] **Step 3: Extend `SendMessageResponse`** — Add `status: 'queued' | 'dispatched'` (already `'dispatched'`, add `'queued'` variant).
- [ ] **Step 4: Add `dispatchMode` to `sendMessage()`** — When `'outbox'`: skip adapter dispatch, write to outbox, return `status: 'queued'`. When `'sync'`: dispatch as today.
- [ ] **Step 5: Fix `orchestrator.service.ts` imports** — (a) Create `src/modules/notifications/domain/contracts/notification-orchestrator.contract.ts` with the contract types, import from there instead of `../../../../specs/...`. (b) Remove `import { communicationService }` singleton deep import → accept `ICommunicationService` via constructor injection. Wire from composition root.
- [ ] **Step 6: Update `orchestrator.service.ts` dispatch calls** — For external channels: use `dispatchMode: 'outbox'` for priority 5/10, `dispatchMode: 'sync'` for priority 1 (urgent OTP, payment receipts).
- [ ] **Step 7: Run tests** → PASS.
- [ ] **Step 8: Commit** — `feat(communications): split sendMessage into sync fast-path and outbox-deferred modes`

---

### Task 6: ERPNext Webhook Handler Hardening

The existing handler at `src/app/api/webhooks/erpnext/route.ts` has: no deduplication, `'tenant-default'` silent fallback, swallowed queue errors, no `after_rename` handling. Task 4 replaces `queue.add()` with outbox. This task addresses the remaining gaps.

**Files:**
- Modify: `src/app/api/webhooks/erpnext/route.ts`
- Create: `src/server/erpnext/webhook-dedup.repo.ts`
- Modify: `src/server/db/schema.ts` (add dedup table)
- Test: `test/server/erpnext/erpnext-webhook-dedup.test.ts`

- [ ] **Step 1: Write failing test** — (a) duplicate `(doctype, docname, modified)` returns `{ duplicate: true }`, (b) `after_rename` emits rename domain event, (c) missing `tenantId` throws instead of `'tenant-default'`.
- [ ] **Step 2: Run test** → FAIL.
- [ ] **Step 3: Add dedup table** — `erpnext_webhook_dedup` with `(doctype, docname, modified)` unique key, 7-day expiry via retention job.
- [ ] **Step 4: Implement dedup + rename handling** — On `after_rename`: emit `erpnext.rename.<DocType>`. Remove `'tenant-default'` — require `tenantId`/`company` or reject HTTP 422.
- [ ] **Step 5: Run tests** → PASS.
- [ ] **Step 6: Commit** — `fix(erpnext): add webhook deduplication, rename handling, remove tenant fallback`

---

### Task 7: Webhook Reconciliation for Communication Providers

Adds out-of-order status reconciliation using the monotonic guard from Task 3, and deduplication using existing `findByProviderMessageId()`.

**Files:**
- Create: `src/modules/communications/application/webhook-reconciler.service.ts`
- Modify: `src/app/api/webhooks/communications/[provider]/route.ts` (use reconciler)
- Test: `test/modules/communications/webhook-reconciler.test.ts`

- [ ] **Step 1: Write failing test** — (a) valid `delivered` for `queued` message → advances status, (b) duplicate `provider_message_id` → `{ duplicate: true }`, (c) `delivered` for already-`read` → `{ processed: false }` (not an error), (d) invalid signature → HTTP 401.
- [ ] **Step 2: Run test** → FAIL.
- [ ] **Step 3: Implement reconciler** — Verify signature fail-closed → parse status → dedup check → monotonic `updateStatus()` → return fast (<100ms).
- [ ] **Step 4: Wire into `[provider]/route.ts`**
- [ ] **Step 5: Run tests** → PASS.
- [ ] **Step 6: Commit** — `feat(communications): add webhook reconciler with monotonic status and dedup`

---

### Task 8: Vault Key Rotation Support

The existing `src/lib/crypto/vault.ts` works correctly (AES-256-GCM, tenant AAD, `v1` prefix) but supports only a single master key.

**Files:**
- Modify: `src/lib/crypto/vault.ts`
- Modify: `src/config/env.ts` (add `COMMUNICATION_VAULT_KEY_PREVIOUS` optional var)
- Test: `test/lib/crypto/vault-rotation.test.ts`

- [ ] **Step 1: Write failing test** — (a) previous-key ciphertext decrypts, (b) current-key ciphertext decrypts, (c) unknown key throws, (d) `rotateCredentials()` re-encrypts to current key.
- [ ] **Step 2: Run test** → FAIL.
- [ ] **Step 3: Implement multi-key decryption** — Try current key; catch auth tag failure → try `COMMUNICATION_VAULT_KEY_PREVIOUS`; both fail → throw explicit error.
- [ ] **Step 4: Run tests** → PASS.
- [ ] **Step 5: Commit** — `feat(vault): add key rotation support with previous-key fallback`

---

### Task 9: PHI Retention, Log Purge & Table Growth Strategy

Addresses unbounded growth of `communication_messages`, `workflow_step_logs`, and `portal_outbox_events`. Implements both retention purge AND partitioning strategy.

**Files:**
- Create: `src/lib/maintenance/retention-purge.job.ts`
- Modify: `src/lib/queue/workers.ts` (schedule daily cron)
- Modify: `src/server/db/schema.ts` (add retention config constants, partitioning comments)
- Test: `test/lib/maintenance/retention-purge.test.ts`

**Retention policy:**

| Table | Retention | Action |
|---|---|---|
| `communication_messages.body` | 90 days | `SET body = NULL` (redact PHI, retain metadata) |
| `portal_outbox_events` (dispatched) | 30 days | `DELETE` |
| `erpnext_webhook_dedup` | 7 days | `DELETE` |
| `workflow_step_logs` | 180 days | `DELETE` (step-level detail; workflow_instances kept) |
| `communication_account_usage_stats` | 365 days | `DELETE` (monthly aggregates rebuilt from remaining data) |

**Partitioning strategy (documented for future scale):**
- `communication_messages`: partition by `RANGE(TO_DAYS(created_at))` monthly when table exceeds 10M rows.
- `workflow_step_logs`: same approach, partition monthly.
- Document in ADR (Task 14) — don't implement partitioning now (pre-production, no volume), but design schema to be partition-compatible (no unique keys spanning non-partition columns).

- [ ] **Step 1: Write failing test** — (a) messages >90 days get `body = NULL` but retain status/created_at/error_code, (b) outbox events >30 days deleted, (c) dedup >7 days deleted, (d) step_logs >180 days deleted, (e) batch processing in chunks of 500.
- [ ] **Step 2: Run test** → FAIL.
- [ ] **Step 3: Implement retention job** — Chunked operations. Runs at 03:00 Cairo time.
- [ ] **Step 4: Wire into worker process** — BullMQ repeatable: `{ repeat: { pattern: '0 3 * * *', tz: 'Africa/Cairo' } }`.
- [ ] **Step 5: Run tests** → PASS.
- [ ] **Step 6: Commit** — `feat(maintenance): add PHI retention purge job with table growth strategy`

---

### Task 10: Migration Strategy for Existing Data

Addresses the transition from old code paths to new outbox-based paths without data loss or broken in-flight jobs.

**Files:**
- Create: `src/lib/maintenance/migration-backfill.ts` (one-time script)
- Create: `docs/architecture/migration-playbook.md`

**Migration phases:**

**Phase A — Schema additions (non-breaking):**
All new tables (`portal_outbox_events`, `erpnext_webhook_dedup`) are additive. No existing table is altered. Deploy schema first.

**Phase B — Dual-write period:**
During the transition, both old (`queue.add()`) and new (outbox) paths can coexist:
1. The outbox poller only processes events written to `portal_outbox_events`. Old code that still calls `queue.add()` directly continues working.
2. New code writes to outbox instead of `queue.add()`. Both paths feed BullMQ, so workers don't change.
3. The `monotonic status guard` (Task 3) is safe to deploy immediately — it only prevents regressions, never blocks valid forward transitions.

**Phase C — Full cutover:**
Once all `queue.add()` call sites are replaced with outbox inserts (Task 4), remove old direct-enqueue paths. The outbox poller is the sole entry point to BullMQ.

**Existing data handling:**
- Existing `communication_messages` rows with no outbox trail: **no action needed**. They were already processed. The outbox only governs future events.
- Existing `workflow_instances` without outbox events: same — already executed. No backfill.
- In-flight BullMQ jobs during deployment: **BullMQ handles this**. Workers process jobs from the queue regardless of whether they were enqueued via outbox or direct `queue.add()`. No job loss during deploy.
- The retention job (Task 9) will clean up old outbox events and message bodies over time.

- [ ] **Step 1: Write migration playbook** — Document phases A/B/C, rollback procedures, and monitoring checklist.
- [ ] **Step 2: Create backfill script** — One-time script to verify all existing `communication_messages` have consistent status (identify any already-regressed rows from webhook races).
- [ ] **Step 3: Run backfill on staging** — Verify no data corruption.
- [ ] **Step 4: Commit** — `docs: add migration playbook for outbox transition`

---

### Task 11: inMemoryStore Dual-Driver Cleanup

The spec-052 research (Section 2) explicitly identifies this as a remediation target. 17 repository files contain `private inMemoryStore: Map<>` branches. The `assertMariaDbOrTest()` guard makes these branches dead code in production — but they add maintenance burden, confuse readers, and mask bugs.

**Files to modify (17 repos):**

**Communications module (7 repos):**
- `src/modules/communications/infrastructure/communication-message.repo.ts`
- `src/modules/communications/infrastructure/provider-account.repo.ts`
- `src/modules/communications/infrastructure/provider-metadata.repo.ts`
- `src/modules/communications/infrastructure/telegram-link.repo.ts`
- `src/modules/communications/infrastructure/usage-tracking.repo.ts`
- `src/modules/communications/infrastructure/user-access.repo.ts`
- `src/modules/communications/infrastructure/campaign.repo.ts`

**Notifications module (3 repos):**
- `src/modules/notifications/infrastructure/in-app-notification.repo.ts`
- `src/modules/notifications/infrastructure/notification-broadcast.repo.ts`
- `src/modules/notifications/infrastructure/user-preference.repo.ts`

**Workflows module (4 repos):**
- `src/modules/workflows/infrastructure/repos/workflow-definition.repo.ts`
- `src/modules/workflows/infrastructure/repos/workflow-instance.repo.ts`
- `src/modules/workflows/infrastructure/repos/workflow-step-log.repo.ts`
- `src/modules/workflows/infrastructure/repos/workflow-webhook.repo.ts`

**Other modules (3 repos):**
- `src/modules/tenants/infrastructure/tenant.repo.ts`
- `src/modules/service-reports/infrastructure/service-report.repo.ts`
- `src/modules/service-reports/infrastructure/inbody-assessment.repo.ts`

**Refactoring approach:**
1. Remove `private inMemoryStore: Map<>` field declarations.
2. Remove all `else` branches that write to `inMemoryStore`.
3. Change every method to call `assertMariaDbOrTest(pool, 'RepoName')` at the top and throw if pool is null — then use pool directly. The pattern becomes:
```typescript
async findById(id: string): Promise<Entity | null> {
  const pool = getMariaDbPool();
  assertMariaDbOrTest(pool, 'RepoName');
  if (!pool) throw new Error('Unreachable: pool required'); // type narrowing
  const [rows] = await pool.query<RowDataPacket[]>(sql, [id]);
  // ...
}
```
4. Test repos must provide a real pool (test MariaDB or mock pool) — no more in-memory bypass.

- [ ] **Step 1: Write verification test** — Grep all repo files for `inMemoryStore` — expect 0 matches after cleanup.
- [ ] **Step 2: Refactor communications repos** (7 files) — Remove inMemoryStore branches. Keep `assertMariaDbOrTest` guard.
- [ ] **Step 3: Refactor notifications repos** (3 files)
- [ ] **Step 4: Refactor workflows repos** (4 files)
- [ ] **Step 5: Refactor other repos** (3 files: tenants, service-reports, inbody)
- [ ] **Step 6: Update tests that relied on inMemoryStore** — Tests must mock the pool or use a test database. Verify `assertMariaDbOrTest` allows test environment through.
- [ ] **Step 7: Run full test suite** — `pnpm test` → PASS.
- [ ] **Step 8: Commit** — `refactor(repos): remove dead inMemoryStore branches, enforce MariaDB-only persistence`

---

### Task 12: Architectural Boundary Enforcement

**Files:**
- Create: `.dependency-cruiser.cjs`
- Modify: `package.json` (add `lint:boundaries` script)

**Rules (reflecting corrected three-layer model):**

1. `src/modules/workflows/` cannot import from any `src/modules/*/` — it is domain-agnostic infrastructure.
2. `src/modules/communications/` cannot import from `src/modules/notifications/`, `src/modules/workflows/`, or any other domain module.
3. `src/modules/notifications/` cannot import from `src/modules/workflows/` or any domain module except `communications` (via typed port `ICommunicationService`, not deep file import).
4. No module may deep-import another module's internal files — only the public `index.ts` facade.
5. `src/modules/*/application/workflow-actions.ts` may import from `src/modules/workflows/domain/contracts/` (port interface type) but NOT from `src/modules/workflows/application/` (singleton).
6. No module may import from `specs/` — all contracts must be in `src/modules/*/domain/contracts/`.

- [ ] **Step 1: Install `dependency-cruiser`** — `pnpm add -D dependency-cruiser`
- [ ] **Step 2: Write `.dependency-cruiser.cjs`** with rules above.
- [ ] **Step 3: Run and verify** — `npx depcruise --config .dependency-cruiser.cjs src/modules` → 0 violations.
- [ ] **Step 4: Add script** — `"lint:boundaries": "depcruise --config .dependency-cruiser.cjs src/modules"`
- [ ] **Step 5: Commit** — `chore(ci): enforce architectural boundaries with dependency-cruiser`

---

### Task 13: Multi-Tenancy Enforcement Audit

Ensure every MariaDB query in the communication/notification/workflow modules includes tenant scoping. This is not row-level security (RLS) at the database level — MariaDB doesn't support it natively — but application-level tenant isolation via mandatory `WHERE tenant_id = ?` guards.

**Files:**
- Create: `src/lib/db/tenant-scoped-query.ts` (helper that wraps pool.query with mandatory tenantId parameter)
- Modify: repos that perform queries without tenant scoping (audit needed)
- Test: `test/lib/db/tenant-scoped-query.test.ts`

- [ ] **Step 1: Audit all repo queries** — Grep for `SELECT`, `UPDATE`, `DELETE` in all 17 repo files. List every query that lacks `tenant_id` in `WHERE` clause.
- [ ] **Step 2: Create tenant-scoped query helper** — Utility that ensures tenantId is always bound.
- [ ] **Step 3: Retrofit missing tenant guards** — Add `AND tenant_id = ?` to queries that lack it.
- [ ] **Step 4: Run tests** → PASS.
- [ ] **Step 5: Commit** — `fix(security): enforce tenant-scoped queries across all repos`

---

### Task 14: Architecture Decision Record

Documents all decisions made in this plan for future reference.

**Files:**
- Create: `docs/architecture/adr-001-communications-automation-architecture.md`

**Contents:**
- Decision: Two-database topology (ERPNext SoR + Portal operational DB)
- Decision: Workflows is domain-agnostic infrastructure with action-registry plugin pattern
- Decision: Three-layer architecture (Infrastructure → Domain Modules → Composition Root)
- Decision: Transactional outbox bridges MariaDB transactions to BullMQ (does not replace BullMQ)
- Decision: sendMessage() dual dispatch: sync fast-path (priority 1) + outbox-deferred (priority 5/10)
- Decision: In-app notifications stay synchronous (SSE), external channels go through outbox
- Decision: Monotonic status state machine for delivery receipts
- Decision: Only directional domain dependency is `Notifications → Communications`
- Decision: PHI retention policy (30-day webhook, 90-day message body, 180-day step logs)
- Decision: Vault key rotation via multi-key fallback
- Decision: Table partitioning strategy (monthly range, deferred until 10M+ rows)
- Decision: inMemoryStore removal — MariaDB-only persistence in production

- [ ] **Step 1: Write ADR** — Standard format: Context → Decision → Status → Consequences.
- [ ] **Step 2: Commit** — `docs: add ADR-001 for communications and automation architecture`

---

## Task Dependency Graph

```
Task 1 (Composition Root) ─── no dependencies
Task 2 (Outbox Schema) ────── no dependencies
Task 3 (Monotonic Guard) ──── no dependencies

Task 4 (Wire Outbox) ─────── depends on: Task 2
Task 5 (sendMessage) ─────── depends on: Task 2, Task 3
Task 6 (ERPNext Webhook) ──── depends on: Task 2, Task 4
Task 7 (Webhook Reconciler) ─ depends on: Task 3

Task 8 (Vault Rotation) ──── no dependencies
Task 9 (PHI Retention) ────── depends on: Task 2 (outbox table exists), Task 6 (dedup table exists)
Task 10 (Migration) ─────── depends on: Task 2, Task 3, Task 4
Task 11 (inMemoryStore) ──── no dependencies (can parallelize with anything)
Task 12 (Boundaries) ────── depends on: Task 1, Task 5 (all imports fixed)
Task 13 (Multi-tenancy) ──── no dependencies
Task 14 (ADR) ─────────────── depends on: all other tasks (documents decisions)
```

**Parallelization opportunities:**
- **Wave 1 (independent):** Tasks 1, 2, 3, 8, 11, 13 can all run in parallel.
- **Wave 2 (first dependencies):** Tasks 4, 5, 7 (after wave 1).
- **Wave 3 (second dependencies):** Tasks 6, 9, 10, 12 (after wave 2).
- **Wave 4 (documentation):** Task 14 (after all).

---

## Final Verification Gate

```bash
pnpm lint && pnpm type-check && pnpm test && pnpm lint:boundaries && pnpm build
```
All must pass with 0 errors.
