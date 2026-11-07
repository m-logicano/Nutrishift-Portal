# Quickstart Validation Guide: 024-enterprise-provider-vault

**Prerequisites**: MariaDB running, Redis running, `COMMUNICATION_VAULT_KEY` configured (64 hex characters), `pnpm install` completed.

---

## Scenario 1: Tenant & Provider Platform Seeder

**Goal**: Verify that migrations run cleanly, the default tenant `'nutrishift'` is seeded, and platform communication defaults are created from `.env`.

**Setup**:
```bash
# Ensure .env.local contains:
COMMUNICATION_VAULT_KEY="0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef"
ERPNEXT_DEFAULT_COMPANY="Nutrishift LLC"
META_WHATSAPP_PHONE_NUMBER_ID="1006092xxxx"
META_WHATSAPP_WABA_ID="1054321xxxx"
META_WHATSAPP_ACCESS_TOKEN="EAAxxxx"
RESEND_API_KEY="re_xxxx"
RESEND_FROM_EMAIL="clinic@nutrishift.com"
```

**Run**:
```bash
pnpm seed:comms
```

**Expected output**:
```
[Seeder] Applied migration: 024-create-portal-tenants.sql
[Seeder] Applied migration: 024-add-message-body-and-index.sql
[Seeder] Seeded Tenant: "nutrishift" (Strategy: single_db_company, Company: "Nutrishift LLC")
[Seeder] Seeded Provider: meta_whatsapp (whatsapp)
[Seeder] Seeded Provider: resend (email)
[Seeder] Done. All migrations and platform defaults verified.
```

**Database Verification**:
```sql
SELECT id, name, backend_strategy, erpnext_company_name FROM portal_tenants;
-- Returns 1 row: nutrishift | Nutrishift Clinic Network | single_db_company | Nutrishift LLC

SELECT provider_type, channel, account_name, health_status FROM communication_provider_accounts WHERE tenant_id IS NULL;
-- Returns platform global accounts with encrypted credentials
```

---

## Scenario 2: Tenant Context Resolution

**Goal**: Verify that `TenantResolverService` returns clean context without `'clinic_main'` fallback.

**Run**:
```bash
pnpm vitest run test/modules/tenants/tenant-resolver.test.ts
```

**Expected**:
- Single-DB strategy resolves `companyName: "Nutrishift LLC"`.
- Dedicated-DB strategy resolves custom site URL and decrypted API keys.
- Unknown tenant ID throws loud `Security Exception`.

---

## Scenario 3: 80/20 Dynamic Form & `generic_http_sms` Custom Gateway

**Goal**: Verify that any custom HTTP/REST SMS gateway can be connected and dispatched entirely from the UI.

1. Navigate to: `http://localhost:3001/admin/communications/providers`
2. Click **"إضافة حساب مزود جديد"**.
3. Select **"بوابة رسائل نصية مخصصة (Custom HTTP / REST SMS Gateway)"**.
4. Verify dynamic inputs appear:
   - Endpoint URL: `https://api.smsmisr.com/v2/send/`
   - Method: `POST (JSON Payload)`
   - Headers JSON: `{"Authorization": "Bearer secret_token"}`
   - Body Template: `{"sender":"{{senderIdentity}}","mobile":"{{destination}}","text":"{{body}}"}`
5. Save account → Click **"فحص الاتصال"** (Test Connection).
6. Verify account card appears with status "سليم وجاهز".

---

## Scenario 4: Dispatcher Unification & BullMQ Worker

**Goal**: Verify that automated notifications route through `communicationService` and MariaDB vault, with zero reliance on legacy `dispatcher.ts`.

**Run worker**:
```bash
pnpm worker
```

**Trigger test notification**:
```typescript
import { getNotificationQueue } from '@/lib/queue/client';

await getNotificationQueue().add('appointment_reminder', {
  type: 'appointment_reminder',
  channel: 'whatsapp',
  to: '+201000000000',
  tenantId: 'nutrishift',
  templateData: { patientName: 'Ahmed Ali', appointmentTime: '10:00 AM' },
});
```

**Expected Log**:
```
[Nutrishift Worker] Processing appointment_reminder for +201000000000 via whatsapp...
[CommunicationService] Dispatching message via resolved account "Platform Default - Meta WhatsApp"
✓ [Worker] Job appointment_reminder completed successfully.
```

---

## Scenario 5: Database Index & Query Performance

**Goal**: Verify EXPLAIN query executes via index without filesort.

```sql
EXPLAIN SELECT * 
FROM communication_messages 
WHERE tenant_id = 'nutrishift' 
ORDER BY created_at DESC 
LIMIT 50;
```

**Expected Output**:
```
table: communication_messages
type: ref
key: idx_tenant_created
ref: const
Extra: Using index condition
```
*(Notice: No `Using filesort` or `Using temporary`)*.

---

## Scenario 6: Full Verification Gate

```bash
pnpm lint && pnpm type-check && pnpm test && pnpm build
```

**Expected**: Zero errors, zero warnings, 100% test pass.
