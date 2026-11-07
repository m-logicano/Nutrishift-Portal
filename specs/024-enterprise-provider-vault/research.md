# Research: 024-enterprise-provider-vault

## Decision 1: SaaS Tenant Registry (`portal_tenants`) & Topology Decoupling

**Decision**: Introduce a lightweight `portal_tenants` table in MariaDB and a `TenantResolverService` in Next.js that models `tenant_id` as the B2B Company / Account boundary and supports two backend strategies: `single_db_company` (ERPNext multi-company) and `database_per_tenant` (Frappe multi-site bench).

**Rationale**:
- Eliminates hardcoded `'clinic_main'` strings scattered across pages and actions.
- Establishes alignment with industry standards (AWS SaaS Architecture, Salesforce Health Cloud, Epic Systems): `tenant_id` = The Paying Company/Organization; `branch_id` = The Physical Clinic.
- Enables Nutrishift to operate as a single clinic company today while onboarding enterprise clients requiring dedicated Frappe sites tomorrow with **zero code changes**—simply by adding a row with `backend_strategy: 'database_per_tenant'`.
- Centralizes credential decryption for remote ERPNext instances using AES-256-GCM.

**Alternatives Considered**:
- **Hardcoding `process.env.ERPNEXT_DEFAULT_COMPANY`**: Rejected—prevents multi-tenancy and creates inconsistencies between UI actions and background workers.
- **Full multi-cluster microservice tenant router**: Rejected—over-engineered for the current monolithic architecture.

---

## Decision 2: The 80/20 Hybrid Gateway Architecture

**Decision**: Combine dedicated TypeScript adapters for complex protocols (Meta WhatsApp Cloud API, Twilio, Resend, SMTP) with a universal `generic_http_sms` adapter for local/regional SMS gateways.

**Rationale**:
- **Why pure universal mapping fails for WhatsApp & Email**: Meta WhatsApp Cloud API requires deep polymorphic JSON structures for templates, multi-step binary media uploads, and HMAC-SHA256 signature verification for webhooks. Twilio requires HTTP Basic Auth and x-www-form-urlencoded formats. These cannot be handled by a naive flat field mapper without inventing a complex scripting language in MySQL.
- **Why dedicated adapters are overkill for 90% of SMS providers**: Most regional SMS gateways (SMSMisr, Vodafone Egypt, STC, Unifonic, Infobip) are simple HTTP POST/GET endpoints accepting JSON or query parameters. The `generic_http_sms` adapter allows any clinic admin to connect these gateways entirely from the UI with zero code deployments.

**Alternatives Considered**:
- **Pure DB-driven cURL engine for all providers (like mdiprove-local)**: Over-engineered for WhatsApp; requires writing complex PHP/TS runners to parse nested templates from DB fields.
- **Hardcoded adapter for every single telco**: Rejected—requires writing, testing, and deploying code every time a clinic in a new country wants to use their local telco.

---

## Decision 3: Provider Field Schemas — Code-First Typed Map vs Database Catalog

**Decision**: TypeScript typed provider field-schema map in `src/modules/communications/domain/provider-field-schemas.ts` using `satisfies ProviderFieldSchemas`.

**Rationale**:
- Native provider schemas change at build-time, not runtime.
- A TypeScript map provides compile-time exhaustiveness checking (TypeScript produces an error if a provider type is added without declaring its fields and Zod validation).
- Zero database round-trips to render the configuration form.
- The form renderer iterates `PROVIDER_FIELD_SCHEMAS[providerType].fields` and dynamically draws inputs—giving the exact same dynamic UX as a database catalog with zero database complexity.

---

## Decision 4: Platform Default Seeder — Idempotent TypeScript Function

**Decision**: A standalone idempotent TypeScript seeder function `src/server/db/seed-platform-defaults.ts` callable via `pnpm seed:comms` and during system initialization.

**Rationale**:
- Bridges existing `.env` credentials (`META_WHATSAPP_ACCESS_TOKEN`, `TWILIO_ACCOUNT_SID`, `RESEND_API_KEY`) into Tier 3 platform fallback accounts in `communication_provider_accounts` under `tenant_id = null`.
- Seeds the root default tenant `'nutrishift'` in `portal_tenants`.
- Uses `ON DUPLICATE KEY UPDATE` to guarantee safe, idempotent execution across multiple deployments.
- Throws loud if `COMMUNICATION_VAULT_KEY` is missing (security enforcement).

---

## Decision 5: Dispatcher Unification — Outright Deletion of Legacy Dispatcher

**Decision**: Delete `src/modules/communications/dispatcher.ts`. Route `src/lib/queue/workers.ts` through `communicationService.sendMessage()`.

**Rationale**:
- Enforces Engineering Principle §4 (No Backward Compatibility Without Authorization). Keeping two parallel dispatch mechanisms is an architectural defect that causes automated notifications to bypass the database BYOK vault.
- A lightweight adapter mapper `notificationPayloadToSendRequest()` in `workers.ts` translates the notification payload shape into `SendMessageRequest`.

---

## Decision 6: Schema Normalization & Indexing

**Decision**: Add `body TEXT NULL` and `INDEX idx_tenant_created (tenant_id, created_at)` to `communication_messages` via an idempotent SQL migration script.

**Rationale**:
- Storing chat text in `error_message` is a semantic error that risks losing chat history whenever a dispatch fails.
- In MariaDB, `ALTER TABLE ... ADD COLUMN body TEXT NULL` is an instant metadata-only operation on InnoDB without row locking.
- A one-time backfill query promotes `error_message` to `body` for chat messages where `error_code IS NULL`.
- The compound index eliminates filesort on the tenant audit ledger query.

---

## Decision 7: Production Memory Leak Fix in Repositories

**Decision**: Guard `inMemoryStore.set()` with `if (!pool)` in all repository classes.

**Rationale**:
- Currently, repository methods write to MariaDB AND simultaneously write to an unbounded `inMemoryStore = new Map()`.
- In production, this causes continuous heap growth leading to an eventual Out-Of-Memory (OOM) crash.
- Adding `if (!pool) this.inMemoryStore.set(...)` stops all production memory growth while preserving the in-memory fallback for the unit test suite where `pool === null`.

---

## Decision 8: Decoupling Production Code from Specification Folders

**Decision**: Move the 4 stable contract files from `specs/017-omnichannel-notifications/contracts/` into `src/modules/communications/domain/contracts/`.

**Rationale**:
- Production application code must never import from specification draft folders (`../../../../specs/...`).
- Establishes a clean Hexagonal / Clean Architecture domain layer inside `src/modules/communications/`.
