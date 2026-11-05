# Phase 1: Quickstart & End-to-End Validation Guide

**Feature**: `017-omnichannel-notifications`  
**Date**: 2026-11-04  
**Status**: Ready  

---

## 1. Prerequisites & Environment Setup

Verify the following environment variables are present in `.env` (validated by `src/config/env.ts`):

```bash
# Redis for BullMQ & SSE Pub/Sub
REDIS_URL="redis://localhost:6379"

# 256-bit Hex Key for BYOK AES-256-GCM Vault
COMMUNICATION_VAULT_KEY="0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef"

# Fallback Platform Credentials (Level 1 Global Defaults)
RESEND_API_KEY="re_test_dummy_key"
TWILIO_ACCOUNT_SID="AC_test_dummy_sid"
TWILIO_AUTH_TOKEN="test_auth_token"
TWILIO_PHONE_NUMBER="+15005550006"
```

---

## 2. Validation Scenarios

### Scenario 1: Real-Time In-App Notification Stream & Read State

**Objective**: Verify that publishing a domain event writes to MariaDB, publishes to Redis, and pushes instantly over SSE to the active client session.

**Step 1: Open SSE Stream in Terminal**:
```bash
curl -N -H "Accept: text/event-stream" http://localhost:3000/api/notifications/stream
```
*Expected Output*:
```text
event: connected
data: {"status":"ready","unreadCount":2}
```

**Step 2: Trigger Domain Event via Test Script**:
```bash
pnpm tsx test/manual/send-test-notification.ts --userId "usr_doctor_1" --type "appointment.delayed"
```

*Expected Stream Event*:
```text
event: NOTIFICATION_RECEIVED
data: {"id":"notif_123","category":"appointment","priority":"high","title":"Doctor Delayed","message":"Dr. Ahmed is running 20 minutes behind schedule.","actionUrl":"/admin/queue"}
```

**Step 3: Mark as Read via Server Action**:
```bash
pnpm tsx test/manual/mark-notification-read.ts --id "notif_123"
```
*Expected Stream Event*:
```text
event: UNREAD_COUNT_CHANGED
data: {"count":2}
```

---

### Scenario 2: Hierarchical BYOK Account Resolution & Fallback

**Objective**: Prove that the provider vault correctly selects the Doctor's BYOK credentials when present, falls back to the Clinic account when absent, and falls back to Platform Default when neither exists.

**Test Matrix**:

| Test Case | Doctor BYOK Configured? | Clinic Shared Configured? | Resolved Tier | Expected Provider Account ID |
|---|---|---|---|---|
| TC-2.1 | Yes (Dr. Sara WhatsApp) | Yes (Clinic WhatsApp) | `user_byok` | `acc_byok_dr_sara` |
| TC-2.2 | No | Yes (Clinic WhatsApp) | `tenant_shared` | `acc_clinic_cairo` |
| TC-2.3 | No | No | `system_default`| `acc_platform_global` |

**Execution Command**:
```bash
pnpm test test/modules/communications/account-resolver.test.ts
```
*Expected Outcome*: All 3 hierarchical precedence assertions pass with 100% coverage.

---

### Scenario 3: Omnichannel Fan-Out (In-App + WhatsApp)

**Objective**: Verify that high-priority clinical events (`priority: high`) create an In-App notification AND dispatch to the external WhatsApp adapter simultaneously.

**Execution Command**:
```bash
pnpm test test/modules/notifications/omnichannel-orchestrator.test.ts
```

*Verification Points*:
1. `in_app_notifications` table contains 1 new record.
2. `communication_messages` table contains 1 record with `channel: 'whatsapp'`, `status: 'dispatched'`, and valid `provider_message_id`.
3. Sentry receives zero unhandled exceptions.

---

### Scenario 4: Zero Silent Fallbacks & Dead Letter Queue (DLQ)

**Objective**: Verify Principle I (Fail Loud): If an external provider returns a fatal 401 Unauthorized or 500 error, the system records the exact error in `communication_messages`, bubbles the failure to BullMQ for retry, and exhausts to the Dead Letter Queue without silent suppression.

**Execution Command**:
```bash
pnpm test test/modules/communications/fail-loud-dlq.test.ts
```
*Expected Outcome*: Job fails with full contextual log; DLQ receives message payload; error toast emitted to admin.
