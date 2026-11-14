# Production Migration Playbook: Transactional Outbox & Monotonic Webhooks

This runbook outlines the zero-downtime deployment, coexistence, and cutover strategy for Feature 062: Automation, Notification & Communication Engine Hardening.

---

## 1. Migration Overview

The migration replaces brittle direct BullMQ enqueue calls with an atomic MariaDB Transactional Outbox (`portal_outbox_events`) and enforces monotonic state updates on delivery audits (`communication_messages`).

```
┌─────────────────┐       ┌────────────────────────┐       ┌─────────────────┐
│ MariaDB Txn     │  ──>  │ Outbox Poller Service  │  ──>  │ BullMQ Queues   │
│ (Instance+Event)│       │ (500ms Interval Poller)│       │ (Worker Engine) │
└─────────────────┘       └────────────────────────┘       └─────────────────┘
```

---

## 2. Migration Phases

### Phase A: Additive DDL (Non-Breaking)
Deploy database schema changes. All changes are strictly additive; zero existing tables or columns are modified.

1. **Deploy DDL Migrations**:
   - `portal_outbox_events`: Stores queued async events with `(status, created_at)` index.
   - `erpnext_webhook_dedup`: Stores `(doctype, docname, modified)` unique keys for idempotent ERPNext webhooks.
2. **Verification**:
   ```sql
   SHOW TABLES LIKE 'portal_outbox_events';
   SHOW TABLES LIKE 'erpnext_webhook_dedup';
   ```

### Phase B: Dual-Write Coexistence & Worker Rollout
1. **Deploy Application Binaries**:
   - Composition root inverts workflow action registrations (`src/lib/bootstrap/register-workflow-actions.ts`).
   - `OutboxPollerService` starts inside worker process (`src/lib/queue/workers.ts`).
   - Monotonic status guards active on `communication_messages.updateStatus()`.
2. **Coexistence Guarantees**:
   - The outbox poller only polls events written to `portal_outbox_events`.
   - In-flight BullMQ jobs in Redis continue processing seamlessly.
   - Forward status transitions succeed; backwards status regressions from out-of-order webhooks are safely suppressed.
3. **Data Audit Check**:
   Run the migration audit backfill script in dry-run mode:
   ```bash
   npx tsx src/lib/maintenance/migration-backfill.ts
   ```

### Phase C: Full Cutover & Decommissioning
1. Verify `portal_outbox_events` is actively dispatching pending events to BullMQ:
   ```sql
   SELECT status, COUNT(*) FROM portal_outbox_events GROUP BY status;
   ```
2. Verify retention job is active and scheduled for `03:00` daily (`Africa/Cairo`).
3. Reconcile any pre-existing historical anomalies:
   ```bash
   npx tsx src/lib/maintenance/migration-backfill.ts --fix
   ```

---

## 3. Rollback Procedures

If issues arise during Phase B:
1. **Disable Outbox Poller**: Stop worker or set `OUTBOX_POLLER_ENABLED=false`.
2. **Direct BullMQ Fallback**: Revert worker and route files to previous release tag.
3. **Schema Safety**: The additive tables `portal_outbox_events` and `erpnext_webhook_dedup` can safely remain in the database without affecting previous code.

---

## 4. Monitoring & Telemetry Checklist

| Metric | Target | Alert Threshold | Action |
|---|---|---|---|
| Outbox Pending Lag | < 5 seconds | > 60 seconds | Check outbox poller logs & MariaDB lock contention |
| Outbox Dead Letters | 0 | > 0 | Inspect `status = 'dead_letter'` payload and reason |
| Webhook Rejection (422) | 0 unexpected | > 10 / min | Review ERPNext payload headers for missing tenant ID |
| Daily Retention Purge | Runs at 03:00 | No run in 24h | Verify BullMQ repeatable maintenance worker |
