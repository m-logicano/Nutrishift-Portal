# Feature Specification: Automation, Notification & Communication Engine

**Feature**: `062-automation-notification-communication-engine`  
**Created**: 2026-11-13  
**Status**: Ready for Planning  
**Scope**: Platform-wide architecture hardening for Workflows, Notifications, Communications, and ERPNext integration.

---

## 1. Overview & Problem Statement

Nutrishift Portal operates an autonomous multi-tenant healthcare SaaS platform alongside ERPNext (System of Record). The system previously experienced subtle architectural risks:
1. **Unprotected Asynchronous Queuing**: Direct calls to `queue.add()` outside database transactions risked silent job loss when Redis was temporarily unreachable.
2. **Webhook State Regression**: Unordered webhook callbacks (Meta WhatsApp, Twilio, Telegram) could regress message statuses from `delivered` back to `dispatched`.
3. **Circular Domain Dependencies**: Workflow action registration reached bidirectionally across `workflows`, `communications`, `notifications`, and `roster`.
4. **Synchronous Bottlenecks vs SSE Latency**: All communications used inline dispatch regardless of priority, while in-app notifications relied on contracts imported from stale spec paths.
5. **Dual-Driver Technical Debt**: 17 repositories maintained dead `inMemoryStore: Map<>` fallback code in production.
6. **Compliance Risks**: Lack of automated retention policies for PHI in message bodies and webhook logs.

---

## 2. User Stories & Priority Breakdown

### User Story 1 — Guaranteed Async Event Delivery via Transactional Outbox (Priority: P1) 🎯 MVP
*As a platform engineer, I need business state mutations and async queue jobs committed atomically in MariaDB so that Redis outages never cause silently dropped workflow executions or appointment queue recomputes.*

**Independent Test**: Simulate Redis down, trigger domain event (appointment update or workflow event). Verify MariaDB transaction commits entity and pending outbox event. Restore Redis, run outbox poller, and verify job is enqueued to BullMQ and marked `dispatched_to_queue`.

---

### User Story 2 — Monotonic Delivery Receipts & Inbound Webhook Reconciliation (Priority: P1)
*As a clinic operator, I need webhook delivery receipts (delivered, read, failed) from external messaging providers to advance message statuses monotonically so out-of-order network callbacks cannot regress message state.*

**Independent Test**: Create a message in `delivered` state. Dispatch a delayed webhook with status `dispatched`. Verify the database update is safely rejected with `monotonic_guard`, preserving `delivered` status.

---

### User Story 3 — Dual-Mode Communication Dispatch & Clean Notification Contracts (Priority: P1)
*As a developer, I need priority-1 OTP/receipt messages to dispatch synchronously while priority-5/10 messages defer via outbox, and in-app notifications to push immediately via SSE without spec dependency drift.*

**Independent Test**: Send priority-1 message; verify instant adapter execution and `status: 'dispatched'`. Send priority-10 message; verify outbox write and immediate `status: 'queued'` response. Send in-app notification; verify SSE event received in <50ms.

---

### User Story 4 — Hardened ERPNext Clinical Webhook Ingestion (Priority: P2)
*As an integration engineer, I need incoming ERPNext doc events to be deduplicated, reject missing tenant IDs fail-loud, and handle document rename events dynamically so clinical records remain synchronized without duplicate processing.*

**Independent Test**: Send identical ERPNext webhook twice. Verify the second call returns `{ duplicate: true }` without enqueuing recompute jobs. Send webhook with missing tenant ID; verify HTTP 422 rejection.

---

### User Story 5 — Zero-Downtime Vault Master Key Rotation (Priority: P2)
*As a security administrator, I need to rotate provider credential encryption master keys without downtime using a previous-key decryption fallback and re-encryption helper.*

**Independent Test**: Encrypt payload with Key A. Set Key B as master key and Key A as previous key. Verify decryption succeeds. Run `rotateCredentials()`; verify payload re-encrypts under Key B.

---

### User Story 6 — PHI Data Retention, Redaction & Log Lifecycle Management (Priority: P3)
*As a compliance officer, I need message bodies containing patient PHI to be redacted after 90 days, outbox logs purged after 30 days, and workflow step logs purged after 180 days automatically.*

**Independent Test**: Seed expired messages and logs. Run `runRetentionPurge()`. Verify `body` is set to `NULL` on messages older than 90 days while preserving status/audit metadata, and older outbox/dedup records are deleted.

---

### User Story 7 — Zero-Downtime Outbox Migration & Dual-Write Verification (Priority: P3)
*As a DevOps engineer, I need a phased migration playbook and verification backfill script to safely transition from direct queue enqueueing to outbox-mediated processing.*

**Independent Test**: Run migration backfill verification script on staging; verify all existing `communication_messages` rows have valid status transitions and identify any historical inconsistencies.
