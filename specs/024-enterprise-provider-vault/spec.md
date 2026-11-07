# Feature Specification: 024-enterprise-provider-vault

**Feature Branch**: `024-enterprise-provider-vault`  
**Created**: 2026-11-06  
**Status**: Approved / In-Planning  
**Input**: Comprehensive review of "بوابات ومزودي الخدمة" with approved SaaS Multi-Tenancy Architecture, 80/20 Hybrid Gateway Strategy, and Schema Normalization.

---

## 1. Problem Statement

The current communications and gateway subsystem suffers from four systemic architectural gaps:

1. **Multi-Tenancy Disconnect & Hardcoded Mappings**:
   - The portal hardcodes `'clinic_main'`, while ERPNext uses `'Nutrishift'` as its company. There is no centralized tenant registry.
   - The system lacks an architectural bridge to scale into a multi-clinic SaaS platform supporting both **Single Shared Database (Multi-Company)** and **Separate Database per Tenant (Frappe Multi-Site Bench)** without code rewrites.
2. **Missing Platform Seeders & Broken Form Options**:
   - Fresh deployments have zero communication accounts, causing outbound notifications to crash with `Provider Resolution Error`.
   - The UI form is hardcoded with static JSX; options like `infobip` and `unifonic` submit empty configurations `{}` and throw validation errors.
   - Local telecom SMS gateways (e.g., SMSMisr, Vodafone Egypt, STC) cannot be connected without writing custom TypeScript code and redeploying.
3. **Split-Brain Dispatch Engines**:
   - `src/lib/queue/workers.ts` processes automated notifications by calling a legacy `dispatcher.ts` that reads credentials from `process.env`. The database BYOK vault is completely bypassed for appointment reminders, invoices, and OTPs.
4. **Data Corruption & Scalability Bottlenecks**:
   - `communication_messages` abuses `error_message TEXT` to store chat text.
   - The primary tenant audit query performs a full table scan and filesort because of a missing compound index on `(tenant_id, created_at)`.
   - Repositories leak records into unbounded Node.js heap memory (`inMemoryStore`).

---

## 2. User Stories & Acceptance Criteria

### User Story 1 — Centralized SaaS Tenant Registry & Topology Decoupling (Priority: P1) 🎯 Core Foundation

As a platform architect and clinic operator, I want a centralized `portal_tenants` catalog and `TenantResolverService` in MariaDB, so that `tenant_id` maps cleanly to the ERPNext Company / SaaS account (eliminating all hardcoded `'clinic_main'` strings) and allows Nutrishift to run as a single-company portal today while onboarding isolated Frappe multi-site clients tomorrow with zero code changes.

**Why this priority**: Establishes the authoritative multi-tenant boundary for all database tables, queues, and ERPNext integrations.

**Independent Test**:
Call `tenantResolverService.resolve('nutrishift')` on a single-db setup → returns `companyName: "Nutrishift LLC"`. Configure a test tenant with `strategy: 'database_per_tenant'` → returns custom site URL and decrypted API keys.

**Acceptance Scenarios**:
1. **Given** a fresh install, **When** migration runs, **Then** a default tenant `'nutrishift'` is seeded in `portal_tenants` with `backend_strategy: 'single_db_company'` and `erpnext_company_name: 'Nutrishift LLC'`.
2. **Given** any admin or clinical view loads, **When** querying tenant context, **Then** it resolves via `TenantResolverService` without any `'clinic_main'` fallback.
3. **Given** a tenant configured with `database_per_tenant`, **When** `TenantResolverService.resolveContext(tenantId)` is invoked, **Then** it resolves the tenant's dedicated Frappe site URL (`erpnextBaseUrl`) and decrypted API key/secret (`erpnextApiKey`, `erpnextApiSecret`), providing the resolved credentials for tenant-aware HTTP adapters.

---

### User Story 2 — Platform Default Seeders & Environment Bridge (Priority: P1)

As a clinic administrator deploying the portal, I want platform-level communication accounts to be automatically seeded from environment variables into MariaDB under `tenant_id = null`, so that the platform functions immediately out-of-the-box for WhatsApp, SMS, and Email without manual setup.

**Why this priority**: Eliminates fresh-install dispatch crashes and guarantees the UI's promise: *"يتم حالياً الاعتماد على الحسابات الافتراضية للمنصة"*.

**Independent Test**:
Set `COMMUNICATION_VAULT_KEY` and `META_WHATSAPP_ACCESS_TOKEN` → run `pnpm seed:comms` → call `providerVaultService.resolveAccount({ channel: 'whatsapp', tenantId: 'nutrishift' })` → resolves the seeded platform default with decrypted credentials.

**Acceptance Scenarios**:
1. **Given** valid provider environment variables, **When** running the seeder, **Then** accounts are created under `tenant_id = null` with AES-256-GCM encrypted envelopes.
2. **Given** an environment variable is absent, **When** running the seeder, **Then** that provider is skipped gracefully without throwing errors.
3. **Given** existing platform accounts in the database, **When** the seeder runs again, **Then** it updates them idempotently without creating duplicates.

---

### User Story 3 — 80/20 Hybrid Gateway Engine & Universal HTTP Adapter (Priority: P1)

As a clinic administrator, I want to configure native providers (Meta WhatsApp, Twilio, Resend, SMTP) OR connect any custom local/regional SMS gateway (e.g., SMSMisr, Vodafone Egypt, STC) via an editable HTTP/REST template (`generic_http_sms`), through a form that dynamically renders all required fields.

**Why this priority**: Enables clinics in any country to connect their local SMS gateways from the UI without code changes, while preserving deep native adapters for WhatsApp and Email.

**Independent Test**:
Select `generic_http_sms` in the form → enter custom URL `https://api.smsmisr.com/v2/send/`, POST method, header JSON, and body template `{"sender":"{{senderIdentity}}","mobile":"{{destination}}","text":"{{body}}"}` → save → dispatch test SMS → verify custom HTTP payload sent correctly.

**Acceptance Scenarios**:
1. **Given** any provider type is selected in `ProviderAccountForm`, **When** rendered, **Then** the inputs are dynamically generated from `PROVIDER_FIELD_SCHEMAS` without hardcoded JSX.
2. **Given** an administrator configures `generic_http_sms`, **When** dispatching a message, **Then** `GenericHttpSmsAdapter` interpolates variables (`{{destination}}`, `{{body}}`, `{{senderIdentity}}`) and sends the request.
3. **Given** the custom gateway responds, **When** evaluated against `successPattern`, **Then** the adapter extracts the message ID and marks the dispatch successful.

---

### User Story 4 — Provider Account Management, Key Updates, & Doctor BYOK (Priority: P2)

As a clinic administrator or physician, I want to edit existing provider credentials (rotate API keys), delete obsolete accounts, and allow individual physicians to attach their personal verified WhatsApp accounts (`user_id` BYOK).

**Why this priority**: Security compliance requires credential rotation without downtime or duplicate accounts.

**Independent Test**:
Edit an existing provider account's API token → submit → verify `credentials_encrypted` is re-encrypted with new ciphertext under the tenant's AAD. Verify doctor-specific accounts take priority over clinic accounts during message dispatch.

**Acceptance Scenarios**:
1. **Given** an existing provider account card, **When** clicking "Edit", **Then** the form opens populated with account metadata and allows submitting new secret keys.
2. **Given** an account is deleted, **When** confirmed, **Then** it is permanently removed from `communication_provider_accounts` with an audit log entry.
3. **Given** a physician has configured a personal BYOK key, **When** they initiate a patient chat, **Then** `ProviderVaultService` resolves their `user_id` account ahead of the clinic default.

---

### User Story 5 — Dispatcher Unification & Worker Consolidation (Priority: P1)

As a system engineer, I want all outbound communications across all modules (appointments, billing, chat, campaigns) to route exclusively through `communicationService.sendMessage()`, deleting the legacy `dispatcher.ts` and wiring BullMQ queue workers to the vault-aware engine.

**Why this priority**: Eliminates the split-brain bug where automated notifications bypass the BYOK database vault.

**Independent Test**:
Queue an appointment reminder notification in BullMQ → verify the worker invokes `communicationService.sendMessage()` → verify credentials resolve from MariaDB vault → verify legacy `dispatcher.ts` is deleted from git.

**Acceptance Scenarios**:
1. **Given** `dispatcher.ts` is deleted, **When** `workers.ts` processes a notification job, **Then** it delegates to `communicationService.sendMessage()` via a clean payload adapter.
2. **Given** a clinic has registered a custom SMS account, **When** an automated reminder is sent, **Then** it uses the clinic's custom account rather than `.env` variables.

---

### User Story 6 — Message Schema Normalization & High-Volume Audit Trail (Priority: P2)

As a database administrator, I want `communication_messages` to have a dedicated `body TEXT NULL` column and a compound index on `(tenant_id, created_at)`, with bounded in-memory test stores, so that chat data is preserved correctly and audit queries execute in under 10ms.

**Why this priority**: Prevents chat content loss and database CPU spikes on high-volume clinic ledgers.

**Independent Test**:
Query `communication_messages` with 10,000 rows filtering by `tenant_id` and ordering by `created_at DESC` → verify `EXPLAIN` uses `idx_tenant_created` without filesort. Verify `body` column stores message content while `error_message` remains null for successful dispatches.

**Acceptance Scenarios**:
1. **Given** a chat or outbound message, **When** saved, **Then** the message text is stored in `body`; `error_message` is reserved strictly for operational failures.
2. **Given** the audit ledger is loaded, **When** querying by tenant, **Then** execution uses `idx_tenant_created`.
3. **Given** production execution with an active DB pool, **When** creating messages, **Then** `inMemoryStore.set()` is bypassed, preventing Node.js RAM leakage.

---

## 3. Functional Requirements

- **FR-001**: System MUST maintain a `portal_tenants` table in MariaDB representing the root B2B customer / legal company boundary, supporting `single_db_company` and `database_per_tenant` backend strategies.
- **FR-002**: System MUST provide a `TenantResolverService` that resolves active tenant context (company name, strategy, site URL, credentials) without using hardcoded `'clinic_main'`.
- **FR-003**: System MUST provide an idempotent seeder function `seedPlatformDefaults()` that populates default tenant `'nutrishift'` and platform communication accounts (Tier 4 Platform Global fallback) from environment variables.
- **FR-004**: The provider registration form MUST render fields dynamically from a strongly-typed `PROVIDER_FIELD_SCHEMAS` map, supporting all native providers plus `generic_http_sms`.
- **FR-005**: System MUST implement `GenericHttpSmsAdapter` capable of sending HTTP POST/GET requests with template variable interpolation (`{{destination}}`, `{{body}}`, `{{senderIdentity}}`) and JSON/regex response evaluation.
- **FR-006**: Provider accounts MUST support update (re-encrypting credentials with tenant AAD) and delete operations.
- **FR-007**: Legacy `dispatcher.ts` MUST be deleted; background workers in `src/lib/queue/workers.ts` MUST route through `communicationService.sendMessage()`.
- **FR-008**: `communication_messages` MUST have a `body TEXT NULL` column and compound index `(tenant_id, created_at)`.
- **FR-009**: In-memory repository stores MUST be guarded to prevent writes when a live MariaDB pool is active (`if (!pool) this.inMemoryStore.set(...)`).
- **FR-010**: All contract interfaces imported by production code from `specs/` MUST be relocated to `src/modules/communications/domain/contracts/`.

---

## 4. Success Criteria

- **SC-001**: All 46 existing communications tests pass with zero regressions.
- **SC-002**: Verification gate `pnpm lint && pnpm type-check && pnpm test && pnpm build` passes with zero errors and zero warnings.
- **SC-003**: Outbound messages on a fresh deployment succeed using seeded platform defaults without manual UI configuration.
- **SC-004**: A custom regional SMS gateway can be connected and successfully dispatch messages entirely from the UI via `generic_http_sms`.
- **SC-005**: `EXPLAIN` query on `communication_messages` for tenant audit log shows index usage on `idx_tenant_created` with no filesort.
- **SC-006**: No references to `'clinic_main'` or `dispatcher.ts` remain anywhere in `src/`.
