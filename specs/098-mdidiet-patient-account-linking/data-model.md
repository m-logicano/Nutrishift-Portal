# Data Model: Dynamic Patient Account Linking (Nutrishift-Portal → MdiDiet)

**Feature**: `098-mdidiet-patient-account-linking` | **Date**: 2026-12-01

## 1. `Nutrishift-Portal` Storage (MariaDB 10+ / InnoDB)

Migration: `src/server/db/migrations/053-create-external-account-links.sql`

### Entity 1: `tenant_external_targets`

Stores dynamic, per-tenant integration bindings so multi-tenant environments never hardcode URLs, target tenant IDs, or timeouts.

| Column | Type | Constraints | Notes |
|---|---|---|---|
| `id` | `VARCHAR(36)` | `PRIMARY KEY` | UUID |
| `tenant_id` | `VARCHAR(64)` | `NOT NULL` | Portal tenant ID (`requireTenantId`) |
| `target_system` | `VARCHAR(64)` | `NOT NULL` | Target adapter key (e.g. `'mdidiet'`) |
| `base_url` | `VARCHAR(255)` | `NOT NULL` | Target base URL (validated HTTPS in prod) |
| `target_tenant_id` | `VARCHAR(128)` | `NOT NULL` | Destination tenant identifier in target system |
| `secret_env_key` | `VARCHAR(64)` | `NOT NULL` | Env variable name holding HMAC secret (`process.env[key]`) |
| `timeout_ms` | `INT UNSIGNED` | `NOT NULL DEFAULT 8000` | Bounded HTTP timeout (ms) |
| `is_enabled` | `BOOLEAN` | `NOT NULL DEFAULT TRUE` | Toggle without deleting binding |
| `config_json` | `JSON` | `NULL` | Optional target-specific non-secret options |
| `created_at` | `DATETIME` | `NOT NULL DEFAULT CURRENT_TIMESTAMP` | Clinic local time (`Africa/Cairo`) |
| `updated_at` | `DATETIME` | `NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP` | Clinic local time |

- **Unique Index**: `uq_tenant_target (tenant_id, target_system)`
- **Index**: `idx_target_enabled (target_system, is_enabled)`

### Entity 2: `patient_external_links`

Authoritative outbound sync and identity mapping ledger per Portal `Patient` and target system.

| Column | Type | Constraints | Notes |
|---|---|---|---|
| `id` | `VARCHAR(36)` | `PRIMARY KEY` | UUID |
| `tenant_id` | `VARCHAR(64)` | `NOT NULL` | Portal tenant ID |
| `patient_id` | `VARCHAR(64)` | `NOT NULL` | Authoritative ERPNext `Patient.name` |
| `customer_id` | `VARCHAR(64)` | `NOT NULL` | ERPNext `Customer.name` (billing/family account) |
| `target_system` | `VARCHAR(64)` | `NOT NULL` | Target adapter key (e.g. `'mdidiet'`) |
| `external_id` | `VARCHAR(128)` | `NULL` | Remote record ID returned by target (`customers.id`) |
| `sync_status` | `ENUM('pending','synced','failed')` | `NOT NULL DEFAULT 'pending'` | Explicit link lifecycle state |
| `last_event_type` | `ENUM('patient.created','patient.updated')` | `NOT NULL DEFAULT 'patient.created'` | Most recent event type |
| `idempotency_key` | `VARCHAR(128)` | `NOT NULL` | Deterministic per-sync key |
| `payload_hash` | `CHAR(64)` | `NULL` | SHA-256 of canonical `PatientExternalSyncPayload` |
| `attempts` | `INT UNSIGNED` | `NOT NULL DEFAULT 0` | Delivery attempt counter |
| `last_error` | `TEXT` | `NULL` | Last loud error context if failed |
| `synced_at` | `DATETIME` | `NULL` | Timestamp of last confirmed sync |
| `created_at` | `DATETIME` | `NOT NULL DEFAULT CURRENT_TIMESTAMP` | — |
| `updated_at` | `DATETIME` | `NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP` | — |

- **Unique Indexes**: `uq_tenant_patient_target (tenant_id, patient_id, target_system)`, `uq_link_idempotency_key (idempotency_key)`
- **Index**: `idx_link_status (tenant_id, target_system, sync_status)`

### Outbox Payload (`portal_outbox_events`)

Reuses existing `portal_outbox_events` (`src/server/db/migrations/036-create-outbox-and-webhook-dedup-tables.sql`):
- `event_type`: `'external_sync.patient'`
- `aggregate_type`: `'Patient'`
- `aggregate_id`: `patientId`
- `payload_json`: `{ linkId, tenantId, targetSystem, idempotencyKey, payload: PatientExternalSyncPayload }`

---

## 2. `MdiDiet` Storage (PostgreSQL + Drizzle ORM + `FORCE ROW LEVEL SECURITY`)

Migration: `c:\wamp64\www\MdiDiet\migrations\0022_add_external_customer_links.sql` + `src/models/Schema.ts`

### Entity 3: `external_customer_links`

Maps external system patient identifiers to `MdiDiet` `customers` rows within a tenant, preserving family linkage metadata.

| Column | Type | Constraints | Notes |
|---|---|---|---|
| `id` | `text` | `PRIMARY KEY` | UUID |
| `tenant_id` | `text` | `NOT NULL REFERENCES tenants(id)` | Enforces PostgreSQL `FORCE ROW LEVEL SECURITY` |
| `customer_id` | `text` | `NOT NULL REFERENCES customers(id) ON DELETE CASCADE` | Linked `MdiDiet` `customers.id` |
| `provider` | `text` | `NOT NULL` | `'nutrishift_portal'` |
| `external_entity_id` | `text` | `NOT NULL` | Nutrishift `patientId` (e.g. `PAT-00123`) |
| `external_account_id` | `text` | `NULL` | Nutrishift `customerId` (family/billing account) |
| `family_role` | `text` | `NULL` | `'Primary Account Holder' \| 'Spouse' \| 'Child' \| 'Parent' \| 'Other'` |
| `external_primary_entity_id` | `text` | `NULL` | Nutrishift `primaryPatientId` if dependent |
| `last_idempotency_key` | `text` | `NULL` | Last processed `Idempotency-Key` |
| `metadata` | `jsonb` | `NULL` | Non-PII integration metadata (e.g. `lastEventType`) |
| `created_at` | `timestamp` | `NOT NULL DEFAULT now()` | — |
| `updated_at` | `timestamp` | `NOT NULL DEFAULT now()` | — |

- **Unique Index**: `external_customer_links_tenant_provider_entity_idx (tenant_id, provider, external_entity_id)`
- **Index**: `external_customer_links_customer_idx (tenant_id, customer_id)`

### Existing `MdiDiet` Tables Reused

- `customers`: Upserted inside `withSystemTenantTransaction(tenantId)` (`firstName`, `lastName`, `email`, `phone`, `gender`, `birthDate`, `country`, `state`, `city`, `address`).
- `webhook_events`: Deduplicates repeated requests using `(provider = 'nutrishift_portal', provider_event_id = idempotencyKey)`.
- `audit_log`: Records `action = 'customer.external_upsert'`, `actor_user_id = null`, `target_type = 'customer'`, `target_id = customer.id`.

---

## 3. Sync State Machine

```mermaid
stateDiagram-v2
    [*] --> pending: Patient created/updated & target active
    pending --> synced: Target returns 200/201 + externalId
    pending --> pending: Transient 5xx/timeout or 429 (re-queued with backoff)
    pending --> failed: Permanent 4xx/config error OR max retries exceeded
    failed --> pending: Staff manual retry / backfill
    synced --> pending: Patient profile updated with changed payload_hash
    synced --> synced: Identical payload_hash (idempotent no-op)
```
