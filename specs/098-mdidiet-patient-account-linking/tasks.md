---

description: "Actionable, dependency-ordered task list for Dynamic Patient Account Linking (Nutrishift-Portal -> MdiDiet)"
---

# Tasks: Dynamic Patient Account Linking (Nutrishift-Portal → MdiDiet)

**Input**: Design documents from `specs/098-mdidiet-patient-account-linking/`
**Prerequisites**: `plan.md`, `spec.md`, `research.md`, `data-model.md`, `contracts/external-patient-sync.contract.ts`, `quickstart.md`

**Tests**: Included per Constitution Principle VII (`Test-Driven Verification & Quality Gate`) and `plan.md`; write co-located unit/integration tests before implementation in each story phase.

**Organization**: Tasks are grouped by user story to enable independent implementation and verification across both `Nutrishift-Portal` (`c:\wamp64\www\Nutrishift-Portal`) and `MdiDiet` (`c:\wamp64\www\MdiDiet`).

## Format: `[ID] [P?] [Story] Description`

- **[P]**: Can run in parallel (different files, no dependencies on incomplete tasks)
- **[Story]**: Maps task to user story (`US1`, `US2`, `US3`) for traceability
- Exact file paths are relative to `c:\wamp64\www\Nutrishift-Portal` unless prefixed with `c:\wamp64\www\MdiDiet\`

---

## Phase 1: Setup (Shared Configuration & Copy)

**Purpose**: Centralize environment schemas, configuration registries, localized copy, rate limits, and middleware exclusions with zero hardcoded secrets or URLs.

- [X] T001 [P] Add Zod-validated `EXTERNAL_SYNC_ENABLED` (`'true' | 'false'`, default `'false'`), `MDIDIET_API_BASE_URL` (`url().optional()`), `MDIDIET_SYNC_SECRET` (`min(32).optional()`), `MDIDIET_DEFAULT_TENANT_ID` (`min(1).optional()`), and `MDIDIET_SYNC_TIMEOUT_MS` (`int().min(1000).max(30000).default(8000)`) in `src/config/env.ts`
- [X] T002 [P] Create centralized integration config (`EXTERNAL_SYNC_TARGETS = ['mdidiet'] as const`, `EXTERNAL_SYNC_STATUSES = ['pending', 'synced', 'failed'] as const`, `EXTERNAL_SYNC_CONFIG` queue/retry/headers/endpoints/single-word `lastName` placeholder `'-'`, and fail-loud `resolveIntegrationSecret(secretEnvKey)`) in `src/config/integrations.ts`
- [X] T003 [P] Create localized AR/EN sync status labels, operational feedback, and loud error messages in `src/copy/integrations.ar.ts` and `src/copy/integrations.en.ts`
- [X] T004 [P] Add `NUTRISHIFT_SYNC_SECRET` (`z.string().min(32).optional()`) and `NUTRISHIFT_SYNC_REPLAY_WINDOW_SEC` (`z.coerce.number().int().positive().default(300)`) to `server` and `runtimeEnv` in `c:\wamp64\www\MdiDiet\src\libs\Env.ts`
- [X] T005 [P] Register `'integrations:nutrishift-customers'` policy under `RATE_LIMIT_CONFIG.api.routes` in `c:\wamp64\www\MdiDiet\src\config\rate-limit.ts` and bypass `intlMiddleware` for `/api/integrations` paths in `c:\wamp64\www\MdiDiet\src\middleware.ts`

---

## Phase 2: Foundational (Blocking Database, Tenancy, Port & Queue Infrastructure)

**Purpose**: Establish persistent link/target storage in MariaDB and PostgreSQL (with `FORCE ROW LEVEL SECURITY`), domain contracts, repositories, self-registering adapter registry, and BullMQ outbox routing.

**⚠️ CRITICAL**: No user story implementation can begin until this phase is complete.

- [X] T006 Create MariaDB InnoDB migration `src/server/db/migrations/053-create-external-account-links.sql` defining `tenant_external_targets` (`id VARCHAR(36) PRIMARY KEY`, `tenant_id VARCHAR(64) NOT NULL`, `target_system VARCHAR(64) NOT NULL`, `base_url VARCHAR(255) NOT NULL`, `target_tenant_id VARCHAR(128) NOT NULL`, `secret_env_key VARCHAR(64) NOT NULL`, `timeout_ms INT UNSIGNED NOT NULL DEFAULT 8000`, `is_enabled BOOLEAN NOT NULL DEFAULT TRUE`, `config_json JSON NULL`, `created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP`, `updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP`, `UNIQUE KEY uq_tenant_target (tenant_id, target_system)`, `INDEX idx_target_enabled (target_system, is_enabled)`) and `patient_external_links` (`id VARCHAR(36) PRIMARY KEY`, `tenant_id VARCHAR(64) NOT NULL`, `patient_id VARCHAR(64) NOT NULL`, `customer_id VARCHAR(64) NOT NULL`, `target_system VARCHAR(64) NOT NULL`, `external_id VARCHAR(128) NULL`, `sync_status ENUM('pending', 'synced', 'failed') NOT NULL DEFAULT 'pending'`, `last_event_type ENUM('patient.created', 'patient.updated') NOT NULL DEFAULT 'patient.created'`, `idempotency_key VARCHAR(128) NOT NULL`, `payload_hash CHAR(64) NULL`, `attempts INT UNSIGNED NOT NULL DEFAULT 0`, `last_error TEXT NULL`, `synced_at DATETIME NULL`, `created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP`, `updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP`, `UNIQUE KEY uq_tenant_patient_target (tenant_id, patient_id, target_system)`, `UNIQUE KEY uq_link_idempotency_key (idempotency_key)`, `INDEX idx_link_status (tenant_id, target_system, sync_status)`)
- [X] T007 Add Zod schemas (`TenantExternalTargetEntitySchema`, `PatientExternalLinkEntitySchema`) and SQL DDL constants matching migration `053` in `src/server/db/schema.ts`
- [X] T008 [P] Define `externalCustomerLinks` table (`id text PRIMARY KEY`, `tenantId text NOT NULL REFERENCES tenants(id)`, `customerId text NOT NULL REFERENCES customers(id) ON DELETE CASCADE`, `provider text NOT NULL`, `externalEntityId text NOT NULL`, `externalAccountId text NULL`, `familyRole text NULL`, `externalPrimaryEntityId text NULL`, `lastIdempotencyKey text NULL`, `metadata jsonb NULL`, `createdAt timestamp NOT NULL DEFAULT now()`, `updatedAt timestamp NOT NULL DEFAULT now()`, unique index `external_customer_links_tenant_provider_entity_idx`, index `external_customer_links_customer_idx`) in `c:\wamp64\www\MdiDiet\src\models\Schema.ts` and create Drizzle SQL migration `c:\wamp64\www\MdiDiet\migrations\0022_add_external_customer_links.sql`
- [X] T009 [P] Add `withSystemTenantTransaction(tenantId, handler)` validating `tenants.id` existence and executing `SELECT set_config('app.current_tenant_id', tenantId, true)` before running `handler` in `c:\wamp64\www\MdiDiet\src\shared\tenancy\with-tenant-transaction.ts`
- [X] T010 [P] Define `ExternalPatientSyncPort`, `PatientExternalSyncPayloadSchema` (`fullName` min 1 max 160, `dob` `YYYY-MM-DD`, `sex` `'Male' | 'Female' | 'Other'`, `eventType` `'patient.created' | 'patient.updated'`), `ResolvedExternalTargetConfigSchema`, `ExternalSyncResponseSchema`, and error taxonomy (`TransientSyncError`, `RateLimitSyncError`, `PermanentSyncError`) in `src/modules/integrations/domain/external-patient-sync.port.ts`
- [X] T011 [P] Implement `TenantExternalTargetRepository` (`findActiveTargetsByTenant`, `upsertTarget`, enforcing `requireTenantId`, `assertMariaDbOrTest`, `formatMariaDbDateTime`) in `src/modules/integrations/infrastructure/tenant-external-target.repo.ts`
- [X] T012 [P] Implement `PatientExternalLinkRepository` (`upsertPending`, `markSynced`, `markFailed`, `findByPatientAndTarget`, `listFailedByTenant`, enforcing `requireTenantId`, `assertMariaDbOrTest`, `formatMariaDbDateTime`) in `src/modules/integrations/infrastructure/patient-external-link.repo.ts`
- [X] T013 Create self-registering `ExternalSyncAdapterRegistry` (`registerExternalSyncAdapter`, `getExternalSyncAdapter`, `listRegisteredTargets`, throwing loudly on duplicate or missing target) in `src/modules/integrations/infrastructure/external-sync-adapter.registry.ts`
- [X] T014 Register `getExternalSyncQueue()` (`external-sync`) in `src/lib/queue/client.ts` and route `external_sync.*` outbox events in `OutboxPollerService.resolveQueue()` in `src/lib/outbox/outbox-poller.service.ts`

**Checkpoint**: Foundation ready — user story implementation can now proceed.

---

## Phase 3: User Story 1 - Automatic Patient Provisioning & Linking on Creation (Priority: P1) 🎯 MVP

**Goal**: Every newly created `Patient` in `Nutrishift-Portal` automatically enqueues and delivers an HMAC-signed provisioning request to `MdiDiet`'s `customers` table via the Port/Registry + Outbox pipeline without ever blocking clinical registration on external downtime.

**Independent Test**: Create a new patient via any Portal creation flow with an active `mdidiet` target binding; verify `patient_external_links` transitions to `'synced'` and `MdiDiet` holds the linked `customers` and `external_customer_links` records.

### Tests for User Story 1

> **NOTE: Write these tests FIRST, ensure they FAIL before implementation**

- [X] T015 [P] [US1] Write unit tests for `PatientExternalSyncPayloadSchema` validation and `TransientSyncError` / `RateLimitSyncError` / `PermanentSyncError` classification in `src/modules/integrations/domain/__tests__/external-patient-sync.port.test.ts`
- [X] T016 [P] [US1] Write adapter tests covering single-word & multi-word name splitting, sex normalization (`'Male'|'Female'|'Other'` → `'male'|'female'|'other'`), `governorate` → `state`, HMAC-SHA256 signing over `${timestamp}.${rawBody}`, `Idempotency-Key` header, HTTP 429 `RateLimitSyncError`, 5xx `TransientSyncError`, and 4xx `PermanentSyncError` in `src/modules/integrations/infrastructure/adapters/__tests__/mdidiet-patient-sync.adapter.test.ts`
- [X] T017 [P] [US1] Write orchestrator tests covering target lookup, `portal_outbox_events` + `patient_external_links` persistence, fast-path sync success, and non-blocking `failed` recording when `MdiDiet` errors in `src/modules/integrations/application/__tests__/patient-external-sync.service.test.ts`
- [X] T018 [P] [US1] Write route & use-case tests verifying `enforceApiRateLimit`, expired/missing timestamp (401), invalid HMAC signature (401), unknown tenant rejection, `webhookEvents` idempotency (`created: false`), and RLS tenant context in `c:\wamp64\www\MdiDiet\src\app\api\integrations\nutrishift\customers\route.test.ts`

### Implementation for User Story 1

- [X] T019 [US1] Implement `upsertExternalCustomerUseCase` (lookup `(tenantId, 'nutrishift_portal', patientId)` in `external_customer_links`, create or update `customers` via `customerRepo`, insert link with `onConflictDoNothing`, and record `auditLog` with `actorUserId: null`) in `c:\wamp64\www\MdiDiet\src\modules\customers\application\use-cases\upsert-external-customer.ts`
- [X] T020 [US1] Implement `POST` route handler (rate-limit, fail-closed `NUTRISHIFT_SYNC_SECRET` check, `X-Nutrishift-Timestamp` replay window check, `timingSafeEqual` HMAC-SHA256 check, Zod payload validation, `webhookEvents` dedup, `withSystemTenantTransaction`, HTTP `201`/`200` `{ externalId, created }`) in `c:\wamp64\www\MdiDiet\src\app\api\integrations\nutrishift\customers\route.ts`
- [X] T021 [US1] Implement `MdiDietPatientSyncAdapter` implementing `ExternalPatientSyncPort` and register it in `src/modules/integrations/infrastructure/external-sync-adapter.registry.ts` from `src/modules/integrations/infrastructure/adapters/mdidiet-patient-sync.adapter.ts`
- [X] T022 [US1] Implement `enqueuePatientExternalSync` and `executePatientTargetSync` (resolving active targets, SHA-256 `payload_hash`, deterministic `idempotency_key`, `portal_outbox_events` insert, bounded fast-path delivery, updating `patient_external_links`) in `src/modules/integrations/application/patient-external-sync.service.ts`
- [X] T023 [US1] Register `externalSyncWorker` (`RateLimitSyncError` → delayed reschedule via `Retry-After` without immediate retry, `PermanentSyncError` → BullMQ `UnrecoverableError`, `TransientSyncError` → exponential backoff) in `src/lib/queue/workers.ts`
- [X] T024 [US1] Trigger `enqueuePatientExternalSync` (`eventType: 'patient.created'`) after patient creation in `src/modules/patients/application/register-patient-profile.action.ts` and `src/modules/patients/application/apply-as-patient.action.ts`
- [X] T025 [US1] Trigger `enqueuePatientExternalSync` in `src/modules/assessments/application/resolve-conflict.action.ts` and refactor `syncMemberWithERPNext` in `src/lib/erpnext/services.ts` to delegate Patient creation to `ERPNextPatientGateway` and trigger `enqueuePatientExternalSync`
- [X] T026 [US1] Add `doctype === 'Patient'` safety-net outbox trigger in `src/app/api/webhooks/erpnext/route.ts`

**Checkpoint**: User Story 1 (MVP) is complete and independently testable end-to-end across all patient creation paths.

---

## Phase 4: User Story 2 - Linked Family Accounts & Demographic Updates (Priority: P1)

**Goal**: Linked family `Patient` profiles sharing an email or mobile number map to distinct `MdiDiet` `customers` rows with family metadata preserved, and subsequent profile edits propagate idempotently.

**Independent Test**: Create a primary `Patient` and a linked `Child` `Patient` under the same `Customer` sharing email/phone; verify two separate `customers` rows in `MdiDiet`, then update the child's mobile/city via `updatePortalProfile` and confirm in-place update (`created: false`).

### Tests for User Story 2

- [X] T027 [P] [US2] Add family collision test proving two patients (`PAT-001` Primary, `PAT-002` Child) sharing identical `email` and `phone` create two distinct `customers` rows with preserved `familyRole` and `externalPrimaryEntityId` in `c:\wamp64\www\MdiDiet\src\app\api\integrations\nutrishift\customers\route.test.ts`
- [X] T028 [P] [US2] Add `patient.updated` propagation and identical `payload_hash` idempotent no-op tests in `src/modules/integrations/application/__tests__/patient-external-sync.service.test.ts` and `src/modules/patients/application/__tests__/portal-profile.service.test.ts`

### Implementation for User Story 2

- [X] T029 [US2] Propagate `familyRole` and `primaryPatientId` from `registerPatientProfileAction`, `applyAsPatientAction`, `resolveAssessmentConflictAction`, and `syncMemberWithERPNext` into `PatientExternalSyncPayload` in `src/modules/patients/application/register-patient-profile.action.ts`, `src/modules/patients/application/apply-as-patient.action.ts`, `src/modules/assessments/application/resolve-conflict.action.ts`, and `src/lib/erpnext/services.ts`
- [X] T030 [US2] Trigger `enqueuePatientExternalSync` (`eventType: 'patient.updated'`) from `updatePortalProfile` after Patient and Address sync succeed in `src/modules/patients/application/portal-profile.service.ts`
- [X] T031 [US2] Persist and update `externalAccountId`, `familyRole`, `externalPrimaryEntityId`, and `lastIdempotencyKey` on `external_customer_links` inside `c:\wamp64\www\MdiDiet\src\modules\customers\application\use-cases\upsert-external-customer.ts`

**Checkpoint**: User Stories 1 and 2 work together with full family isolation and profile update propagation.

---

## Phase 5: User Story 3 - Multi-Target Extensibility & Manual Retry / Backfill (Priority: P2)

**Goal**: Multiple adapters dispatch cleanly through the self-registering registry, and clinic staff can retry failed syncs or backfill historical Portal patients on demand.

**Independent Test**: Register a mock second adapter in `ExternalSyncAdapterRegistry` and verify independent per-target link rows; invoke `retryPatientExternalSyncAction` on a `'failed'` row and verify transition to `'synced'`.

### Tests for User Story 3

- [X] T032 [P] [US3] Add multi-target registry dispatch test verifying independent per-target `patient_external_links` state without modifying patient registration services in `src/modules/integrations/application/__tests__/patient-external-sync.service.test.ts`
- [X] T033 [P] [US3] Write unit tests for `retryPatientExternalSyncAction` (staff role enforcement, ERPNext Patient/Address hydration, failed → synced recovery, loud error on unconfigured target) in `src/modules/integrations/application/__tests__/retry-patient-sync.action.test.ts`

### Implementation for User Story 3

- [X] T034 [US3] Implement staff-protected Server Action `retryPatientExternalSyncAction(patientId, targetSystem)` (`requireStaff('admin', 'receptionist', 'dietitian')`, Zod boundary check, ERPNext Patient/Address hydration, `executePatientTargetSync`) in `src/modules/integrations/application/retry-patient-sync.action.ts`
- [X] T035 [US3] Implement idempotent CLI backfill script iterating ERPNext `Patient` records (with primary `Address` details) in bounded batches through `enqueuePatientExternalSync` in `scripts/backfill-mdidiet-patients.ts`

**Checkpoint**: All user stories (P1 + P2) are implemented and independently verifiable.

---

## Phase 6: Polish & Cross-Cutting Concerns

**Purpose**: Regression verification, full lint/boundary/type/build gates across both repositories, and end-to-end quickstart validation.

- [X] T036 [P] Verify and update mocks in `src/modules/patients/application/__tests__/register-patient-profile.action.test.ts`, `src/modules/patients/application/__tests__/apply-as-patient.action.test.ts`, and `src/modules/assessments/application/__tests__/review-and-conflict.test.ts` so existing patient suites run cleanly with mocked integration sync
- [X] T037 Run full `Nutrishift-Portal` verification gate: `pnpm lint && pnpm lint:boundaries && pnpm type-check && pnpm test && pnpm build`
- [X] T038 Run full `MdiDiet` verification gate: `npm run lint && npm run check-types && npm test && npm run build` in `c:\wamp64\www\MdiDiet`
- [ ] T039 Execute manual end-to-end validation scenarios in `specs/098-mdidiet-patient-account-linking/quickstart.md` (MariaDB migration `053`, `MdiDiet` `npm run db:migrate`, primary + family member creation, demographic edit, and outage recovery)

---

## Dependencies & Execution Order

### Phase Dependencies

- **Setup (Phase 1)**: No dependencies — tasks `T001`–`T005` can run in parallel immediately.
- **Foundational (Phase 2)**: Depends on Setup (`T001`–`T005`) — **BLOCKS** all user story work (`T006`–`T014`).
- **User Story 1 (Phase 3 — MVP)**: Depends on Phase 2 completion. Tests `T015`–`T018` run in parallel first; `T019` → `T020` (`MdiDiet`) and `T021` → `T022` → `T023`–`T026` (`Nutrishift-Portal`) follow in order.
- **User Story 2 (Phase 4)**: Depends on US1 (`T019`–`T025`). Tests `T027`–`T028` run in parallel, followed by `T029`–`T031`.
- **User Story 3 (Phase 5)**: Depends on Phase 2 and `T022` (`PatientExternalSyncService`). Can proceed in parallel with US2 once US1 core service exists.
- **Polish (Phase 6)**: Depends on completion of US1, US2, and US3.

### Parallel Opportunities

- **Setup**: `T001`, `T002`, `T003`, `T004`, `T005` touch disjoint files across both repos and run in parallel.
- **Foundational**: `T008`, `T009`, `T010`, `T011`, `T012` run in parallel after `T006`/`T007`.
- **US1**: All 4 test tasks (`T015`, `T016`, `T017`, `T018`) run in parallel; `MdiDiet` backend (`T019`, `T020`) and `Nutrishift-Portal` adapter/worker (`T021`–`T023`) can be built in parallel.

---

## Parallel Example: User Story 1

```bash
# Write all US1 failing tests in parallel first:
T015: src/modules/integrations/domain/__tests__/external-patient-sync.port.test.ts
T016: src/modules/integrations/infrastructure/adapters/__tests__/mdidiet-patient-sync.adapter.test.ts
T017: src/modules/integrations/application/__tests__/patient-external-sync.service.test.ts
T018: c:\wamp64\www\MdiDiet\src\app\api\integrations\nutrishift\customers\route.test.ts

# Implement MdiDiet endpoint & Portal adapter in parallel:
T019 -> T020 (MdiDiet use case + POST /api/integrations/nutrishift/customers)
T021 -> T022 (Portal MdiDietPatientSyncAdapter + PatientExternalSyncService)
```

---

## Implementation Strategy

### MVP First (User Story 1 Only)

1. Complete Phase 1 (Setup: `T001`–`T005`) and Phase 2 (Foundational: `T006`–`T014`).
2. Complete Phase 3 (US1: `T015`–`T026`) — automatic patient creation sync across all Portal entry points into `MdiDiet`.
3. **STOP and VALIDATE**: Run tests in both repos and verify live primary patient creation end-to-end.

### Incremental Delivery

1. Add Phase 4 (US2: `T027`–`T031`) — linked family member isolation + profile edit sync (`patient.updated`).
2. Add Phase 5 (US3: `T032`–`T035`) — multi-target test coverage, staff manual retry action, and historical backfill script.
3. Finish Phase 6 (`T036`–`T039`) — regression tests, dual-repo quality gates, and quickstart E2E validation.
