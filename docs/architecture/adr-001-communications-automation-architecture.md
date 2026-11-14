# ADR-001: Communications, Automation, and Notification Engine Architecture

- **Status**: Accepted
- **Date**: 2026-11-13
- **Deciders**: NutriShift Architecture & Engineering Team
- **Context**: Enterprise Clinic Management Portal (MariaDB operational store + ERPNext System of Record)

---

## 1. Context & Problem Statement

NutriShift Portal requires an enterprise-grade communications, notifications, and workflow automation engine capable of handling high-volume appointment reminders, emergency alerts, clinic workflows, and multi-channel messaging (WhatsApp, SMS, Email, Telegram, and In-App SSE).

Previous architectural reviews identified critical operational risks:
1. **Dual-write vulnerabilities**: Direct BullMQ `queue.add()` calls inside database operations risked silent message loss if Redis crashed or partitioned after a MariaDB commit.
2. **Out-of-order webhook delivery race conditions**: WhatsApp/Twilio delivery receipts arriving out-of-order could downgrade message statuses (e.g. `delivered` overwritten back to `dispatched`).
3. **Circular or deep module coupling**: Workflows engine tightly coupled to domain entities, and domain modules importing each other's internals rather than using domain contracts.
4. **Tenant ambiguity & security risks**: Webhook endpoints silently defaulting or accepting payloads lacking tenant context; credentials stored without key rotation capabilities.
5. **Regulatory PHI risks**: Indefinite storage of sensitive patient message text in operational databases without automated retention and redaction policies.

---

## 2. Architectural Decisions

### Decision 1: Two-Database Topology (ERPNext SoR + Portal Operational DB)
- **Decision**: ERPNext remains the authoritative System of Record (SoR) for core enterprise master data (accounts, items, clinical billing, payroll). NutriShift Portal maintains a separate MariaDB operational database for low-latency web interactions, fast appointment slots, queue calculations, and message logs.
- **Consequences**: Avoids tight RPC runtime coupling; communication between systems is asynchronous via transactional outbox events and hardened webhooks.

### Decision 2: Workflows as Domain-Agnostic Infrastructure
- **Decision**: The Workflows Engine (`src/modules/workflows`) is pure, domain-agnostic infrastructure. It has zero dependencies on domain modules (no imports of patients, billing, appointments, communications, or notifications).
- **Mechanism**: Modules register executable actions into an `IWorkflowRegistry` via an inverted plugin pattern.

### Decision 3: Three-Layer Architectural Hierarchy
- **Decision**: System architecture strictly follows a 3-layer decoupled topology:
  1. **Platform Infrastructure Layer**: Workflows AST Engine, Queue (BullMQ), Transactional Outbox (`portal_outbox_events`), Event Bus, Vault, and Rate Limiter.
  2. **Domain Modules Layer**: Autonomous peer modules (`patients`, `appointments`, `roster`, `billing`, `assessments`, `clinical`, `notifications`, `communications`).
  3. **Composition Root**: `src/lib/bootstrap/register-workflow-actions.ts` and `src/lib/queue/workers.ts` orchestrate dependencies and register capabilities during worker and application startup. No domain module imports another domain module's application services.

### Decision 4: Transactional Outbox Pattern for Asynchronous Resiliency
- **Decision**: Implement a Transactional Outbox pattern (`portal_outbox_events`) to bridge MariaDB ACID transactions to BullMQ without dual-write hazards.
- **Mechanism**: Business state changes and outbox events are committed in the same database transaction. An outbox poller runs periodic batches (`FOR UPDATE SKIP LOCKED`) and routes events into BullMQ with backoff retries and dead-letter queue escalation.

### Decision 5: Dual-Mode Message Dispatch (`SendMessage`)
- **Decision**: `CommunicationService.sendMessage()` supports dual dispatch modes:
  - **Synchronous Fast-Path (Priority 1)**: For critical, zero-latency messages (OTP codes, emergency security alerts). Executes carrier API call immediately within the request cycle.
  - **Outbox-Deferred Path (Priority 5 & 10)**: For non-urgent messages (appointment reminders, marketing campaigns). Persists message in `queued` state and enqueues to outbox, returning immediately with `dispatchedAt: null`.

### Decision 6: In-App Real-Time Notifications via SSE
- **Decision**: In-App notifications are delivered in real time via Server-Sent Events (SSE) backed by a distributed multi-instance Redis Pub/Sub broker (`notificationSseBroker`).
- **Consequences**: Low-latency browser UI updates without polling overhead, decoupled from external telecommunication carrier latency.

### Decision 7: Monotonic Status State Machine for Delivery Receipts
- **Decision**: Delivery statuses follow a strictly monotonic ordinal state machine:
  $$\text{queued (1)} \rightarrow \text{dispatched (2)} \rightarrow \text{delivered (3)} \rightarrow \text{read (4)}$$
  $$\text{Terminal Failure / Bounced: 99}$$
- **Mechanism**: Repository enforces updates with an atomic SQL guard:
  `UPDATE communication_messages SET status = ? WHERE id = ? AND tenant_id = ? AND status IN (?)`
  Transitions backward (e.g., `dispatched` arriving after `delivered`) are safely rejected without throwing errors or regressing state.

### Decision 8: Unidirectional Domain Relationship (`Notifications -> Communications`)
- **Decision**: Between `notifications` and `communications`, the dependency is strictly unidirectional:
  - `notifications` models user intent, notification preferences, quiet hours, and channel resolution.
  - `communications` provides dumb transport pipes (WhatsApp, SMS, Email, Telegram).
  - `notifications` interacts with `communications` solely through the public typed port `ICommunicationService`. Communications has zero imports of notifications.

### Decision 9: Hardened ERPNext Inbound Webhooks
- **Decision**:
  - Webhooks require explicit, verifiable `tenantId` (returns HTTP 422 Fail-Closed on missing or invalid tenant).
  - Payload deduplication table `erpnext_webhook_dedup` with unique key `(tenant_id, event_id)` prevents re-processing duplicate delivery attempts.
  - Handlers support `after_rename` lifecycle events, atomically rewriting appointment parent references and emitting outbox events to recalculate affected queue slots.

### Decision 10: Zero-Downtime Vault Key Rotation
- **Decision**: Sensitive third-party credentials (API keys, SMTP passwords, tokens) are encrypted at rest with AES-256-GCM.
- **Rotation Support**: Vault accepts `COMMUNICATION_VAULT_KEY` (primary) and `COMMUNICATION_VAULT_KEY_PREVIOUS` (fallback decryption). A maintenance utility `rotateCredentials()` decrypts with either key and re-encrypts with the primary key without system downtime.

### Decision 11: Automated PHI Retention & Log Purge Daemon
- **Decision**: A daily automated maintenance cron job (running at 03:00 Cairo time) executes chunked batch purges (500 rows per transaction):
  - **90 Days**: Redacts sensitive patient message bodies (`body = NULL`) in `communication_messages` while preserving delivery audit metadata.
  - **30 Days**: Deletes dispatched outbox events (`portal_outbox_events`).
  - **7 Days**: Cleans processed ERPNext webhook deduplication records (`erpnext_webhook_dedup`).
  - **180 Days**: Purges workflow step execution logs (`workflow_step_logs`).

### Decision 12: Production Persistence Hardening & Fail-Loud Invariant
- **Decision**: Production environments strictly require MariaDB. In-memory dummy stores (`inMemoryStore`) are removed from production runtime code.
- **Guards**:
  - `assertMariaDbOrTest()` fails fast at startup if MariaDB connection is unconfigured.
  - `requireTenantId()` fails loud on any unattributable repository queries, preventing cross-tenant data leakage.
  - Architectural boundaries are enforced continuously in CI via `dependency-cruiser` (`pnpm lint:boundaries`).

---

## 3. Architecture Boundary Verification Rules

Continuous verification is enforced via `.dependency-cruiser.cjs`:

| Rule Name | Source Path | Forbidden Target Path | Severity |
|---|---|---|---|
| `workflows-domain-isolation` | `^src/modules/workflows` | `^src/modules/(?!workflows)` | `error` |
| `communications-domain-isolation` | `^src/modules/communications` | `^src/modules/(?!communications\|workflows/domain/contracts)` | `error` |
| `notifications-workflows-isolation` | `^src/modules/notifications` | `^src/modules/workflows/(?!domain/contracts)` | `error` |
| `notifications-communications-contract-isolation` | `^src/modules/notifications` | `^src/modules/communications/(application\|infrastructure)` | `error` |
| `workflow-actions-singleton-isolation` | `^src/modules/[^/]+/application/.*workflow-actions` | `^src/modules/workflows/(application\|infrastructure)` | `error` |
| `no-spec-imports` | `^src/modules` | `^specs/` | `error` |

---

## 4. Operational & Rollout Playbook

Refer to [migration-playbook.md](file:///c:/wamp64/www/Nutrishift-Portal/docs/architecture/migration-playbook.md) for the 3-phase production deployment plan (Schema Migration, Shadow Running & Coexistence, Final Cutover).
