# Quickstart: Automated WhatsApp Outbox Dispatch Verification

**Feature**: `065-automated-whatsapp-fix`  
**Date**: 2026-11-14  

---

## 1. Prerequisites
- MariaDB running on `127.0.0.1:3307` (`nutrishift-portal`)
- Redis running on `127.0.0.1:6379`
- `.env.local` configured with valid `COMMUNICATION_VAULT_KEY`

---

## 2. Automated Test Verification
Run targeted tests for the queue client, outbox payload validation, worker execution, and assessment status mapping:

```bash
# 1. Queue names verification (no colon errors)
pnpm exec vitest run test/lib/queue/queue-client-names.test.ts

# 2. Outbox schema validation
pnpm exec vitest run test/modules/communications/outbox-payload-schema.test.ts

# 3. Outbox message dispatch
pnpm exec vitest run test/modules/communications/outbox-dispatch.test.ts

# 4. Assessment dispatch status accuracy
pnpm exec vitest run test/modules/assessments/assessment-dispatch-status.test.ts

# 5. Full background worker bootstrap
pnpm exec vitest run test/lib/queue/workers-bootstrap.test.ts
```

---

## 3. Flush Stalled Pending Outbox Backlog
Drain and dispatch the pending messages in MariaDB (such as the stalled WhatsApp message for Mahmoud Orange):

```bash
pnpm exec tsx --env-file=.env.local scripts/maintenance/flush-pending-outbox.ts
```

Expected output:
```
[OutboxFlush] Found 2 pending outbox events.
[OutboxFlush] Dispatched 2 events to BullMQ queues.
[OutboxFlush] Flushing complete.
```

---

## 4. End-to-End Live Verification
1. Run background workers:
   ```bash
   pnpm worker
   ```
2. In another terminal or browser, book a test appointment with a WhatsApp-enabled phone number.
3. Check `communication_messages` in MariaDB:
   ```sql
   SELECT id, destination, channel, provider_type, status, error_message FROM communication_messages ORDER BY created_at DESC LIMIT 1;
   ```
   Status must be `'dispatched'`.
4. Verify WhatsApp message arrives on the destination phone.
