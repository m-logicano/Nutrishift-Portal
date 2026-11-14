# Tasks: Dynamic Service Reports & InBody Assessment Integration

**Input**: Design documents from `specs/054-service-reports-inbody/`
**Prerequisites**: `plan.md` (required), `spec.md` (required), `research.md`, `data-model.md`, `contracts/`, `quickstart.md`

**Tests**: Co-located Vitest unit and integration tests are included per Constitution Principle VII (`engineering-principles.md §6`) and plan verification requirements.

**Organization**: Tasks are grouped by user story (`US0` P0 prerequisite, `US1`–`US3` P1 MVP, `US4` P2 extensibility) so each increment can be implemented, reviewed, and independently verified.

## Format: `[ID] [P?] [Story] Description`

- **[P]**: Can run in parallel (different files, no dependencies on incomplete tasks in the same step)
- **[Story]**: User story label (`US0`..`US4`) omitted in Setup, Foundational, and Polish phases
- Exact project-relative file paths are included in every task description

---

## Phase 1: Setup (Configuration & Localization)

**Purpose**: Externalize all diagnostic limits, capture enums, RBAC permissions, and bilingual UI strings before creating domain or UI modules (zero hardcoded constants rule).

- [X] T001 [P] Define diagnostics, InBody capture, and shared upload token configuration constants (AI model name, timeouts, retry backoff `1s/4s`, allowed image/PDF MIME types, H30 BIA formula defaults, sync retry policy, shared `uploadTokens`: 32-byte entropy, TTL, maxUploads `5`, IP rate limits) in `src/config/diagnostics.ts`
- [X] T002 [P] Register RBAC permissions for service report creation, AI extraction retry, report verification, amendment, sync retry, and patient InBody ledger viewing in `src/config/permissions.ts`
- [X] T003 [P] Add Arabic diagnostic, service report, capture method (`app_ai_ocr`, `hardware_lcd_derived`, `manual_full`), sync status, and error taxonomy copy in `src/copy/diagnostics.ar.ts`
- [X] T004 [P] Add English diagnostic, service report, capture method, sync status, and error taxonomy copy in `src/copy/diagnostics.en.ts`

---

## Phase 2: Foundational (Database Schema, Shared AI Extractor, Domain Ports & Registries)

**Purpose**: Establish shared infrastructure required across all user stories — MariaDB tables, strict domain ports, shared Zod + `@google/genai` structured extractor, formula registry, and adapter/template registries.

**CRITICAL**: No user story phase (`US0`–`US4`) should begin application wiring until Foundational tasks complete (only `US0` UI decomposition may run in parallel once routes design is settled).

- [X] T005 Create MariaDB migration `src/server/db/migrations/033-create-service-reports-tables.sql` (numbered `033` after existing `032-comm-idempotency-and-telegram-links.sql` and registered in `src/server/db/seed-platform-defaults.ts`) defining `service_reports` and `patient_inbody_assessments`
- [X] T006 Update Drizzle/SQL schema definitions and exported TypeScript row helpers for `service_reports` and `patient_inbody_assessments` in `src/server/db/schema.ts` (depends on T005)
- [X] T007 [P] Implement core service report domain types and status enums (`registered | awaiting_document | preliminary | extraction_failed | final | amended | cancelled`, billing source, capture method, sync target status) matching `contracts/service-report.contract.ts` in `src/modules/service-reports/domain/service-report.types.ts`
- [X] T008 [P] Implement `IServiceReportTemplate`, semantic scalar types (`integer | decimal | percentage | ratio | string | enum | date`), `DocumentCategory` derived strictly from `STORAGE_CONFIG.CATEGORIES`, and capture field metadata types matching `contracts/service-report-template.contract.ts` in `src/modules/service-reports/domain/service-report-template.types.ts`
- [X] T009 [P] Implement typed discriminated `SyncRule` union (`{ targetId: 'inbody_assessments' | 'erpnext_vital_signs', enabled, fieldMapping }` keyed strictly to target schemas — zero `Record<string, string>`) matching `contracts/sync-adapter.contract.ts` in `src/modules/service-reports/domain/sync-rule.types.ts`
- [X] T010 [P] Implement `ISyncAdapter`, `SyncExecutionContext`, and `SyncTargetOutcome` port interfaces matching `contracts/sync-adapter.contract.ts` in `src/modules/service-reports/domain/sync-adapter.port.ts`
- [X] T011 [P] Implement `VerificationAudit`, field diff entry, and `ConflictError` types for optimistic locking (`version`) in `src/modules/service-reports/domain/verification-audit.types.ts`
- [X] T012 [P] Build dynamic extraction prompt generator deriving prompt instructions directly from Zod schema field metadata in `src/modules/ai/extraction-prompt.builder.ts`
- [X] T013 Implement shared `@google/genai` multimodal extractor using `createPartFromBase64`, native Zod 4 `z.toJSONSchema()` for `responseJsonSchema`, bounded transient retries (`2` retries with `1s/4s` backoff on 5xx/timeout), fail-fast on HTTP `429` quota exhaustion (no immediate retry loop), explicit failure taxonomy (`domain | infrastructure | unexpected`), and `@sentry/nextjs` capture on infrastructure/unexpected errors matching `contracts/structured-extractor.contract.ts` in `src/modules/ai/structured-extractor.ts` (depends on T001, T012)
- [X] T014 Add unit tests covering Zod-to-JSON-Schema derivation, valid payload parsing, expected extraction failure serialization, bounded 2-retry exhaustion, HTTP 429 fail-fast (zero retry loop) + Sentry reporting, and unexpected schema mismatch handling in `src/modules/ai/structured-extractor.test.ts` (depends on T013)
- [X] T015 [P] Implement self-registering `FormulaRegistry` interface and lookup helper with fail-loud missing formula errors in `src/modules/service-reports/domain/formulas/formula-registry.ts`
- [X] T016 Implement InBody Dial H30 BIA body composition formulas (reusing BMI calculation from `src/modules/clinical/formulas.ts`, deriving BFM, FFM, and Katch-McArdle BMR from 4 LCD inputs: `weight_kg`, `pbf`, `smm_kg`, `visceral_fat_level`) and register them in `src/modules/service-reports/domain/formulas/body-composition.calc.ts` (depends on T001, T015)
- [X] T017 Add unit tests verifying H30 BIA formula outputs, rounding, missing input fail-loud guards, and unknown formula rejection in `src/modules/service-reports/domain/formulas/formula-registry.test.ts` (depends on T016)
- [X] T018 [P] Implement `SyncAdapterRegistry` singleton for Open/Closed adapter registration and fail-loud lookup by `ISyncAdapter.targetId` in `src/modules/service-reports/infrastructure/sync-adapter-registry.ts` (depends on T010)
- [X] T019 [P] Implement `ServiceReportTemplateRegistry` singleton for Open/Closed template lookup by `templateId` and `serviceCode` in `src/modules/service-reports/templates/template-registry.ts` (depends on T008)

**Checkpoint**: Foundational DB schema, AI extractor, domain ports, formula engine, and registries compile cleanly and pass foundational unit tests.

---

## Phase 3: User Story 0 — Decompose `PatientDetailsTabs` Monolith into Nested Routes (Priority: P0 Prerequisite)

**Goal**: Eliminate the monolithic client `PatientDetailsTabs.tsx` component and replace `?tab=` state with Server Layout + Next.js App Router nested sub-routes so patient sections stream independently without overfetching (Fix F-12 / Architecture Error #001 & Rule 9).

**Independent Test**: Navigating directly to `/admin/patients/[id]`, `/documents`, `/vitals`, `/invoices`, and `/audit` loads each route independently with active shell navigation and only queries that route's data slice.

- [X] T020 [P] [US0] Extract reusable appointments domain list widget (no `*Tab` naming) into `src/components/admin/patients/PatientAppointmentsList.tsx`
- [X] T021 [P] [US0] Extract reusable patient documents grid widget into `src/components/admin/patients/PatientDocumentsGrid.tsx`
- [X] T022 [P] [US0] Extract reusable patient vitals ledger table widget into `src/components/admin/patients/PatientVitalsTable.tsx`
- [X] T023 [P] [US0] Extract reusable patient invoices ledger widget into `src/components/admin/patients/PatientInvoicesList.tsx`
- [X] T024 [P] [US0] Extract reusable patient audit trail table widget into `src/components/admin/patients/PatientAuditLogTable.tsx`
- [X] T025 [US0] Create shared Server Layout `src/app/admin/patients/[id]/layout.tsx` fetching patient summary header once, preserving existing Patient Hero actions (including `TierOverrideDialog` and profile actions from current `page.tsx`), and rendering App Router `<Link>` navigation bar to sub-routes
- [X] T026 [P] [US0] Refactor `src/app/admin/patients/[id]/page.tsx` to stream only appointments slice and render `PatientAppointmentsList.tsx` (depends on T020, T025)
- [X] T027 [P] [US0] Create nested route `src/app/admin/patients/[id]/documents/page.tsx` fetching only documents slice and rendering `PatientDocumentsGrid.tsx` (depends on T021, T025)
- [X] T028 [P] [US0] Create nested route `src/app/admin/patients/[id]/vitals/page.tsx` fetching only vitals slice and rendering `PatientVitalsTable.tsx` (depends on T022, T025)
- [X] T029 [P] [US0] Create nested route `src/app/admin/patients/[id]/invoices/page.tsx` fetching only invoices slice and rendering `PatientInvoicesList.tsx` (depends on T023, T025)
- [X] T030 [P] [US0] Create nested route `src/app/admin/patients/[id]/audit/page.tsx` fetching only audit logs slice and rendering `PatientAuditLogTable.tsx` (depends on T024, T025)
- [X] T031 [US0] Delete legacy `src/components/admin/PatientDetailsTabs.tsx` and update any remaining callers or redirects using `?tab=` query parameters under `src/app/admin/patients/` (depends on T026–T030)
- [X] T032 [US0] Add nested route slice-isolation and layout navigation test in `src/app/admin/patients/[id]/__tests__/patient-routes.test.ts` (depends on T031)

**Checkpoint**: Patient profile routes work independently via App Router URLs; `PatientDetailsTabs.tsx` is completely removed.

---

## Phase 4: User Story 1 — Trigger & Capture `SRV-INBODY-BASIC` Across 3 Paths & 3 Billing Origins (Priority: P1 🎯 MVP)

**Goal**: Enable clinicians and billing workflows to create a service report for `SRV-INBODY-BASIC` from a standalone invoice, package entitlement (`PatientPackageEntitlement`), or direct clinical entry, and capture InBody Dial H30 results via App Guest Mode PNG/PDF AI OCR (`app_ai_ocr`), 4-Metric LCD quick-entry (`hardware_lcd_derived`), or full manual form (`manual_full`).

**Independent Test**: Trigger `SRV-INBODY-BASIC` from each of the 3 billing sources, submit an InBody image/PDF for AI extraction, submit 4 LCD numbers to compute derived BIA fields, and verify persisted `preliminary` / `extraction_failed` / `registered` records.

- [X] T033 [P] [US1] Define `inbody-h30-basic.template.ts` implementing `IServiceReportTemplate` for `SRV-INBODY-BASIC` (Zod schema for all InBody metrics, LCD quick-entry 4-metric schema + formula bindings, extraction prompt hints, typed `SyncRule` array for `inbody_assessments` and `erpnext_vital_signs`) in `src/modules/service-reports/templates/inbody-h30-basic.template.ts`
- [X] T034 [US1] Register `SRV-INBODY-BASIC` template in `src/modules/service-reports/templates/register-templates.ts` with boot-time invariant checks (depends on T019, T033)
- [X] T035 [P] [US1] Implement `ServiceReportRepository` (`create`, `findById`, `listQueue`, `updateExtractionResult`, `updateVerifiedWithOptimisticLock` executing `WHERE id = ? AND version = ?`, `updateSyncStatus`) using `executeQuery` and `formatMariaDbDateTime` in `src/modules/service-reports/infrastructure/service-report.repo.ts`
- [X] T036 [P] [US1] Implement `InBodyAssessmentRepository` (`upsertByServiceReportId` using idempotent key on `service_report_id UNIQUE`, `listByPatientId` ordered by measured timestamp DESC) in `src/modules/service-reports/infrastructure/inbody-assessment.repo.ts`
- [X] T037 [P] [US1] Implement `InBodyLedgerSyncAdapter` (`targetId: 'inbody_assessments'`) projecting verified report payload and `assessedAt` into `patient_inbody_assessments` idempotently in `src/modules/service-reports/infrastructure/sync-adapters/inbody-ledger.adapter.ts` (depends on T010, T036)
- [X] T038 [P] [US1] Implement `ErpNextVitalsSyncAdapter` (`targetId: 'erpnext_vital_signs'`) delegating typed vitals updates to existing `ICareGateway.recordQuickVitals` with idempotency key in `src/modules/service-reports/infrastructure/sync-adapters/erpnext-vitals.adapter.ts` (depends on T010)
- [X] T039 [US1] Register `InBodyLedgerSyncAdapter` and `ErpNextVitalsSyncAdapter` into `SyncAdapterRegistry` in `src/modules/service-reports/infrastructure/sync-adapters/register-adapters.ts` (depends on T018, T037, T038)
- [X] T040 [P] [US1] Implement ERPNext catalog verification & seed helper ensuring `SRV-INBODY-BASIC` links cleanly to `4130 - InBody Body Composition Analysis Fees` (`src/config/erpnext.ts`) in `src/modules/service-reports/templates/inbody-catalog.seed.ts` (depends on T033)
- [X] T041 [US1] Implement `CreateServiceReportService` validating patient, template resolution via `ServiceReportTemplateRegistry`, verifying paid `Sales Invoice` (Account `4130`) or verifying + deducting an active `PatientPackageEntitlement` session when `billingSource === 'package_entitlement'` (or `direct_clinical`), initial status (`registered` or `awaiting_document`), and `logAudit` in `src/modules/service-reports/application/create-service-report.service.ts` (depends on T034, T035, T040)
- [X] T042 [US1] Implement `ExtractServiceReportService` handling all 3 capture paths (`app_ai_ocr` via `structured-extractor.ts` recording `extraction_error_json` and `extraction_failed` status on expected/429 failure without corrupting draft data, `hardware_lcd_derived` loading patient `height_cm` from profile/latest vitals and executing `FormulaRegistry` to compute BFM/FFM/WHO BMI/BMR into `preliminary` state, and `manual_full` initializing `preliminary` payload) in `src/modules/service-reports/application/extract-service-report.service.ts` (depends on T013, T016, T035, T041)
- [X] T043 [US1] Implement authenticated + RBAC-checked Server Actions (`createServiceReportAction`, `uploadReportDocumentAndExtractAction`, `submitHardwareLcdMetricsAction`, `submitManualReportAction`) in `src/actions/service-reports.ts` (depends on T002, T041, T042)
- [X] T044 [P] [US1] Add unit tests for `inbody-h30-basic.template.ts` schema validation and `z.toJSONSchema()` JSON Schema output in `src/modules/service-reports/templates/__tests__/inbody-h30-basic.template.test.ts` (depends on T033)
- [X] T045 [US1] Add unit/integration tests for `CreateServiceReportService` (paid `Sales Invoice`, `PatientPackageEntitlement` verification & deduction, `direct_clinical`) and `ExtractServiceReportService` (AI success, AI expected/429 error -> `extraction_failed`, LCD derived math with patient `height_cm`, manual capture) in `src/modules/service-reports/application/__tests__/capture-service-report.test.ts` (depends on T041, T042)

**Checkpoint**: `SRV-INBODY-BASIC` reports can be triggered across all billing origins and captured via AI OCR, H30 LCD derived entry, or manual entry with fail-loud error handling.

---

## Phase 5: User Story 2 — Split-Screen Human Verification & Idempotent Multi-Target Profile Sync (Priority: P1 🎯 MVP)

**Goal**: Provide a split-screen clinical verification workspace separating governance approval (`verify-report.service.ts`) from downstream projection (`execute-profile-sync.service.ts`), enforcing optimistic locking (`version`), immutable `VerificationAudit` diffs, per-target `sync_status_json`, and isolated single-target retry.

**Independent Test**: Load a `preliminary` or `extraction_failed` report in `/admin/services/reports/[reportId]/review`, modify a value in the form alongside the document viewer, verify stale-version concurrency triggers `ConflictError`, approve to transition to `final`, confirm `patient_inbody_assessments` writes once, simulate one failing sync target, and retry only the failed target without re-writing succeeded targets.

- [X] T046 [US2] Implement `VerifyReportService` (governance only: validates submitted edits against `IServiceReportTemplate` Zod schema, resolves `assessedAt` defaulting to Cairo now or extracted test date, enforces optimistic lock `WHERE id = ? AND version = ?` throwing typed `ConflictError` on mismatch, generates immutable `VerificationAudit` field-by-field diff against `extracted_json`, transitions `'preliminary' | 'extraction_failed' -> 'final'` or `'final' -> 'amended'`, calls `logAudit`) in `src/modules/service-reports/application/verify-report.service.ts` (depends on T011, T034, T035)
- [X] T047 [US2] Implement `ExecuteProfileSyncService` (projection only: requires report status `'final'` or `'amended'`, computes per-target idempotency key `${reportId}:${targetId}:${version}`, executes all template `ISyncAdapter` targets recording per-target `sync_status_json` outcomes, and exposes `retryTarget(reportId, targetId)` skipping already-synced targets) in `src/modules/service-reports/application/execute-profile-sync.service.ts` (depends on T035, T039)
- [X] T048 [US2] Add `verifyAndSyncServiceReportAction`, `amendServiceReportAction`, and `retryServiceReportSyncTargetAction` (checking RBAC permissions from `src/config/permissions.ts`; `verify` commits before `executeProfileSync`, catches partial target failures into `sync_status_json` without rolling back clinical verification, and `amend` triggers idempotent re-sync) to `src/actions/service-reports.ts` (depends on T043, T046, T047)
- [X] T049 [US2] Build generic reusable split-screen component `src/components/diagnostics/DocumentExtractionReview.tsx` accepting localized labels/status copy props (so `055` injects `investigations.*.ts` cleanly alongside `054` `diagnostics.*.ts`), rendering PDF/image preview left pane and schema-driven editable right pane with AI vs edited diff indicators, `extraction_failed` retry/manual banner, optimistic `version` conflict alert, and per-target `sync_status_json` retry buttons (depends on T003, T004, T008)
- [X] T050 [US2] Create clinic report review route `src/app/admin/services/reports/[reportId]/review/page.tsx` fetching report, document preview URL, and template definition, and wiring `DocumentExtractionReview.tsx` + server actions (depends on T048, T049)
- [X] T051 [US2] Add unit/integration tests for `VerifyReportService` covering optimistic lock `ConflictError` on stale `version`, `VerificationAudit` diff recording, `'final'` -> `'amended'` flow, `assessedAt` propagation, and rejection of invalid edits in `src/modules/service-reports/application/__tests__/verify-report.service.test.ts` (depends on T046)
- [X] T052 [US2] Add unit/integration tests for `ExecuteProfileSyncService` covering duplicate `service_report_id` idempotency, partial target failure (`inbody_assessments: synced`, `erpnext_vital_signs: failed`), and single-target `retryTarget` skipping already-synced targets in `src/modules/service-reports/application/__tests__/execute-profile-sync.service.test.ts` (depends on T047)
- [X] T053 [US2] Add component interaction test for `DocumentExtractionReview.tsx` verifying conflict banner display, manual override after `extraction_failed`, and per-target retry trigger in `src/components/diagnostics/__tests__/DocumentExtractionReview.test.tsx` (depends on T049)
- [X] T054 [US2] Verify document attachment and audit log linkage when replacing/retaking a corrupt InBody screenshot on an existing `service_reports` row inside `src/modules/service-reports/application/extract-service-report.service.ts` (depends on T042, T046)
- [X] T055 [US2] Add integration test verifying capture -> verify -> sync end-to-end state machine invariants across `service_reports` and `patient_inbody_assessments` in `src/modules/service-reports/application/__tests__/inbody-e2e-lifecycle.test.ts` (depends on T051, T052)

**Checkpoint**: Split-screen review, optimistic lock conflict protection, audit diffs, and idempotent multi-target sync are complete and tested.

---

## Phase 6: User Story 3 — Patient Body Composition Ledger & Clinic Queue (Priority: P1 🎯 MVP)

**Goal**: Provide a dedicated `/admin/patients/[id]/inbody` sub-route under the refactored patient layout displaying longitudinal body composition trends (Δ Weight, SMM, PBF, Visceral Fat) and a clinic-wide `/admin/services/reports` work queue for pending/failed/verified reports.

**Independent Test**: After verifying two sequential `SRV-INBODY-BASIC` reports for a patient, open `/admin/patients/[id]/inbody` and confirm Δ metrics match the difference between visits; open `/admin/services/reports` and filter by `preliminary` / `extraction_failed`.

- [X] T056 [P] [US3] Build reusable `src/components/admin/patients/PatientInBodyTrendsCard.tsx` computing and displaying longitudinal delta indicators (Weight kg, SMM kg, PBF %, Visceral Fat Level) across verified `patient_inbody_assessments` records
- [X] T057 [US3] Create nested route `src/app/admin/patients/[id]/inbody/page.tsx` loading patient assessments via `InBodyAssessmentRepository`, rendering `PatientInBodyTrendsCard.tsx`, historical measurement table, and Quick Capture trigger (H30 LCD / Upload Image / Manual) (depends on T025, T036, T043, T056)
- [X] T058 [US3] Add the InBody route link to `src/app/admin/patients/[id]/layout.tsx` navigation bar using localized copy from `src/copy/diagnostics.{ar,en}.ts` (depends on T025, T057)
- [X] T059 [US3] Create clinic work queue route `src/app/admin/services/reports/page.tsx` listing service reports filterable by status (`registered | awaiting_document | preliminary | extraction_failed | final | amended | cancelled`) and capture method with direct links to `[reportId]/review` (depends on T035, T050)
- [X] T060 [P] [US3] Add unit tests for `PatientInBodyTrendsCard.tsx` delta computation (single assessment baseline, two+ assessments positive/negative Δ, nullable historical fields) in `src/components/admin/patients/__tests__/PatientInBodyTrendsCard.test.tsx` (depends on T056)
- [X] T061 [US3] Add integration test verifying RBAC authorization and slice queries on `/admin/patients/[id]/inbody` and `/admin/services/reports` in `src/app/admin/services/reports/__tests__/reports-views.test.ts` (depends on T057, T059)

**Checkpoint**: Complete `SRV-INBODY-BASIC` clinic workflow — queue, split-screen verification, idempotent profile sync, and patient longitudinal ledger — is operational and independently testable.

---

## Phase 7: User Story 4 — Open/Closed Service Template & Sync Adapter Extensibility (Priority: P2)

**Goal**: Prove new dynamic services (e.g., CGM Summary or Resting Metabolic Rate) and target adapters plug into `ServiceReportTemplateRegistry`, `FormulaRegistry`, and `SyncAdapterRegistry` with zero changes to core extraction, verification, sync, or split-screen review modules.

**Independent Test**: Register a mock second template and second sync adapter in an isolated extensibility test suite and verify full AI schema derivation, form rendering metadata, verification diffing, and target sync execute without touching core engine files.

- [X] T062 [P] [US4] Add startup registration guard helper ensuring every `syncRules[].targetId` declared on registered templates has a matching `ISyncAdapter` registered in `SyncAdapterRegistry` and every mapped field exists on `template.fields` (fail loud at registration) in `src/modules/service-reports/templates/register-templates.ts`
- [X] T063 [US4] Write Open/Closed extensibility test proving a second registered template (e.g., `SRV-RMR-TEST`) + synthetic `ISyncAdapter` + formula works end-to-end through extractor, verifier, and sync orchestrator with zero modifications to core modules in `src/modules/service-reports/templates/__tests__/extensibility.test.ts` (depends on T046, T047, T062)
- [X] T064 [US4] Audit `src/components/diagnostics/DocumentExtractionReview.tsx` and `src/modules/service-reports/` to confirm zero `SRV-INBODY-BASIC` string literals exist outside `inbody-h30-basic.template.ts`, `inbody-catalog.seed.ts`, `src/config/diagnostics.ts`, and `src/copy/diagnostics.*.ts` (depends on T049, T063)

**Checkpoint**: Platform extensibility invariant verified under automated tests.

---

## Phase 8: Polish & Cross-Cutting Concerns

**Purpose**: Final documentation, code quality audit (function length <= 20 lines, nesting <= 3, strict typing, no `any`), and full Verification Gate execution.

- [X] T065 [P] Review and complete concise JSDoc comments on all new classes, ports, registries, services, and components in `src/modules/ai/`, `src/modules/service-reports/`, `src/components/diagnostics/`, and `src/components/admin/patients/`
- [X] T066 [P] Verify clean compliance with project rules (`no any`, functions <= 20 lines, nesting depth <= 3, fail-loud error surfacing, MariaDB `formatMariaDbDateTime`) across all `054` modified files
- [X] T067 Validate all scenarios and commands documented in `specs/054-service-reports-inbody/quickstart.md` against the running build
- [X] T068 Run full Verification Gate (`pnpm lint && pnpm type-check && pnpm test && pnpm build`) and resolve any remaining failures

---

## Dependencies & Execution Order

### Phase Dependencies

- **Phase 1 (Setup)**: No dependencies — start immediately (`T001`–`T004` fully parallel).
- **Phase 2 (Foundational)**: Depends on Phase 1 (`T001`–`T004`). Blocks `US1`–`US4`.
- **Phase 3 (`US0` Prerequisite P0)**: May run in parallel with Phase 2 because it refactors existing `src/app/admin/patients/[id]/*` tabs without needing `032` tables, **and must complete before Phase 6 (`US3`)** adds `/admin/patients/[id]/inbody`.
- **Phase 4 (`US1` Capture)**: Depends on Phase 2.
- **Phase 5 (`US2` Verification & Sync)**: Depends on Phase 4.
- **Phase 6 (`US3` Ledger & Queue)**: Depends on Phase 3 (`US0` layout) and Phase 5 (`US2`).
- **Phase 7 (`US4` Extensibility)**: Depends on Phase 5.
- **Phase 8 (Polish)**: Depends on all desired phases complete.

### User Story Dependency Graph

```text
Phase 1 (Setup)
   ├──> Phase 2 (Foundational: DB 032 + AI Extractor + Ports + Registries)
   │       └──> Phase 4 (US1: Capture SRV-INBODY-BASIC)
   │               └──> Phase 5 (US2: Verify + Idempotent Sync + DocumentExtractionReview)
   │                       ├──> Phase 6 (US3: Patient InBody Ledger + Clinic Queue) <──┐
   │                       └──> Phase 7 (US4: Open/Closed Extensibility Proof)        │
   └──> Phase 3 (US0: P0 Decompose PatientDetailsTabs -> Nested Routes) ───────────────┘
```

### Parallel Opportunities

- **Setup**: `T001`, `T002`, `T003`, `T004` can execute in parallel.
- **Foundational**: Once `T005`–`T006` run, Domain types (`T007`–`T011`), AI Prompt/Extractor (`T012`–`T014`), Formula Registry (`T015`–`T017`), Sync Registry (`T018`), and Template Registry (`T019`) form independent parallel tracks — **and `US0` widget extractions (`T020`–`T024`) can proceed concurrently**.
- **US0**: All 5 widget extractions (`T020`–`T024`) in parallel, then all 5 App Router pages (`T026`–`T030`) in parallel after `T025`.
- **US1**: `T033`, `T035`, `T036` in parallel; `T037` and `T038` in parallel.

---

## Parallel Example: Foundational & US0 Kickoff

```text
# Track A (Setup -> Foundational Contracts):
T001 [P] src/config/diagnostics.ts
T007 [P] src/modules/service-reports/domain/service-report.types.ts
T010 [P] src/modules/service-reports/domain/sync-adapter.port.ts
T012 [P] src/modules/ai/extraction-prompt.builder.ts

# Track B (US0 Monolith Decomposition Widgets — completely independent files):
T020 [P] [US0] src/components/admin/patients/PatientAppointmentsList.tsx
T021 [P] [US0] src/components/admin/patients/PatientDocumentsGrid.tsx
T022 [P] [US0] src/components/admin/patients/PatientVitalsTable.tsx
T023 [P] [US0] src/components/admin/patients/PatientInvoicesList.tsx
T024 [P] [US0] src/components/admin/patients/PatientAuditLogTable.tsx
```

---

## Implementation Strategy

### MVP Scope (Phases 1–6: `Setup` + `Foundational` + `US0` + `US1` + `US2` + `US3`)

1. Complete Phase 1 & Phase 2 (`032` migration, shared AI extractor, ports, registries, BIA formulas).
2. Complete Phase 3 (`US0` refactor removing `PatientDetailsTabs.tsx` and establishing Server Layout + nested patient routes).
3. Deliver `US1` + `US2` + `US3` sequentially, validating checkpoints after each phase.
4. **Stop and Verify MVP**: Clinicians can trigger `SRV-INBODY-BASIC` from billing or clinical flow, capture via H30 AI screenshot OCR or 4 LCD numbers, verify in split-screen review with optimistic lock protection, sync idempotently to patient InBody ledger + ERPNext vitals, and view trends on `/admin/patients/[id]/inbody`.

### Incremental Post-MVP & Cross-Feature Hand-Off

1. Complete Phase 7 (`US4`) to guarantee zero coupling before adding future service templates.
2. Feature `055-investigations-management` consumes `src/modules/ai/structured-extractor.ts`, `src/components/diagnostics/DocumentExtractionReview.tsx`, and the refactored `src/app/admin/patients/[id]/layout.tsx` delivered in Phases 2, 3, and 5.

---

## Notes

- All timestamps persisted via `src/server/db/` MUST use `formatMariaDbDateTime` (Cairo timezone `YYYY-MM-DD HH:mm:ss`).
- Never suppress AI extraction failures with fallback defaults; persist `extraction_error_json` and transition to `'extraction_failed'` so clinicians retain the full manual recovery path.
- Never place `'service_report'` mutations in GET handlers or combine `VerifyReportService` governance with `ExecuteProfileSyncService` side-effect retries.
