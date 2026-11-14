# Data Model: Multi-Tenant Communications Platform

**Feature Branch**: `main` | **Feature Directory**: `specs/052-communications-architecture-roadmap`
**Source of Truth**: `src/server/db/schema.ts`, `src/server/db/migrations/024..032`, `src/modules/communications/domain/provider-account.types.ts`

> All persisted entities use snake_case column names matching MariaDB schemas in `src/server/db/schema.ts`.
> All `DATETIME` strings are formatted strictly as `YYYY-MM-DD HH:mm:ss` anchored to `Africa/Cairo` via `formatMariaDbDateTime()` / `src/lib/timezone.ts`.

---

## 1. MariaDB Entities

### 1.1 `portal_tenants`
Multi-tenant registry & ERPNext isolation boundary (`src/server/db/schema.ts`).
- `id`: `VARCHAR(64) PRIMARY KEY`
- `name`: `VARCHAR(128) NOT NULL`
- `slug`: `VARCHAR(64) UNIQUE NOT NULL`
- `is_active`: `BOOLEAN NOT NULL DEFAULT TRUE`
- `backend_strategy`: `ENUM('single_db_company', 'database_per_tenant')`
- `erpnext_company_name`: `VARCHAR(140) NULL`
- `erpnext_site_url`: `VARCHAR(255) NULL`
- `erpnext_api_key_encrypted`: `TEXT NULL` (AES-256-GCM bound to `tenantId` AAD)
- `erpnext_api_secret_encrypted`: `TEXT NULL`

### 1.2 `communication_provider_accounts` (AES-256-GCM Encrypted Vault)
Stores provider configurations hierarchically across 4 tiers (`user_byok` -> `branch_override` -> `tenant_shared` -> `system_default`).
- `id`: `VARCHAR(36) PRIMARY KEY`
- `tenant_id`: `VARCHAR(64) NULL` (`NULL` = Tier-4 system default)
- `branch_id`: `VARCHAR(64) NULL` (Tier-2 branch override when `user_id IS NULL`)
- `user_id`: `VARCHAR(64) NULL` (Tier-1 doctor/staff BYOK)
- `channel`: `ENUM('email', 'sms', 'whatsapp', 'push', 'telegram')` *(expanded by migration `025`)*
- `provider_type`: `VARCHAR(32)`
- `account_name`: `VARCHAR(128)`
- `sender_identity`: `VARCHAR(128)`
- `credentials_encrypted`: `TEXT` (`"v1:<iv_hex>:<tag_hex>:<ciphertext_hex>"` with AAD = `tenantId ?? 'system_global'`)
- `is_default`: `BOOLEAN DEFAULT FALSE`
- `is_enabled`: `BOOLEAN DEFAULT TRUE`
- `priority`: `INT DEFAULT 10`
- `rate_limit_per_minute`: `INT NULL`
- `health_status`: `ENUM('healthy', 'degraded', 'failing', 'unconfigured')`
- `last_health_check_at`: `DATETIME NULL`
- `created_at` / `updated_at`: `DATETIME` (`YYYY-MM-DD HH:mm:ss` in `Africa/Cairo`)

#### Decrypted Credential Payload Schemas (`src/modules/communications/domain/provider-account.types.ts`)
- **`smtp`** (`SmtpConfigSchema`):
  `{ host: string, port: number, secure: boolean, auth: { user: string, pass: string }, fromEmail: string, fromName: string }`
  - UI form (`PROVIDER_FIELD_SCHEMAS.smtp`) binds directly to `host`, `port`, `secure`, `auth.user`, `auth.pass`, `fromEmail`, `fromName`.
- **`resend`**: `{ apiKey, fromEmail, fromName }`
- **`meta_whatsapp`**: `{ accessToken, phoneNumberId, wabaId, apiVersion, appSecret?, verifyToken? }`
- **`evolution_api`**: `{ baseUrl, apiKey, instanceName, webhookUrl?, webhookSecret? }`
- **`telegram_bot`**: `{ botToken, webhookUrl?, parseMode, secretToken? }`
- **`chatwoot`**: `{ baseUrl, apiAccessToken, accountId, inboxId?, webhookSecret? }`
- **`twilio_sms` / `twilio_whatsapp`**: `{ accountSid, authToken, fromNumber }`
- **`generic_http`**: `{ webhookUrl, method, authType, authValue?, customHeadersJson?, payloadTemplate }`
*(Pending confirmation: unimplemented provider types `sendgrid`, `unifonic`, `infobip`, `fcm` are removed/deactivated until concrete adapters exist.)*

### 1.3 `communication_messages` (Unified Audit Ledger)
Stores outbound notifications, direct clinical messages, campaign dispatches, and inbound replies.
- `id`: `VARCHAR(36) PRIMARY KEY`
- `tenant_id`: `VARCHAR(64) NOT NULL` *(explicit tenant; `'clinic_default'` and silent `'nutrishift'` prohibited)*
- `branch_id`: `VARCHAR(64) NULL`
- `correlation_id`: `VARCHAR(64) NULL`
- `source_module`: `VARCHAR(32) NOT NULL`
- `recipient_id`: `VARCHAR(64) NOT NULL`
- `channel`: `ENUM('email', 'sms', 'whatsapp', 'push', 'in_app', 'telegram')`
- `provider_account_id`: `VARCHAR(36) NULL`
- `provider_type`: `VARCHAR(32) NOT NULL`
- `destination`: `VARCHAR(255) NOT NULL`
- `body`: `TEXT NULL` *(canonical message content; never read from or written to `error_message`)*
- `status`: `ENUM('queued', 'dispatched', 'delivered', 'failed', 'bounced', 'read')`
- `provider_message_id`: `VARCHAR(128) NULL`
- `error_code`: `VARCHAR(64) NULL`
- `error_message`: `TEXT NULL` *(strictly for error diagnostics)*
- `dispatched_at` / `delivered_at` / `created_at`: `DATETIME`
- **Index Addition (Migration `032`)**: `INDEX idx_comm_provider_msg_id (provider_type, provider_message_id)` for fast inbound webhook idempotency checks (`EC-003`).

### 1.4 `communication_account_usage_stats` (Cairo-Anchored Hourly Telemetry)
Migration `026`: tracks hourly per-account and per-user dispatches and quota enforcement.
- `id`: `VARCHAR(36) PRIMARY KEY`
- `tenant_id`, `provider_account_id`, `user_id` (`nullable`), `user_type` (`doctor|staff|patient|system`)
- `channel_type`: `VARCHAR(32)`
- `usage_date`: `CHAR(10)` (`YYYY-MM-DD` in **`Africa/Cairo`**)
- `usage_hour`: `TINYINT` (`0–23` in **`Africa/Cairo`**)
- `message_count`, `successful_count`, `failed_count`: `INT`
- `total_cost`: `DECIMAL(12, 4)`, `cost_currency`: `CHAR(3)` (default `'EGP'`)
- Unique upsert key: `(provider_account_id, user_id, usage_date, usage_hour)`.

### 1.5 `user_access_to_provider_accounts` (RBAC + Daily/Monthly Quotas)
Migration `027`: controls user sending rights and quotas for shared accounts (Tiers 2–4).
- `id`: `VARCHAR(36) PRIMARY KEY`
- `tenant_id`, `provider_account_id`, `user_id`
- `access_level`: `ENUM('send', 'manage', 'readonly')`
- `daily_limit`: `INT NULL` (evaluated against Cairo `usage_date`)
- `monthly_limit`: `INT NULL` (evaluated against Cairo `YYYY-MM%` via `getUserMonthlyTotal`)
- `is_active`: `BOOLEAN DEFAULT TRUE`
- `expires_at`: `DATETIME NULL`

### 1.6 `communication_providers` (Metadata Catalog)
Migration `028`: UI/admin display catalog mapping active code-driven adapters (`smtp`, `resend`, `meta_whatsapp`, `evolution_api`, `twilio_sms`, `twilio_whatsapp`, `telegram_bot`, `chatwoot`, `generic_http`).
- `id`, `name` (`UNIQUE`), `display_name`, `base_url` *(from config/docs, never localhost SMTP URI)*, `supported_channels` (`JSON`), `documentation_url`, `is_active`, `priority`.

### 1.7 `communication_telegram_links` *(New in Migration `032` for `EC-004`)*
Persists verified patient/recipient Telegram `chat_id` links completed via 24h `/start <token>` deep-linking:
- `id`: `VARCHAR(36) PRIMARY KEY`
- `tenant_id`: `VARCHAR(64) NOT NULL`
- `patient_id`: `VARCHAR(64) NOT NULL`
- `chat_id`: `VARCHAR(64) NOT NULL`
- `telegram_username`: `VARCHAR(128) NULL`
- `provider_account_id`: `VARCHAR(36) NULL`
- `linked_at`: `DATETIME NOT NULL`
- `UNIQUE KEY uq_tg_tenant_patient (tenant_id, patient_id)`
- `INDEX idx_tg_chat (chat_id, tenant_id)`

---

## 2. Redis Ephemeral Entities

| Key Pattern | TTL | Value Schema | Purpose |
|---|---|---|---|
| `comm:rate:{accountId}:{epochMinute}` | `65s` | Integer counter | Sliding/fixed 1-min per-account rate limiting (fail-closed) |
| `comm:tg:enroll:{token}` | `86400s` (24h) | JSON `{ tenantId, patientId, userId?, providerAccountId? }` | One-time cryptographic Telegram `/start <token>` enrollment (`EC-004`) |

---

## 3. Repository Persistence Invariant (`assertMariaDbOrTest`)
All repositories across `src/modules/communications/infrastructure/`, `src/modules/notifications/infrastructure/`, and `src/modules/tenants/infrastructure/` follow a strict non-fallback contract:
- When `getMariaDbPool()` returns an active pool -> execute parameterized MySQL/MariaDB SQL.
- When `getMariaDbPool()` returns `null`:
  - Permit `inMemoryStore` **only** if `process.env.NODE_ENV === 'test' && process.env.VITEST === 'true'`.
  - Otherwise throw `new Error('[Database Error] MariaDB pool unavailable outside test runner in <RepoName>')`.
