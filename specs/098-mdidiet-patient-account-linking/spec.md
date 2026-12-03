# Feature Specification: Dynamic Patient Account Linking (Nutrishift-Portal → MdiDiet)

**Feature Branch**: `098-mdidiet-patient-account-linking`
**Created**: 2026-12-01
**Status**: Draft
**Input**: User description: "Dynamic scalable linking of patient accounts created in Nutrishift-Portal with MdiDiet (clean code, no hardcoding, dynamic, scalable)"

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Automatic Patient Provisioning & Linking on Creation (Priority: P1)

When a Patient clinical profile is created in `Nutrishift-Portal` (via self-service activation, staff walk-in registration, public booking, family member registration, or assessment conflict resolution), the Portal records an outbound link entry and provisions a corresponding `customers` record in `MdiDiet` dynamically for the tenant's configured target, persisting the returned `external_id` without blocking clinical registration if `MdiDiet` is temporarily unavailable.

**Why this priority**: Core cross-system continuity — every clinical patient created in `Nutrishift-Portal` (the source of truth) must exist and stay linked in `MdiDiet` for nutrition planning without manual re-entry.

**Independent Test**: Create a new patient via any Portal creation flow with an active `tenant_external_targets` binding; verify a `synced` row in `patient_external_links` and a matching `customers` + `external_customer_links` record in `MdiDiet`.

**Acceptance Scenarios**:

1. **Given** a Portal tenant has an active `mdidiet` target binding configured in `tenant_external_targets`, **When** a new `Patient` is created in `Nutrishift-Portal`, **Then** `patient_external_links` is initialized, an outbox job is queued, and `MdiDiet` creates one `customers` record and one `external_customer_links` record keyed by `(tenant_id, 'nutrishift_portal', patientId)`, returning `externalId` which updates `patient_external_links.sync_status` to `'synced'`.
2. **Given** `MdiDiet` is unreachable or returns HTTP 5xx, **When** a new `Patient` is created in `Nutrishift-Portal`, **Then** Portal patient registration still succeeds, `patient_external_links` records `sync_status = 'failed'` (or `'pending'` while queued) with `last_error`, and the BullMQ worker retries with bounded exponential backoff until `synced`.
3. **Given** `MdiDiet` returns HTTP 429 (rate limited), **When** the sync worker executes, **Then** it classifies the error as rate-limited, schedules a delayed retry respecting `Retry-After` rather than an immediate retry loop, and surfaces diagnostics.

---

### User Story 2 - Linked Family Accounts & Demographic Updates (Priority: P1)

When a primary `Customer` has multiple linked `Patient` profiles (family members such as `Spouse`, `Child`, or `Parent` sharing the primary account's email or mobile), each `Patient` links to its own distinct `MdiDiet` `customers` record, and subsequent profile edits in `Nutrishift-Portal` synchronize idempotently to the linked `MdiDiet` customer.

**Why this priority**: `Nutrishift-Portal` already supports 1-to-N `Customer → Patient` family accounts. Matching by email or phone would overwrite family members with each other; distinct external ID mapping and update propagation are mandatory for clinical safety.

**Independent Test**: Create a primary `Patient` and a linked `Child` `Patient` sharing the same email/phone; verify two distinct `customers` rows exist in `MdiDiet` with preserved `familyRole` and `externalPrimaryEntityId`, then update the child's phone/address in Portal and confirm the existing `MdiDiet` row updates in place (`created: false`).

**Acceptance Scenarios**:

1. **Given** a primary `Patient` (`PAT-001`) and a linked family `Patient` (`PAT-002`, `custom_family_role = 'Child'`, `custom_primary_patient = 'PAT-001'`) share the same `email` and `mobile`, **When** both are synced to `MdiDiet`, **Then** `MdiDiet` holds two separate `customers` records, each linked by its unique `patientId`.
2. **Given** a linked `Patient` updates their name, mobile, sex, date of birth, or address via `updatePortalProfile`, **When** sync runs with `eventType = 'patient.updated'`, **Then** `MdiDiet` updates the linked `customers` record in place without creating duplicates.
3. **Given** an identical payload (`payload_hash`) is submitted again for an already `synced` link, **When** sync orchestration runs, **Then** it short-circuits as an idempotent no-op without issuing redundant HTTP calls.

---

### User Story 3 - Multi-Target Extensibility & Manual Retry / Backfill (Priority: P2)

Integration targets are resolved dynamically via a `Port` + self-registering `Registry` and per-tenant configuration (`tenant_external_targets`), and staff can inspect sync errors and manually retry failed links or backfill pre-existing Portal patients idempotently.

**Why this priority**: Guarantees zero hardcoding, Open/Closed scalability for future external platforms, and operational recovery/onboarding for existing clinics.

**Independent Test**: Register a mock second adapter in `ExternalSyncAdapterRegistry` and invoke sync; confirm both targets dispatch independently with isolated `patient_external_links` state without modifying patient registration services.

**Acceptance Scenarios**:

1. **Given** a `patient_external_links` row is in `'failed'` state, **When** an authorized staff member triggers `retryPatientExternalSyncAction`, **Then** the patient's canonical record is re-dispatched and transitions to `'synced'` upon `MdiDiet` success.
2. **Given** a tenant has no enabled binding in `tenant_external_targets`, **When** a patient is created, **Then** no external HTTP call is attempted and no failure is raised unless a binding exists with invalid/missing configuration (which fails loud).

---

### Edge Cases

- **Single-word patient names**: If `patient_name` in `Nutrishift-Portal` has only one token (e.g., `"Mahmoud"`), the `MdiDiet` adapter splits `firstName` and supplies a deterministic non-empty `lastName` placeholder configured in `src/config/integrations.ts` so `MdiDiet`'s `NOT NULL` / `min(1)` schema constraint never fails silently or rejects valid single-name records.
- **Missing or misconfigured HMAC secret**: Both outbound adapter (`resolveIntegrationSecret`) and inbound `MdiDiet` route fail loud/closed (`500` / `PermanentSyncError`) when secret configuration is missing or below 32 characters.
- **Replay & clock-skew protection**: `MdiDiet` verifies `X-Nutrishift-Timestamp` within a configurable replay window (`NUTRISHIFT_SYNC_REPLAY_WINDOW_SEC`, default 300s) and validates HMAC-SHA256 over `${timestamp}.${rawBody}` using constant-time comparison (`timingSafeEqual`).
- **Concurrent duplicate delivery**: Simultaneous sync calls with the same `idempotency_key` or `patientId` are deduplicated in `MdiDiet` via `webhook_events` + `external_customer_links` unique constraint `(tenant_id, provider, external_entity_id)` inside a serializable/atomic tenant transaction.
- **Tenant isolation (PostgreSQL RLS)**: `MdiDiet` tables with `tenant_id` enforce `FORCE ROW LEVEL SECURITY`; inbound integration requests must validate `tenantId` exists in `tenants` and run inside `withSystemTenantTransaction(tenantId)` setting `app.current_tenant_id`.
- **Direct ERPNext patient creation**: Patients created directly inside ERPNext outside Portal UI are caught by the existing `POST /api/webhooks/erpnext` handler (`doctype === 'Patient'`) and queued for external sync.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: `Nutrishift-Portal` MUST store per-tenant integration target configurations dynamically in `tenant_external_targets` (`tenant_id`, `target_system`, `base_url`, `target_tenant_id`, `secret_env_key`, `timeout_ms`, `is_enabled`, `config_json`) with zero hardcoded URLs, secrets, or tenant IDs.
- **FR-002**: `Nutrishift-Portal` MUST persist per-patient, per-target link state (`pending`, `synced`, `failed`), `external_id`, `idempotency_key`, `payload_hash`, `attempts`, `last_error`, and `synced_at` in `patient_external_links`.
- **FR-003**: `Nutrishift-Portal` MUST dispatch outbound patient syncs through an `ExternalPatientSyncPort` interface and a self-registering `ExternalSyncAdapterRegistry` (no central `switch` dispatch).
- **FR-004**: `Nutrishift-Portal` MUST enqueue outbound sync work via `portal_outbox_events` and a dedicated BullMQ `external-sync` queue/worker, optionally attempting a bounded fast-path delivery without failing clinical patient registration on transient external errors.
- **FR-005**: `Nutrishift-Portal` MUST trigger `enqueuePatientExternalSync` across all patient creation/update boundaries: `registerPatientProfileAction`, `applyAsPatientAction`, `resolveAssessmentConflictAction`, `syncMemberWithERPNext`, `updatePortalProfile`, and the ERPNext `Patient` webhook.
- **FR-006**: `Nutrishift-Portal` MUST classify external sync failures explicitly into `TransientSyncError` (5xx/timeout → exponential backoff), `RateLimitSyncError` (HTTP 429 → delayed retry honoring `Retry-After`, never immediate retry), and `PermanentSyncError` (4xx/config → terminal `failed` state + loud log/alert).
- **FR-007**: `MdiDiet` MUST expose `POST /api/integrations/nutrishift/customers` protected by rate limiting (`enforceApiRateLimit`), timestamp replay-window validation, and constant-time HMAC-SHA256 signature verification (`NUTRISHIFT_SYNC_SECRET`), bypassing `next-intl` locale redirects in `middleware.ts`.
- **FR-008**: `MdiDiet` MUST add a normalized `external_customer_links` table referencing `tenants.id` and `customers.id` with a unique constraint on `(tenant_id, provider, external_entity_id)` and full PostgreSQL `FORCE ROW LEVEL SECURITY`.
- **FR-009**: `MdiDiet` MUST execute inbound integration upserts inside `withSystemTenantTransaction(tenantId)` (validating tenant existence and setting `app.current_tenant_id`), updating `customers` in place when linked or inserting a new `customers` row + `external_customer_links` row + `audit_log` entry when new.
- **FR-010**: `MdiDiet` MUST deduplicate repeated delivery attempts via `webhook_events` (`provider = 'nutrishift_portal'`, `providerEventId = idempotencyKey`) and `(tenant_id, provider, external_entity_id)` conflict safety.
- **FR-011**: `Nutrishift-Portal` MUST expose an authorized staff action `retryPatientExternalSyncAction` and an idempotent backfill script/command for pre-existing Portal patients.
- **FR-012**: All new configuration values, headers, timeouts, retry policies, and localized AR/EN messages MUST reside in `src/config/integrations.ts`, `src/config/env.ts`, and `src/copy/integrations.{ar,en}.ts` (Portal) and `src/libs/Env.ts` / `src/config/` (MdiDiet).

### Key Entities

- **`TenantExternalTarget` (Portal MariaDB)**: Binds a Portal `tenant_id` and `target_system` (`'mdidiet'`) to its target `base_url`, `target_tenant_id`, `secret_env_key`, and timeout policy.
- **`PatientExternalLink` (Portal MariaDB)**: Tracks authoritative link state (`pending | synced | failed`), `external_id`, `idempotency_key`, `payload_hash`, `attempts`, and `last_error` per `(tenant_id, patient_id, target_system)`.
- **`ExternalCustomerLink` (MdiDiet PostgreSQL)**: Maps `(tenant_id, provider, external_entity_id)` (`patientId`) and optional family metadata (`externalAccountId`, `familyRole`, `externalPrimaryEntityId`) to `MdiDiet` `customers.id`.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: 100% of newly created or updated `Patient` records (including linked family members sharing email/phone) in `Nutrishift-Portal` produce a unique, idempotent `customers` + `external_customer_links` entry in `MdiDiet` when `mdidiet` target binding is enabled.
- **SC-002**: 0% clinical registration failures in `Nutrishift-Portal` when `MdiDiet` is offline or returning 5xx/429; failed syncs recover automatically once `MdiDiet` is reachable.
- **SC-003**: 0 duplicate `customers` rows created in `MdiDiet` under repeated or concurrent retries using the same `idempotency_key` or `patientId`.
- **SC-004**: Cross-tenant access attempts or unconfigured/invalid HMAC signatures are rejected (`401`/`404`/`422`/`500`) with zero `customers` mutations.
- **SC-005**: Full verification gates pass in both repositories (`pnpm lint && pnpm lint:boundaries && pnpm type-check && pnpm test && pnpm build` in `Nutrishift-Portal`; `npm run lint && npm run check-types && npm test && npm run build` in `MdiDiet`).

## Assumptions

- **Patient Activation as Sync Trigger**: When a user creates an auth/Customer-only account via Google or email/password in `Nutrishift-Portal`, no `Patient` clinical profile exists yet until `applyAsPatientAction`, `registerPatientProfileAction`, `syncMemberWithERPNext`, or `resolveAssessmentConflictAction` creates a `Patient`. Syncing to `MdiDiet` triggers on **`Patient`** creation/update because `MdiDiet`'s `customers` entity represents a clinical nutrition patient (including individual family members).
- **Backfill Separation**: Live creation/update syncing (`P1`/`P2`) and the on-demand/CLI backfill for historical patients (`P2`) share the exact same `PatientExternalSyncService` orchestrator so historical and live records follow identical idempotency guarantees.
