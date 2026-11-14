# Tasks: Clinical Investigations Management & Scoped Patient Upload Portal

**Input**: Design documents from `specs/055-investigations-management/`
**Prerequisites**: `plan.md` (required), `spec.md` (required), `research.md`, `data-model.md`, `contracts/`, `quickstart.md`
**Cross-Feature Foundation (`054-service-reports-inbody`)**: Reuses `src/modules/ai/structured-extractor.ts`, `src/modules/ai/extraction-prompt.builder.ts`, `src/components/diagnostics/DocumentExtractionReview.tsx`, and the decomposed `src/app/admin/patients/[id]/layout.tsx` delivered by `specs/054-service-reports-inbody/tasks.md` (Phases 2, 3, and 5).

**Tests**: Co-located Vitest unit, security, and integration tests are included per Constitution Principle VII (`engineering-principles.md §6`) and plan requirements.

**Organization**: Tasks are grouped by user story in priority order (`US1`, `US2`, `US3`, `US5` all `P1`; `US4` `P2`) so each clinical capability can be implemented and independently verified.

## Format: `[ID] [P?] [Story] Description`

- **[P]**: Can run in parallel (different files, no dependencies on incomplete tasks in the same step)
- **[Story]**: User story label (`US1`..`US5`) omitted in Setup, Foundational, and Polish phases
- Exact project-relative file paths are included in every task description

---

## Phase 1: Setup (Configuration, Permissions & Localization)

**Purpose**: Externalize all investigation order settings, catalog defaults, upload security bounds, RBAC permissions, and bilingual Arabic/English copy (zero hardcoded constants rule).

- [ ] T001 [P] Define investigation order & biomarker configuration constants (order prefix `'INV'`, clinical critical analyte cutoffs e.g. HbA1c/glucose/potassium, trend chart bounds; reading shared upload-token bounds from `src/config/diagnostics.ts`) in `src/config/investigations.ts`
- [ ] T002 [P] Register RBAC permissions for ordering investigations, uploading ad-hoc external results, verifying/amending results, retroactive order linking, and issuing patient upload tokens in `src/config/permissions.ts`
- [ ] T003 [P] Add Arabic clinical investigations copy (`laboratory`, `imaging`, `other` labels, urgency levels, panel titles, status badges, `normal | low | high | critical` flag text, ad-hoc external badges, `/upload/[token]` portal copy) in `src/copy/investigations.ar.ts`
- [ ] T004 [P] Add English clinical investigations copy matching `src/copy/investigations.ar.ts` in `src/copy/investigations.en.ts`

---

## Phase 2: Foundational (Database Schema, Discriminated Domain Types, Flag Evaluator, Catalog & Repositories)

**Purpose**: Establish MariaDB schema (`033`), domain enums & discriminated unions across `laboratory | imaging | other`, `IInvestigationAlertSink` port/registry, pure `abnormal-flag-evaluator`, catalog & panel registries, and the parameterized SQL repository.

**CRITICAL**: No user story work begins until Foundational tasks complete. UI components consuming `DocumentExtractionReview.tsx` and `/admin/patients/[id]/layout.tsx` also require `054-service-reports-inbody` Phases 2, 3, and 5.

- [ ] T005 Create MariaDB migration `src/server/db/migrations/033-create-investigations-tables.sql` strictly matching `specs/055-investigations-management/data-model.md §3`: `investigation_orders` (`id VARCHAR(36) PK`, `order_number VARCHAR(32) NOT NULL UNIQUE`, `patient_id VARCHAR(64) NOT NULL`, `practitioner_id VARCHAR(64) NOT NULL`, `appointment_id VARCHAR(64) NULL`, `panel_id VARCHAR(64) NULL`, `urgency ENUM('routine','urgent','stat') NOT NULL DEFAULT 'routine'`, `clinical_notes TEXT NULL`, `status ENUM('ordered','awaiting_document','document_uploaded','in_review','completed','cancelled') NOT NULL DEFAULT 'ordered'`, `version INT NOT NULL DEFAULT 1`, `created_by VARCHAR(128) NOT NULL`, Cairo `DATETIME`), `investigation_order_items` (`id VARCHAR(36) PK`, `order_id VARCHAR(36) NOT NULL FK -> investigation_orders(id) ON DELETE CASCADE`, `catalog_code VARCHAR(64) NOT NULL`, `test_name_en VARCHAR(128) NOT NULL`, `test_name_ar VARCHAR(128) NOT NULL`, `domain ENUM('laboratory','imaging','other') NOT NULL`, `status ENUM('pending','uploaded','verified','cancelled') NOT NULL DEFAULT 'pending'`), `investigation_results` (`id VARCHAR(36) PK`, `order_id VARCHAR(36) NULL`, `patient_id VARCHAR(64) NOT NULL`, `domain ENUM('laboratory','imaging','other') NOT NULL`, `entry_origin ENUM('clinic_order','ad_hoc_external') NOT NULL`, `billing_status ENUM('billed','unbilled','waived','retroactively_billed') NOT NULL DEFAULT 'unbilled'`, `linked_invoice_id VARCHAR(64) NULL`, `status ENUM('awaiting_document','preliminary','extraction_failed','final','amended','cancelled') NOT NULL DEFAULT 'awaiting_document'`, `version INT NOT NULL DEFAULT 1`, `document_ids_json JSON NOT NULL`, `performing_center VARCHAR(128) NULL`, `report_date DATE NULL`, `extracted_payload_json/verified_payload_json/verification_audit_json/extraction_error_json JSON NULL`, `abnormal_count INT NOT NULL DEFAULT 0`, `critical_count INT NOT NULL DEFAULT 0`, `created_by VARCHAR(128) NOT NULL`, Cairo `DATETIME`), and `investigation_observations` (`id VARCHAR(36) PK`, `result_id VARCHAR(36) NOT NULL FK -> investigation_results(id) ON DELETE CASCADE`, `patient_id VARCHAR(64) NOT NULL`, `analyte_code VARCHAR(64) NOT NULL`, `analyte_name VARCHAR(128) NOT NULL`, `numeric_value DECIMAL(12,4) NULL`, `text_value VARCHAR(255) NULL`, `unit VARCHAR(32) NULL`, `ref_low/ref_high DECIMAL(12,4) NULL`, `ref_range_text VARCHAR(128) NULL`, `flag ENUM('normal','low','high','critical') NOT NULL DEFAULT 'normal'`, `observed_at DATE NOT NULL`, composite index `idx_obs_trend (patient_id, analyte_code, observed_at DESC)`)
- [ ] T006 Update Drizzle/SQL table definitions and typed row exports for all 4 `investigation_*` tables in `src/server/db/schema.ts` (depends on T005)
- [ ] T007 [P] Define investigation enums and status union types (`laboratory | imaging | other`, urgency, order status, `clinic_order | ad_hoc_external`, billing status, result status, observation flag) in `src/modules/investigations/domain/investigation.enums.ts`
- [ ] T008 [P] Define order, order item, and panel request types matching `contracts/investigation-order.contract.ts` in `src/modules/investigations/domain/investigation-order.types.ts` (depends on T007)
- [ ] T009 [P] Define discriminated result payload types (`laboratory` analyte rows, `imaging` study impressions, `other` clinical findings), `VerificationAudit`, and optimistic `ConflictError` types matching `contracts/investigation-result.contract.ts` in `src/modules/investigations/domain/investigation-result.types.ts` (depends on T007)
- [ ] T010 [P] Define `IInvestigationAlertSink` port interface and alert event payload types in `src/modules/investigations/domain/alert-sink.port.ts` (depends on T007)
- [ ] T011 Implement pure abnormal flag evaluator (`EvaluatedAnalyteObservation`: `{ flag: 'normal' | 'low' | 'high' | 'critical', refLow: number | null, refHigh: number | null }`) and `abnormal_count` / `critical_count` aggregator using `src/config/investigations.ts` critical cutoffs in `src/modules/investigations/domain/abnormal-flag-evaluator.ts` (depends on T009)
- [ ] T012 Add unit tests verifying numeric reference bounds (`refLow`, `refHigh`), critical cutoff thresholds, missing/null reference ranges, and text observations in `src/modules/investigations/domain/abnormal-flag-evaluator.test.ts` (depends on T011)
- [ ] T013 [P] Implement `InvestigationCatalogRegistry` supporting Zod-validated registration (`FR-002`) and Open/Closed lookup of test definitions and panel templates by `code` and `domain` in `src/modules/investigations/infrastructure/investigation-catalog.registry.ts` (depends on T008)
- [ ] T014 Populate default catalog items across `laboratory` (HbA1c, Fasting Glucose, Lipid markers, TSH/FT4, Ferritin, Vitamin D, CBC), `imaging` (Abdominal Ultrasound, DEXA, Chest X-Ray), and `other` (ECG, Spirometry) in `src/modules/investigations/templates/default-catalog.ts` (depends on T013)
- [ ] T015 Populate reusable clinical panels (`InvestigationPanelTemplate` bundles e.g. Metabolic Screening, Thyroid Panel, Anemia Workup) referencing `default-catalog.ts` codes in `src/modules/investigations/templates/default-panels.ts` (depends on T014)
- [ ] T016 [P] Implement `AlertSinkRegistry` singleton for Open/Closed registration of `IInvestigationAlertSink` implementations in `src/modules/investigations/infrastructure/alert-sink-registry.ts` (depends on T010)
- [ ] T017 Implement `InvestigationOrderRepository` managing parameterized SQL queries for orders, order items, results, optimistic lock updates (`WHERE id = ? AND version = ?`), transactional `investigation_observations` projection writes, `INV-YYYY-NNNN` generation, and `idx_obs_trend` queries via `executeQuery` and `formatMariaDbDateTime` in `src/modules/investigations/infrastructure/investigation-order.repo.ts` (depends on T006, T008, T009)

**Checkpoint**: Database schema `033`, domain contracts, flag evaluator, clinical catalog/panels, and SQL repository are tested and ready.

---

## Phase 3: User Story 1 — Order Single Tests or Multi-Test Clinical Panels (Priority: P1 🎯 MVP)

**Goal**: Enable clinicians to order individual diagnostic tests or multi-test panels across `laboratory`, `imaging`, and `other` domains with urgency levels (`routine | urgent | stat`), generating unique `INV-YYYY-NNNN` orders.

**Independent Test**: Submit a panel order (e.g., Metabolic Panel) and a single imaging order from `InvestigationOrderDialog.tsx`; verify atomic `investigation_orders` + expanded `investigation_order_items` persistence and visibility in `/admin/investigations`.

- [ ] T018 [US1] Implement `CreateInvestigationOrderService` validating catalog & panel codes via `InvestigationCatalogRegistry`, expanding panels into `investigation_order_items`, assigning unique `INV-YYYY-NNNN`, initializing awaiting `investigation_results` shells (`entryOrigin: 'clinic_order'`), and recording `logAudit` in `src/modules/investigations/application/create-investigation-order.service.ts` (depends on T015, T017)
- [ ] T019 [US1] Create authenticated + RBAC-checked Server Actions (`createInvestigationOrderAction`, `listInvestigationCatalogAction`) in `src/actions/investigations.ts` (depends on T002, T018)
- [ ] T020 [US1] Build reusable `src/components/diagnostics/InvestigationOrderDialog.tsx` supporting single-test picker, panel presets, domain filters (`laboratory | imaging | other`), urgency (`routine | urgent | stat`), and clinical notes (depends on T003, T004, T019)
- [ ] T021 [US1] Create clinic-wide investigations work queue `src/app/admin/investigations/page.tsx` displaying orders filterable by domain, urgency, and status (`ordered | awaiting_document | document_uploaded | in_review | completed | cancelled`), with order creation dialog trigger (depends on T017, T020)
- [ ] T022 [US1] Add unit/integration tests for `CreateInvestigationOrderService` verifying panel expansion, mixed-domain ordering, unique `INV-YYYY-NNNN` numbering, and fail-loud rejection of unknown catalog codes in `src/modules/investigations/application/__tests__/create-investigation-order.service.test.ts` (depends on T018)

**Checkpoint**: Single and multi-panel clinic investigation orders can be created, audited, and listed in `/admin/investigations`.

---

## Phase 4: User Story 2 — Ad-Hoc External Result Upload & Retroactive Linkage Invariant (Priority: P1)

**Goal**: Support external Lab/Imaging/Other results brought in by patients **without creating fake clinic orders** (`orderId = null`, `entryOrigin = 'ad_hoc_external'`, `billingStatus = 'unbilled' | 'waived'`), while permitting optional retroactive linkage & billing against an order later (Fix F-13).

**Independent Test**: Upload an external blood test document without selecting an order; confirm `investigation_results.order_id IS NULL`, `entry_origin = 'ad_hoc_external'`, `billing_status = 'unbilled'`; then retroactively link it to an open order for the same patient and verify `billing_status = 'retroactively_billed'`.

- [ ] T023 [US2] Add explicit ad-hoc & retroactive linking repository operations (`createAdHocExternalResult` enforcing `order_id IS NULL` + `entry_origin = 'ad_hoc_external'`, `retroactivelyLinkOrder` checking matching `patient_id` and optimistic `WHERE id = ? AND version = ?`) to `src/modules/investigations/infrastructure/investigation-order.repo.ts` (depends on T017)
- [ ] T024 [US2] Implement `AttachInvestigationDocumentService` handling clinic order document attachments (`entryOrigin: 'clinic_order'`, advancing `investigation_orders.status` to `'document_uploaded'`) AND standalone external uploads (`orderId: null`, `entryOrigin: 'ad_hoc_external'`, `billingStatus: 'unbilled' | 'waived'`) plus `retroactivelyLinkOrder` governance in `src/modules/investigations/application/attach-investigation-document.service.ts` (depends on T023)
- [ ] T025 [US2] Add `attachInvestigationDocumentAction` (supporting both `clinic_order` and `ad_hoc_external`) and `retroactivelyLinkInvestigationOrderAction` (checking RBAC permissions) to `src/actions/investigations.ts` (depends on T019, T024)
- [ ] T026 [US2] Add ad-hoc external upload button and retroactive order-link action UI to `src/app/admin/investigations/page.tsx` clearly distinguishing `ad_hoc_external` (`unbilled | waived`) rows from `clinic_order` items (depends on T021, T025)
- [ ] T027 [US2] Add unit/integration tests for `AttachInvestigationDocumentService` verifying `order_id === null` on `ad_hoc_external`, rejection of mismatched patient on retroactive link, and `unbilled -> retroactively_billed` transition in `src/modules/investigations/application/__tests__/attach-investigation-document.service.test.ts` (depends on T024)

**Checkpoint**: External un-ordered results flow cleanly without synthetic orders and support auditable retroactive order/billing linkage.

---

## Phase 5: User Story 3 — AI Extraction, Split-Screen Verification & Abnormal Alerts (Priority: P1 🎯 MVP)

**Goal**: Reuse `054`'s shared Zod-driven `structured-extractor.ts` and `DocumentExtractionReview.tsx` to extract structured lab analytes or imaging/other findings, classify failures cleanly, enforce optimistic `version` locking + immutable `VerificationAudit`, transactionally persist `investigation_observations`, and notify clinicians via `IInvestigationAlertSink`.

**Independent Test**: Extract a lab PDF via AI, inspect analytes side-by-side in `/admin/investigations/results/[resultId]/review`, modify a borderline value, verify a stale version raises `ConflictError`, approve to `'final'`, verify `investigation_observations` rows are inserted transactionally with accurate `normal | low | high | critical` flags + parsed `refLow`/`refHigh`, and confirm `DoctorCockpitAlertSink` + Patient Overview / Doctor Shift Cockpit banners highlight active critical/abnormal alerts.

- [ ] T028 [US3] Implement `ExtractInvestigationAiService` defining discriminated Zod schemas for `laboratory | imaging | other` documents, invoking `054`'s `src/modules/ai/structured-extractor.ts`, and classifying expected/429 (Sentry + zero immediate retry) failures into `'extraction_failed'` (`extraction_error_json`) or success into `'preliminary'` in `src/modules/investigations/application/extract-investigation-ai.service.ts` (depends on T009, T024)
- [ ] T029 [US3] Implement `VerifyInvestigationResultService` validating edited payloads, computing `{ flag, refLow, refHigh }` via `abnormal-flag-evaluator.ts`, enforcing optimistic lock `WHERE id = ? AND version = ?` raising `ConflictError`, writing immutable `VerificationAudit` diff, and **transactionally** upserting `investigation_observations` rows (including `ref_low`, `ref_high`) + completing linked order status when all items are `'final' | 'amended'` in `src/modules/investigations/application/verify-investigation-result.service.ts` (depends on T011, T023, T028)
- [ ] T030 [P] [US3] Implement `DoctorCockpitAlertSink` (`sinkId: 'doctor_cockpit'`) formatting abnormal/critical alert notifications and dispatching through `src/modules/notifications/service.ts` (`sendNotification`) in `src/modules/investigations/infrastructure/doctor-cockpit-alert.sink.ts` (depends on T010)
- [ ] T031 [US3] Implement `DispatchInvestigationAlertsService` invoking all registered `IInvestigationAlertSink` adapters from `AlertSinkRegistry` (including `DoctorCockpitAlertSink`) when verified results have `abnormal_count > 0` or `critical_count > 0` in `src/modules/investigations/application/dispatch-investigation-alerts.service.ts` (depends on T016, T029, T030)
- [ ] T032 [US3] Add `extractInvestigationDocumentAction`, `verifyInvestigationResultAction`, and `amendInvestigationResultAction` (with RBAC guards) to `src/actions/investigations.ts` (depends on T025, T028, T029, T031)
- [ ] T033 [US3] Create clinic investigation review route `src/app/admin/investigations/results/[resultId]/review/page.tsx` loading result/optional-order context (supporting both clinic orders and `ad_hoc_external` results with `orderId = null`) and rendering `054`'s `src/components/diagnostics/DocumentExtractionReview.tsx` with injected `src/copy/investigations.*.ts` labels, domain-specific (`laboratory | imaging | other`) form fields, `[ref_low, ref_high]` flag indicators, and optimistic lock handling (depends on T032)
- [ ] T034 [P] [US3] Build reusable `src/components/diagnostics/PatientClinicalAlertsBanner.tsx` rendering unacknowledged critical/abnormal verified investigation alerts (`critical_count > 0` / `abnormal_count > 0`) with links to `/admin/investigations/results/[resultId]/review` (depends on T003, T004, T017)
- [ ] T035 [US3] Mount `PatientClinicalAlertsBanner.tsx` inside `src/app/admin/patients/[id]/layout.tsx` AND wire active practitioner critical/abnormal investigation count alert strip in `src/components/admin/LiveQueueBoard.tsx` / `src/components/admin/ShiftMetricsCockpit.tsx` (depends on T034)
- [ ] T036 [P] [US3] Add unit tests for `ExtractInvestigationAiService` verifying `laboratory`, `imaging`, and `other` Zod extraction, expected/429 `extraction_failed` persistence, and document replacement recovery in `src/modules/investigations/application/__tests__/extract-investigation-ai.service.test.ts` (depends on T028)
- [ ] T037 [P] [US3] Add integration tests for `VerifyInvestigationResultService` verifying transactional `investigation_observations` persistence (including `ref_low`, `ref_high`), `abnormal_count`/`critical_count` calculations, stale `version` `ConflictError`, and `'final' -> 'amended'` re-evaluation in `src/modules/investigations/application/__tests__/verify-investigation-result.service.test.ts` (depends on T029)
- [ ] T038 [US3] Add unit tests for `DispatchInvestigationAlertsService` confirming alerts fire on `abnormal_count > 0` or `critical_count > 0`, stay silent for all-`normal` reports, and isolate sink failures without corrupting verified data in `src/modules/investigations/application/__tests__/dispatch-investigation-alerts.service.test.ts` (depends on T031)

**Checkpoint**: Complete extraction, split-screen clinical verification, indexed biomarker observations, and abnormal/critical clinical alerting (backend + Patient Overview + Doctor Cockpit UI) work end-to-end.

---

## Phase 6: User Story 5 — Nested Patient Investigation Views & Biomarker Trends (Priority: P1)

**Goal**: Provide dedicated App Router nested routes `/admin/patients/[id]/investigations/labs`, `/imaging`, and `/other` inside `054`'s refactored `PatientProfileLayout` (zero `?tab=` coupling), plus `BiomarkerTrendChart.tsx` querying indexed `investigation_observations` (`idx_obs_trend`).

**Independent Test**: Verify multiple lab reports containing `HbA1c` across different `observed_at` dates, navigate to `/admin/patients/[id]/investigations/labs`, confirm trend chart plots chronologically with reference band, and verify `/imaging` and `/other` only query their respective domains.

- [ ] T039 [P] [US5] Build reusable `src/components/diagnostics/BiomarkerTrendChart.tsx` plotting chronological `investigation_observations` points (`observed_at`, `numeric_value`), shaded `[ref_low, ref_high]` reference band, and `abnormal | critical` point highlights using copy from `src/copy/investigations.*.ts` (depends on T003, T004, T009)
- [ ] T040 [P] [US5] Create nested patient lab ledger & trends route `src/app/admin/patients/[id]/investigations/labs/page.tsx` loading `domain = 'laboratory'` results and indexed `idx_obs_trend` time-series observations, rendering `BiomarkerTrendChart.tsx` and verified analyte tables linking to `/admin/investigations/results/[resultId]/review` (depends on T017, T039)
- [ ] T041 [P] [US5] Create nested patient imaging studies route `src/app/admin/patients/[id]/investigations/imaging/page.tsx` loading `domain = 'imaging'` verified studies, radiologist impressions, and document preview links (depends on T017)
- [ ] T042 [P] [US5] Create nested patient other investigations route `src/app/admin/patients/[id]/investigations/other/page.tsx` loading `domain = 'other'` clinical assessments and attachments (depends on T017)
- [ ] T043 [US5] Update `src/app/admin/patients/[id]/layout.tsx` navigation links (created in `054` `US0`) to include `/investigations/labs`, `/investigations/imaging`, and `/investigations/other` (depends on T040–T042)
- [ ] T044 [P] [US5] Add integration tests verifying `idx_obs_trend (patient_id, analyte_code, observed_at DESC)` index usage / `< 20ms` 20-scan query budget (`SC-003`), trend retrieval ordering, and domain slice isolation in `src/modules/investigations/infrastructure/__tests__/investigation-queries.test.ts` (depends on T017)
- [ ] T045 [P] [US5] Add component tests for `BiomarkerTrendChart.tsx` verifying empty state, single datum, multi-date trend progression, and out-of-range critical markers in `src/components/diagnostics/__tests__/BiomarkerTrendChart.test.tsx` (depends on T039)

**Checkpoint**: Clinicians inspect longitudinal biomarker trends and domain-isolated investigation ledgers directly under patient nested routes.

---

## Phase 7: User Story 4 — Shared Scoped Patient Upload Portal (`/upload/[token]`) (Priority: P2)

**Goal**: Provide a secure, passwordless, single-purpose patient document upload link `/upload/[token]` serving BOTH `'service_report'` (`054`, e.g., InBody guest screenshots) and `'investigation_order'` (`055`, e.g., outside lab PDFs) via `IUploadTargetHandler`, SHA-256 hashed 32-byte CSPRNG tokens in Redis (`remainingUploads`, default `5`), IP rate limiting, magic-byte validation, HTTP `401/410` rejection, zero PII in URLs, and BullMQ WhatsApp delivery.

**Independent Test**: Issue an upload token for both a `service_report` and an `investigation_order`, confirm Redis holds only the SHA-256 digest (not raw token), upload valid multi-page PNG/PDF files up to `remainingUploads = 5` via `POST /upload/[token]/upload-action`, confirm atomic target attachment + extraction trigger, confirm exhausted/expired tokens return `410` and invalid tokens return `401`, and confirm mismatched MIME magic bytes or exceeded IP rate limit fail cleanly.

- [ ] T046 [P] [US4] Define scoped token types (`ScopedUploadTokenPayload`, `UploadTargetType: 'service_report' | 'investigation_order'`, `remainingUploads`, expiry/replay/rate-limit error contracts) matching `contracts/upload-token.contract.ts` in `src/modules/upload-tokens/domain/upload-token.types.ts`
- [ ] T047 [P] [US4] Define `IUploadTargetHandler` port interface (`targetType`, `onDocumentUploaded(targetId, patientId, documentId)`) matching `contracts/upload-token.contract.ts` in `src/modules/upload-tokens/domain/upload-target-handler.port.ts` (depends on T046)
- [ ] T048 [P] [US4] Implement `RedisUploadTokenRepository` storing SHA-256 digests of 32-byte tokens with Redis TTL, atomic decrement of `remainingUploads` via Lua/transaction, and IP sliding-window rate-limit counter reading shared bounds from `src/config/diagnostics.ts` in `src/modules/upload-tokens/infrastructure/redis-upload-token.repo.ts` (depends on T046)
- [ ] T049 [P] [US4] Implement `UploadTargetRegistry` mapping `UploadTargetType` keys to `IUploadTargetHandler` adapters with fail-loud lookup in `src/modules/upload-tokens/infrastructure/upload-target-registry.ts` (depends on T047)
- [ ] T050 [P] [US4] Implement and register `ServiceReportUploadHandler` (`targetType: 'service_report'`) executing `054`'s `ExtractServiceReportService` via `onDocumentUploaded` in `src/modules/upload-tokens/infrastructure/service-report-upload.handler.ts` (depends on T049)
- [ ] T051 [P] [US4] Implement and register `InvestigationUploadHandler` (`targetType: 'investigation_order'`) executing `AttachInvestigationDocumentService` + `ExtractInvestigationAiService` via `onDocumentUploaded` in `src/modules/upload-tokens/infrastructure/investigation-upload.handler.ts` (depends on T028, T049)
- [ ] T052 [US4] Implement `ScopedUploadTokenService` issuing 32-byte CSPRNG tokens (persisting only SHA-256 digest via `RedisUploadTokenRepository` with default `maxUploads: 5`), validating zero-PII link construction (`/upload/${rawToken}`), storing `displayFirstName` + `requestedItemsSummary` safely, and optionally dispatching WhatsApp links through `src/modules/notifications/service.ts` (`sendNotification`) in `src/modules/upload-tokens/application/scoped-upload-token.service.ts` (depends on T048, T049)
- [ ] T053 [US4] Implement `ProcessPatientUploadService` enforcing IP rate limit, token hash lookup (`401` invalid / `410` expired or `remainingUploads <= 0`), file size cap and MIME magic-byte signature validation (`detectMimeTypeFromBuffer`), `uploadDocumentService` (`isPrivate: true`), atomic `remainingUploads` decrement, target handler `onDocumentUploaded` dispatch, and `logAudit` in `src/modules/upload-tokens/application/process-patient-upload.service.ts` (depends on T050, T051, T052)
- [ ] T054 [US4] Implement POST handler `src/app/upload/[token]/upload-action/route.ts` parsing multipart form upload strictly through `ProcessPatientUploadService` and returning structured `200`, `400` (bad file/MIME), `401` (invalid token), `410` (expired/exhausted), or `429` (rate-limited) HTTP statuses (depends on T053)
- [ ] T055 [US4] Build passwordless mobile-first patient upload page `src/app/upload/[token]/page.tsx` validating token read-only via `validateToken` (zero GET mutations; renders clean 401/410 state when invalid/expired/exhausted), displaying only `displayFirstName` + `requestedItemsSummary` + bilingual upload instructions from `src/copy/investigations.{ar,en}.ts`, and posting to `upload-action/route.ts` (depends on T054)
- [ ] T056 [US4] Add `issueUploadPortalTokenAction` (RBAC-protected, supporting both `'service_report'` and `'investigation_order'`) in `src/actions/investigations.ts` (depends on T032, T052)
- [ ] T057 [US4] Add comprehensive security & integration test suite in `src/modules/upload-tokens/application/__tests__/upload-portal-security.test.ts` verifying SHA-256 hashing (no plaintext token persisted), `401` on invalid token, `410` on expired or exhausted `remainingUploads` (`maxUploads: 5`), IP rate limit (`429`), spoofed MIME/magic-byte rejection, zero PII leakage on GET, and dispatch to both `'service_report'` (`054`) and `'investigation_order'` (`055`) handlers (depends on T054, T055)

**Checkpoint**: Passwordless WhatsApp upload portal safely serves both `054` service reports and `055` investigation orders with hardened security guarantees.

---

## Phase 8: Polish & Cross-Cutting Concerns

**Purpose**: Final documentation, code quality enforcement, quickstart end-to-end validation, and full Verification Gate execution.

- [ ] T058 [P] Review and complete concise JSDoc comments across all new classes, ports, registries, services, and components in `src/modules/investigations/`, `src/modules/upload-tokens/`, `src/components/diagnostics/`, and `src/app/upload/`
- [ ] T059 [P] Audit all `055` modules for rule compliance (`no any`, functions <= 20 lines, nesting <= 3, fail-loud error handling, zero hardcoded strings/limits, MariaDB Cairo `formatMariaDbDateTime`)
- [ ] T060 Validate all scenarios and commands documented in `specs/055-investigations-management/quickstart.md`
- [ ] T061 Run full Verification Gate (`pnpm lint && pnpm type-check && pnpm test && pnpm build`) and resolve any remaining issues

---

## Dependencies & Execution Order

### Phase Dependencies

- **Prerequisites from `054-service-reports-inbody`**:
  - `src/config/diagnostics.ts` (`054` Phase 1 `T001`) -> shared `uploadTokens` bounds consumed by `055` Phase 7 (`T048`, `T053`).
  - `src/modules/ai/structured-extractor.ts` (`054` Phase 2 `T013`) -> required before `055` Phase 5 (`T028`).
  - `src/components/diagnostics/DocumentExtractionReview.tsx` (`054` Phase 5 `T049`) -> required before `055` Phase 5 (`T033`).
  - `src/app/admin/patients/[id]/layout.tsx` (`054` Phase 3 `US0`) -> required before `055` Phase 5 (`T035`) & Phase 6 (`T043`).
  - `ExtractServiceReportService` (`054` Phase 4 `T042`) -> required before `055` Phase 7 (`T050`).
- **Phase 1 (Setup)**: Start immediately (`T001`–`T004` parallel).
- **Phase 2 (Foundational)**: Depends on Phase 1. Blocks `US1`–`US5`.
- **Phase 3 (`US1` Ordering)**: Depends on Phase 2.
- **Phase 4 (`US2` Ad-Hoc External)**: Depends on Phase 3 (`T019`, `T021`) & Foundational (`T017`).
- **Phase 5 (`US3` AI Extraction, Verification & Alerts)**: Depends on Phase 4 (`T024`, `T025`) + `054` AI Extractor, `DocumentExtractionReview`, & `US0` layout.
- **Phase 6 (`US5` Patient Nested Views & Trends)**: Depends on Phase 5 (`T039`–`T042` only need Phase 2 `T017` + `054` `US0` layout and can begin earlier in parallel).
- **Phase 7 (`US4` Upload Portal)**: Depends on `054` (`ExtractServiceReportService`, `T001`) and `055` Phase 5 (`T028`, `T032`).
- **Phase 8 (Polish)**: Depends on all phases complete.

### User Story Dependency Graph

```text
Phase 1 (Setup)
   └──> Phase 2 (Foundational: DB 033 + Discriminated Types + Flag Evaluator + Catalog + Repo)
           ├──> Phase 3 (US1: Single/Panel Orders INV-YYYY-NNNN)
           │       └──> Phase 4 (US2: Ad-Hoc External orderId=null + Retroactive Link)
           │               └──> Phase 5 (US3: AI Extract + Verify + Observations + Alert Sinks & Banners) <── [054 AI & Review UI]
           │                       └──> Phase 7 (US4: /upload/[token] Shared Portal) <── [054 ExtractServiceReport]
           └──> Phase 6 (US5: Nested /investigations/{labs,imaging,other} + BiomarkerTrendChart) <── [054 US0 Layout]
```

### Parallel Opportunities

- **Setup**: `T001`, `T002`, `T003`, `T004` fully parallel.
- **Foundational**: Enums/Types/Port (`T007`, `T008`, `T009`, `T010`), `InvestigationCatalogRegistry` (`T013`), and `AlertSinkRegistry` (`T016`) run in parallel once DB migration `T005` finishes.
- **US3**: `DoctorCockpitAlertSink` (`T030`), `PatientClinicalAlertsBanner.tsx` (`T034`), and co-located test suites (`T036`, `T037`) run in parallel alongside review UI work (`T033`).
- **US5**: All 3 nested domain pages (`T040` labs, `T041` imaging, `T042` other) + `BiomarkerTrendChart.tsx` (`T039`) build cleanly in parallel.
- **US4**: `upload-token.types.ts` (`T046`), `upload-target-handler.port.ts` (`T047`), `redis-upload-token.repo.ts` (`T048`), `upload-target-registry.ts` (`T049`), and both target handlers (`T050`, `T051`) execute as parallel preparation tracks before wiring `ScopedUploadTokenService` (`T052`).

---

## Parallel Example: Patient Nested Routes (`US5`) & Upload Token Core (`US4`)

```text
# US5 Parallel Nested Views (separate route files, zero shared state):
T039 [P] [US5] src/components/diagnostics/BiomarkerTrendChart.tsx
T041 [P] [US5] src/app/admin/patients/[id]/investigations/imaging/page.tsx
T042 [P] [US5] src/app/admin/patients/[id]/investigations/other/page.tsx

# US4 Parallel Upload Portal Core:
T046 [P] [US4] src/modules/upload-tokens/domain/upload-token.types.ts
T048 [P] [US4] src/modules/upload-tokens/infrastructure/redis-upload-token.repo.ts
T049 [P] [US4] src/modules/upload-tokens/infrastructure/upload-target-registry.ts
```

---

## Implementation Strategy

### MVP Scope (Phases 1–6: `Setup` + `Foundational` + `US1` + `US2` + `US3` + `US5`)

1. Complete Setup + Foundational (`033` schema, clinical catalog/panels, `abnormal-flag-evaluator`, parameterized SQL repository).
2. Deliver `US1` (Clinic Orders + Panels) -> `US2` (Ad-Hoc External `orderId = null` Invariant + Retroactive Billing Link) -> `US3` (AI Extraction, Split-Screen Verification, Observations Projection, Abnormal/Critical Clinical Alerts + UI Banners) -> `US5` (Patient Nested `/labs`, `/imaging`, `/other` Views + Longitudinal Biomarker Trends).
3. **Stop and Verify MVP**: Clinicians have full diagnostic ordering, ad-hoc ingestion, verified results, abnormal alerts + banners, and longitudinal patient biomarker charts without external patient upload links.

### Incremental Delivery (`US4` Upload Portal)

1. Deliver Phase 7 (`US4`) to unlock zero-login WhatsApp `/upload/[token]` collection for both `054` InBody screenshots and `055` external lab/imaging reports.
2. Execute Phase 8 (`T058`–`T061`) culminating in the full Verification Gate.

---

## Notes

- All MariaDB timestamps MUST use `formatMariaDbDateTime` (Cairo timezone `YYYY-MM-DD HH:mm:ss`).
- `ad_hoc_external` results MUST keep `order_id IS NULL` unless explicitly linked afterward via `retroactivelyLinkInvestigationOrderAction`; never fabricate dummy clinic orders.
- `/upload/[token]` `GET` handlers (`page.tsx`) MUST remain read-only; mutations and token decrement (`remainingUploads`) occur strictly in `POST upload-action/route.ts` with SHA-256 digest lookup, IP rate limiting, and file magic-byte verification.
