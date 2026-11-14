# Data Model & State Transitions: Automated WhatsApp Outbox Fix

**Feature**: `065-automated-whatsapp-fix`  
**Date**: 2026-11-14  

---

## 1. Entities & Schemas

### `CommunicationOutboxPayload` (TypeScript / Zod)
Payload stored in `portal_outbox_events.payload_json` and transferred via BullMQ job data:

```typescript
export const CommunicationOutboxPayloadSchema = z.object({
  messageId: z.string().uuid(),
  tenantId: z.string().min(1),
  channel: z.enum(['email', 'sms', 'whatsapp', 'push', 'telegram']),
  providerAccountId: z.string().min(1),
  providerType: z.string().min(1),
  destination: z.string().min(1),
  priority: z.number().int().optional(),
  dispatchPayload: z.object({
    messageId: z.string().uuid(),
    tenantId: z.string().min(1),
    recipientId: z.string().min(1),
    destination: z.string().min(1),
    subject: z.string().optional(),
    body: z.string().min(1),
    templateKey: z.string().optional(),
    templateVariables: z.record(z.string()).optional(),
    mediaUrls: z.array(z.string()).optional(),
    idempotencyKey: z.string().optional(),
  }),
});

export type CommunicationOutboxPayload = z.infer<typeof CommunicationOutboxPayloadSchema>;
```

---

## 2. State Machines & Monotonic Guards

### `portal_outbox_events.status`
```
   [Insert] ──► pending
                  │
                  ▼ (outboxPollerService)
           dispatched_to_queue
                  │
                  ▼ (retry > 5 failures)
             dead_letter
```

### `communication_messages.status`
Enforced via SQL monotonic guard `WHERE id = ? AND status IN (...)`:
```
   queued (1) ──► dispatched (2) ──► delivered (3) ──► read (4)
      │                │
      ▼                ▼
   failed (99)      failed (99)
```

### `appointment_assessment_dispatches.dispatch_status`
```
   [Booking Event]
         │
         ├── (dispatchMode: 'sync' / Priority 1) ──► sent
         │
         └── (dispatchMode: 'outbox' / Priority 5) ──► queued
                                                         │
                                                         ▼ (Worker executes dispatch)
                                                       sent
```

---

## 3. Database Invariants
- **No DDL Migration Required**: The MariaDB tables `portal_outbox_events`, `communication_messages`, and `appointment_assessment_dispatches` already possess the necessary columns from migrations 017 and 036.
- **Idempotency**: All `idempotencyKey` strings adhere to format `assess:{appointmentId}:{formId}:{channel}:{attemptKey}`.
