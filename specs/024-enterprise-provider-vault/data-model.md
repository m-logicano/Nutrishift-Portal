# Data Model: 024-enterprise-provider-vault

## Entity Relationship Overview

```
┌─────────────────────────────────────────────────────────────┐
│                     portal_tenants                          │
│ • id: VARCHAR(64) PK ('nutrishift')                         │
│ • backend_strategy: 'single_db_company' | 'database_per_...'│
│ • erpnext_company_name: VARCHAR(140) ('Nutrishift LLC')     │
│ • erpnext_site_url: VARCHAR(255) NULL                       │
└──────────────────────────────┬──────────────────────────────┘
                               │ 1-to-Many
         ┌─────────────────────┴─────────────────────┐
         ▼                                           ▼
┌─────────────────────────────────┐   ┌─────────────────────────────────┐
│ communication_provider_accounts │   │    communication_messages       │
│ • id: UUID PK                   │   │ • id: UUID PK                   │
│ • tenant_id: FK ──> portal_...  │   │ • tenant_id: FK ──> portal_...  │
│ • branch_id: VARCHAR(64) NULL   │   │ • branch_id: VARCHAR(64) NULL   │
│ • user_id: VARCHAR(64) NULL     │   │ • body: TEXT NULL (NEW)         │
│ • credentials_encrypted: TEXT   │   │ • error_message: TEXT NULL      │
│ • provider_type: VARCHAR(32)    │   │ • INDEX (tenant_id, created_at) │
└─────────────────────────────────┘   └─────────────────────────────────┘
```

---

## Entity 1: `portal_tenants` (NEW TABLE)

Represents the root B2B Customer / SaaS Tenant boundary.

```sql
CREATE TABLE IF NOT EXISTS portal_tenants (
  id VARCHAR(64) PRIMARY KEY,
  name VARCHAR(128) NOT NULL,
  slug VARCHAR(64) UNIQUE NOT NULL,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  backend_strategy ENUM('single_db_company', 'database_per_tenant') NOT NULL DEFAULT 'single_db_company',
  erpnext_company_name VARCHAR(140) NULL,
  erpnext_site_url VARCHAR(255) NULL,
  erpnext_api_key_encrypted TEXT NULL,
  erpnext_api_secret_encrypted TEXT NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  INDEX idx_tenant_lookup (slug, is_active)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
```

### Zod Schema (`src/server/db/schema.ts`):
```typescript
export const PortalTenantEntitySchema = z.object({
  id: z.string().min(1).max(64),
  name: z.string().min(1).max(128),
  slug: z.string().min(1).max(64),
  is_active: z.boolean().default(true),
  backend_strategy: z.enum(['single_db_company', 'database_per_tenant']),
  erpnext_company_name: z.string().max(140).nullable().optional(),
  erpnext_site_url: z.string().url().max(255).nullable().optional(),
  erpnext_api_key_encrypted: z.string().nullable().optional(),
  erpnext_api_secret_encrypted: z.string().nullable().optional(),
  created_at: z.string(),
  updated_at: z.string(),
});
export type PortalTenantEntity = z.infer<typeof PortalTenantEntitySchema>;
```

---

## Entity 2: `communication_provider_accounts` (EXTENDED)

Stores encrypted gateway credentials for the 4-tier precedence resolver:
1. **Tier 1 (Doctor BYOK)**: `tenant_id` + `user_id`
2. **Tier 2 (Branch Override)**: `tenant_id` + `branch_id`
3. **Tier 3 (Tenant Default)**: `tenant_id` (null user & branch)
4. **Tier 4 (Platform Global)**: all nulls

```sql
ALTER TABLE communication_provider_accounts
  ADD COLUMN branch_id VARCHAR(64) NULL AFTER tenant_id,
  ADD INDEX idx_provider_branch (tenant_id, branch_id, channel, is_enabled);
```

| Column | Type | Description |
|---|---|---|
| `id` | VARCHAR(36) PK | UUID |
| `tenant_id` | VARCHAR(64) NULL | NULL = Platform Global Fallback |
| `branch_id` | VARCHAR(64) NULL | NULL = Tenant-wide Default; Non-null = Branch Override |
| `user_id` | VARCHAR(64) NULL | NULL = Shared Account; Non-null = Doctor Private BYOK |
| `channel` | ENUM('email','sms','whatsapp','push') | Delivery channel |
| `provider_type` | VARCHAR(32) | Provider identifier |
| `account_name` | VARCHAR(128) | Human-readable label |
| `sender_identity` | VARCHAR(128) | Phone number / sender email |
| `credentials_encrypted` | TEXT | AES-256-GCM envelope (`v1:<iv>:<tag>:<ciphertext>`) |
| `is_default` | BOOLEAN | Default flag within its scope |
| `is_enabled` | BOOLEAN | Operational active flag |
| `priority` | INT | Integer priority ranking |
| `rate_limit_per_minute` | INT NULL | Throttle limit override |
| `health_status` | ENUM('healthy','degraded','failing','unconfigured') | Live status |
| `last_health_check_at` | DATETIME NULL | Last probe timestamp |
| `created_at` | DATETIME | Audit creation timestamp |
| `updated_at` | DATETIME | Automatic update timestamp |

---

## Entity 3: `communication_messages` (NORMALIZED)

Stores the delivery audit trail with a normalized body column and compound index.

```sql
-- Migration 024-add-message-body-and-index.sql
ALTER TABLE communication_messages
  ADD COLUMN body TEXT NULL AFTER destination,
  ADD COLUMN branch_id VARCHAR(64) NULL AFTER tenant_id,
  ADD INDEX idx_tenant_created (tenant_id, created_at);

-- One-time backfill
UPDATE communication_messages
SET
  body = error_message,
  error_message = NULL
WHERE
  source_module = 'chat'
  AND error_code IS NULL
  AND error_message IS NOT NULL;
```

---

## TypeScript Domain Models

### 1. `TenantContext` (`src/modules/tenants/domain/tenant-context.ts`)
```typescript
export interface TenantContext {
  tenantId: string;
  name: string;
  slug: string;
  companyName: string;
  strategy: 'single_db_company' | 'database_per_tenant';
  erpnextBaseUrl: string;
  erpnextApiKey?: string;
  erpnextApiSecret?: string;
}
```

### 2. Provider Field Schemas Map (`src/modules/communications/domain/provider-field-schemas.ts`)

| `providerType` | `channel` | Strategy Tier | Fields Collected |
|---|---|---|---|
| `meta_whatsapp` | `whatsapp` | Tier 1 (Native) | `phoneNumberId`, `wabaId`, `accessToken` |
| `twilio_whatsapp` | `whatsapp` | Tier 1 (Native) | `accountSid`, `authToken`, `fromNumber` |
| `twilio_sms` | `sms` | Tier 1 (Native) | `accountSid`, `authToken`, `fromNumber` |
| `generic_http_sms` | `sms` | Tier 2 (Universal) | `endpointUrl`, `httpMethod`, `headersJson`, `bodyTemplate`, `successPattern`, `messageIdPath` |
| `resend` | `email` | Tier 1 (Native) | `apiKey`, `fromEmail`, `fromName` |
| `smtp` | `email` | Tier 1 (Native) | `host`, `port`, `user`, `pass`, `fromEmail`, `fromName` |
| `unifonic` | `sms` | Tier 1 (Native) | `appSid`, `senderId` |
| `infobip` | `sms` | Tier 1 (Native) | `baseUrl`, `apiKey`, `senderId` |
