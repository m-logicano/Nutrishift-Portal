---

description: "Actionable, dependency-ordered tasks for 093-clinical-investigations (Clinical Labs & Investigations Platform)"
---

# Tasks: Clinical Labs & Investigations Platform

**Input**: Design documents from `/specs/093-clinical-investigations/`  
**Prerequisites**: `spec.md`, `plan.md`, `research.md`, `data-model.md`, `contracts/*.contract.ts`, `quickstart.md`

**Confirmed Scope Invariants**:
- 100% external commercial laboratories & imaging centers (no `Sample Collection` or clinic lab bench invoicing)
- Results remain clinician-facing with on-demand bilingual PDF export (patients interact only via printable requisitions, zero-PII `/upload/[token]`, and exported PDFs)
- Google Gemini standardized dynamically via `src/modules/ai/` + `src/modules/workflows/`
- Zero hardcoding, zero backward-compatibility shims, fail-loud validation (`unit_mismatch` / `unevaluated` / `ConflictError`)

---

## Phase 1: Setup & Shared Configuration

**Purpose**: Establish centralized configuration, RBAC permission keys, bilingual localization, MariaDB schema definitions, and migration `047`.

- [X] T001 Extend RBAC permission definitions and role grant defaults with `clinical:investigations:read`, `clinical:investigations:order`, `clinical:investigations:ingest`, `clinical:investigations:verify`, `clinical:investigations:amend`, `clinical:investigations:catalog_manage`, and `clinical:investigations:export` in `src/config/permissions.ts`
- [X] T002 Create structural investigation bounds, cache tags, duplicate hash rules, and route/API URL builders (zero hardcoded test lists or model strings) in `src/config/investigations.ts`
- [X] T003 [P] Create complete bilingual clinical UI copy, status labels, evaluation warnings, and print text in `src/copy/investigations.ar.ts`, `src/copy/investigations.en.ts`, and `src/copy/investigations.ts`
- [X] T004 Add Zod entities and schema metadata for investigation tables and AI extraction profiles in `src/server/db/schema.ts`
- [X] T005 Create and execute MariaDB migration `src/server/db/migrations/047-create-investigations-tables.sql` defining all 13 normalized tables (`investigation_categories`, `investigation_catalog_items`, `investigation_analyte_definitions`, `investigation_reference_ranges`, `investigation_aliases`, `investigation_panel_templates`, `investigation_panel_items`, `ai_extraction_profiles`, `investigation_orders`, `investigation_order_items`, `investigation_results`, `investigation_result_documents`, `investigation_observations` indexed by `(tenant_id, patient_id, analyte_code, observed_at DESC)`)

**Checkpoint**: Database tables, permissions, config, and copy ready.

---

## Phase 2: Foundational Core & Shared Engines (Blocking Prerequisites)

**Purpose**: Core domain rules, AI/Workflow/Upload Token foundations, and live Marely HMS provisioning required before all user stories.

- [X] T006 Create and execute idempotent Marely HMS field provisioning script `scripts/erpnext/setup-investigations-fields.ts` adding `custom_portal_result_id` and `custom_performing_center` on `Lab Test` and `Clinical Procedure` (validated against live DocType audit; zero `Lab Test Template Category` queries)
- [X] T007 [P] Author investigation domain enums, aggregate types, verification diff primitives (`ConflictError`), and port interfaces (`catalog.repo.port.ts`, `order.repo.port.ts`, `result.repo.port.ts`, `ehr.port.ts`, `alert-sink.port.ts`) in `src/modules/investigations/domain/`
- [X] T008 [P] Write TDD unit tests first (`src/modules/investigations/domain/__tests__/unit-converter.test.ts`), then implement exact deterministic unit compatibility & stoichiometric conversion engine in `src/modules/investigations/domain/unit-converter.ts`
- [X] T009 [P] Write TDD unit tests first (`src/modules/investigations/domain/__tests__/abnormal-flag-evaluator.test.ts`), then implement `src/modules/investigations/domain/abnormal-flag-evaluator.ts` enforcing qualitative evaluation, safe range parsing (no `eval`), demographic age/sex matching, critical panic thresholds, fail-loud `unit_mismatch` / `unevaluated` states, and lab-printed flag discrepancy indicators
- [X] T010 [P] Write TDD unit tests first (`src/modules/investigations/domain/__tests__/catalog-matcher.test.ts`), then implement `src/modules/investigations/domain/catalog-matcher.ts` (container heading stripping, compound vs profile expansion, exact slug priority, short-token collision guard, DB alias lookup, and explicit `ambiguous` candidate surfacing)
- [X] T011 Extend `src/modules/ai/` with `src/modules/ai/extraction-profile.repo.ts`, dynamic multi-panel schema prompt support in `src/modules/ai/extraction-prompt.builder.ts`, and parameterized `AIExtractionProfile` lookup in `src/modules/ai/structured-extractor.ts` (retaining full compatibility for existing `service-reports` tests) + unit tests in `src/modules/ai/structured-extractor.test.ts`
- [X] T012 Implement reusable zero-PII `src/modules/upload-tokens/` (`domain/upload-token.types.ts`, `domain/upload-target-handler.port.ts`, `infrastructure/redis-upload-token.repo.ts`, `infrastructure/upload-target-registry.ts`, `application/scoped-upload-token.service.ts`, `application/process-patient-upload.service.ts`) + tests in `src/modules/upload-tokens/__tests__/scoped-upload-token.test.ts`

**Checkpoint**: Foundational domain calculators, Gemini extraction profiles, and Redis upload tokens verified green.

---

## Phase 3: User Story 1 — Dynamic Catalog, Multilingual Aliases & Custom Clinical Order Panels (Priority: P1)

**Goal**: Enable runtime creation/editing of laboratory, imaging, and other tests, compound sub-analytes, demographic reference ranges, multilingual aliases, and clinic-global / practitioner-personal panels without code deploys.

**Independent Test**: Add a new compound test with 2 analytes, demographic bounds, an Arabic/English alias, and a practitioner-scoped panel via catalog services/UI and verify immediate availability.

- [X] T013 [P] [US1] Implement `src/modules/investigations/infrastructure/repositories/investigation-catalog.repo.ts` (full CRUD & search across categories, catalog items, analytes, ranges, aliases, and global/personal panels) + repository tests
- [X] T014 [US1] Implement and execute idempotent catalog seeder `src/modules/investigations/infrastructure/seeders/seed-investigations-from-hms.ts` reading live Marely HMS `Lab Test Template` (`lab_test_group`), `Clinical Procedure Template`, and curated `erpnext_hms_seeders/data/` metadata + default clinical panels and AI extraction profiles
- [X] T015 [US1] Implement `src/modules/investigations/application/catalog-admin.service.ts` enforcing validation, alias normalization, and popularity tracking
- [X] T016 [US1] Add catalog mutation Server Actions (`upsertCatalogItemAction`, `upsertPanelTemplateAction`, `promoteAliasAction`) in `src/actions/investigations.ts` and GET lookup Route Handler in `src/app/api/admin/investigations/catalog/route.ts`
- [X] T017 [US1] Build `/admin/investigations/catalog` route (`src/app/admin/investigations/catalog/page.tsx`, `views/InvestigationCatalogManagerView.tsx`, and reusable catalog/panel form dialogs in `src/components/admin/investigations/`)
- [X] T018 [US1] Add application tests for dynamic catalog CRUD, alias promotion, and practitioner-scoped panels in `src/modules/investigations/application/__tests__/catalog-admin.test.ts`

**Checkpoint**: Dynamic catalog & panel administration fully functional without static arrays.

---

## Phase 4: User Story 2 — External Order Dispatch, Printable Requisition & Zero-PII Patient Upload Portal (Priority: P1)

**Goal**: Allow clinicians to order single tests or multi-domain panels, print/export bilingual requisitions with prep instructions and upload QR codes, and dispatch secure upload links orchestrated via `src/modules/workflows/`.

**Independent Test**: Order a multi-domain panel with upload link dispatch enabled, export printable requisition, open `/upload/[token]` unauthenticated, verify zero PII exposure, upload a PDF, and confirm expired/reused/rate-limited tokens fail loudly.

- [X] T019 [P] [US2] Implement `src/modules/investigations/infrastructure/repositories/investigation-order.repo.ts` (`INV-YYYY-NNNN` sequence, multi-domain items, optimistic `version` transitions)
- [X] T020 [US2] Implement `src/modules/investigations/application/create-order.use-case.ts` (expands panels/items, aggregates bilingual prep instructions, emits `investigations.order_created` domain event via `publishDomainEvent`)
- [X] T021 [US2] Register `investigation_order` handler in `src/modules/investigations/infrastructure/upload-target-handler.ts`, implement `src/modules/investigations/application/workflow-actions.ts` (`mint_upload_link` action + triggers, importing ONLY from `src/modules/workflows/domain/contracts`), and wire into `src/lib/bootstrap/register-workflow-actions.ts`
- [X] T022 [US2] Add `createInvestigationOrderAction`, `cancelInvestigationOrderAction`, and `dispatchOrderUploadLinkAction` in `src/actions/investigations.ts`
- [X] T023 [P] [US2] Build zero-PII public upload portal (`src/app/upload/[token]/page.tsx`, `src/app/upload/[token]/components/ScopedPatientUploadForm.tsx`, `src/app/api/upload/[token]/route.ts`) matching Nutrishift light theme (`#1C3B2B` / `#C59B48`), magic-byte sniffing, SHA-256 duplicate protection, IP rate limit, and workflow webhook resumption
- [X] T024 [US2] Build order detail & printable requisition screen (`src/app/admin/investigations/orders/[orderId]/page.tsx`, `views/OrderDetailAndRequisitionView.tsx`, `src/components/admin/investigations/OrderRequisitionPrintDialog.tsx` with `qrcode.react` & `@media print`)
- [X] T025 [US2] Add unit & integration tests for order creation, workflow link minting, and scoped upload portal validation in `src/modules/investigations/application/__tests__/create-order.test.ts`

**Checkpoint**: External ordering, printable requisitions, and secure patient upload portal verified end-to-end.

---

## Phase 5: User Story 3 & User Story 4 — Multi-Page Gemini Extraction, Ad-Hoc Ingestion & Linkage Invariants (Priority: P1)

**Goal**: Support direct ad-hoc external result uploads (`orderId = null`), SHA-256 duplicate rejection, retroactive linkage to open clinic orders, and automated workflow-driven Gemini extraction + deterministic catalog normalization & flag evaluation.

**Independent Test**: Upload an external PDF directly (ad-hoc) and via an order; run extraction across multi-panel labs (`mmol/L` conversion, `unit_mismatch`, container header stripping, ambiguous match) and unreadable scan (`extraction_failed`); test retroactive order linking.

- [X] T026 [P] [US3] Implement `src/modules/investigations/infrastructure/repositories/investigation-result.repo.ts` (result aggregate, `investigation_result_documents` with `sha256` duplicate guard, optimistic locking `WHERE id = ? AND tenant_id = ? AND version = ?`)
- [X] T027 [US4] Implement `src/modules/investigations/application/ingest-documents.use-case.ts` (handles both `clinic_order` and `ad_hoc_external` with `orderId = null`, computes SHA-256 content hashes, uploads private files via `uploadDocumentService`, transitions statuses, emits `investigations.document_uploaded`)
- [X] T028 [US4] Implement `src/modules/investigations/application/link-adhoc-to-order.use-case.ts` and expose `linkAdHocResultToOrderAction` in `src/actions/investigations.ts`
- [X] T029 [US3] Implement `src/modules/investigations/application/extract-investigation.use-case.ts` (resolves `AIExtractionProfile`, runs `structuredExtractor`, invokes `catalog-matcher.ts` + `abnormal-flag-evaluator.ts`, sets `preliminary` or `extraction_failed`, triggers workflow events) and register `extract_document` + `normalize_and_evaluate` workflow actions in `workflow-actions.ts`
- [X] T030 [US3] Add `ingestInvestigationDocumentsAction` / `reExtractInvestigationResultAction` in `src/actions/investigations.ts`, build clinic triage queue (`src/app/admin/investigations/layout.tsx`, `src/app/admin/investigations/page.tsx`, `views/InvestigationsQueueView.tsx`), and add navigation item in `src/components/admin/AdminSidebar.tsx`
- [X] T031 [US3] Add integration tests covering ad-hoc ingestion invariants, duplicate SHA-256 rejection, retroactive linking, and Gemini multi-panel extraction failure taxonomy in `src/modules/investigations/application/__tests__/ingest-and-extract.test.ts`

**Checkpoint**: Ad-hoc and ordered document ingestion + automated Gemini extraction & triage queue operational.

---

## Phase 6: User Story 5 — Split-Screen Clinician Verification, Concurrency Guard, EHR Sync & Critical Alerts (Priority: P1)

**Goal**: Provide a split-screen document verification UI with optimistic locking, immutable diff audits, one-click alias promotion, normalized observation persistence, idempotent Marely HMS EHR sync, critical cockpit alerts, and `ClinicalActionEvaluator` feedback.

**Independent Test**: Verify a `preliminary` result with edited fields and critical values from Tab 1 (`version 1 -> 2`), confirm stale Tab 2 throws `ConflictError`, verify `investigation_observations` rows, critical alert surfacing, and idempotent Marely HMS `Lab Test` creation.

- [X] T032 [P] [US5] Implement `src/modules/investigations/infrastructure/repositories/investigation-observations.repo.ts` (transactional sync on verification + indexed `(tenant_id, patient_id, analyte_code, observed_at DESC)` queries)
- [X] T033 [P] [US5] Implement `src/modules/investigations/infrastructure/erpnext-investigation.gateway.ts` (idempotent `Lab Test` & `Clinical Procedure` sync keyed by `custom_portal_result_id` with zero `Sample Collection`) and `src/modules/investigations/infrastructure/alert-sink-registry.ts` (Doctor Cockpit + Patient Banner critical alert sinks)
- [X] T034 [US5] Implement `src/modules/investigations/application/verify-result.use-case.ts` (optimistic `expectedVersion` guard, immutable `VerificationAudit` diff snapshot, re-evaluation, observation normalization, event emission) and bind `sync_erpnext_ehr`, `dispatch_critical_alert`, and `evaluate_clinical_actions` (`src/modules/clinical-actions/`) in `workflow-actions.ts`
- [X] T035 [US5] Add `verifyInvestigationResultAction`, `amendInvestigationResultAction`, and `retryEhrSyncAction` in `src/actions/investigations.ts`
- [X] T036 [US5] Build split-screen verification workspace (`src/app/admin/investigations/results/[resultId]/review/page.tsx`, `views/ResultSplitScreenReviewView.tsx`, `src/components/admin/investigations/InvestigationResultReviewEditor.tsx`) displaying private zoomable document viewer beside editable analyte/imaging fields, confidence indicators, `unit_mismatch`/ambiguity resolvers, one-click alias promotion, and conflict alert handling
- [X] T037 [US5] Wire critical investigation alert strip into `src/components/admin/ShiftMetricsCockpit.tsx` / `LiveQueueBoard.tsx` and patient dossier alert header
- [X] T038 [US5] Add tests verifying `ConflictError` on stale version, immutable audit diffs, normalized observation sync, and Marely HMS EHR gateway idempotency in `src/modules/investigations/application/__tests__/verify-result.test.ts`

**Checkpoint**: Full governance, verification, clinical alerting, and Marely HMS synchronization complete.

---

## Phase 7: User Story 6 — Single-Patient Investigation Dossier, Longitudinal Biomarker Trends & On-Demand PDF Export (Priority: P1)

**Goal**: Integrate Investigations cleanly inside `PatientProfileWorkspace` (`?section=investigations`), deliver chronological biomarker trend matrices/charts from `investigation_observations`, and enable on-demand bilingual PDF export of clinician-approved reports only.

**Independent Test**: Load `/admin/patients/[id]?section=investigations`, verify HTTP GET section warming with zero Server Action POST loops or SSE disconnects, inspect longitudinal biomarker trends, and export an approved clinical report excluding unverified drafts.

- [X] T039 [P] [US6] Implement pure read query services `src/modules/investigations/application/biomarker-trends.service.ts` and `src/modules/investigations/application/export-clinical-report.service.ts` (zero `'use server'`; strictly filters `status IN ('final', 'amended')`)
- [X] T040 [US6] Create HTTP `GET` Route Handlers (`src/app/api/admin/investigations/trends/route.ts`, `src/app/api/admin/investigations/patients/[patientId]/summary/route.ts`), add `'investigations'` to `PATIENT_PROFILE_SECTIONS` in `src/config/patient-profile.ts`, hydrate in `src/lib/patients/patient-profile-sections.service.ts` (`Promise.allSettled`), and wire into `src/views/admin/patients/PatientProfileWorkspace.tsx` (`useSyncExternalStore` for persisted view mode toggles)
- [X] T041 [US6] Build patient dossier components in `src/components/admin/investigations/` (`PatientInvestigationsSection.tsx`, `BiomarkerTrendsMatrixAndChart.tsx`, `ImagingAndOtherReportsList.tsx`, `OrderInvestigationsDialog.tsx`, `ClinicalInvestigationPrintDialog.tsx` using `@media print` bilingual report export)
- [X] T042 [US6] Verify `/portal/*` exposes zero raw investigation analytics or unverified results, and add tests for longitudinal trend SQL queries and export filtering in `src/modules/investigations/application/__tests__/biomarker-trends-export.test.ts`

**Checkpoint**: Longitudinal biomarker tracking and on-demand bilingual PDF exports integrated into unified patient dossier.

---

## Phase 8: Polish, Boundary Audits & Production Verification Gate

**Purpose**: Cross-cutting hardening, Dependency Cruiser boundary verification, visual/localization QA, and full automated build/test validation.

- [X] T043 Audit all new dialogs, forms, and `/upload/[token]` UI for AR (RTL) / EN (LTR) completeness, `react-hook-form` + `zodResolver` + `formatZodError` usage, and light clinical design tokens (`#1C3B2B` / `#C59B48`)
- [X] T044 Run `pnpm lint:boundaries` and verify zero Dependency Cruiser violations introduced in `investigations`, `upload-tokens`, `ai`, `workflows`, or `app`
- [X] T045 Run full verification gate (`pnpm lint && pnpm type-check && pnpm test && pnpm build`) and resolve any diagnostics until 100% passing
- [X] T046 Execute end-to-end validation scenarios in `specs/093-clinical-investigations/quickstart.md` and record final walkthrough summary

---

## Dependencies & Execution Order

1. **Phase 1 (Setup)** → **Phase 2 (Foundational)** must complete before any User Story begins.
2. **US1 (Dynamic Catalog)** unlocks catalog lookup for US2 ordering, US3 matching, and US5 review.
3. **US2 (External Orders & Upload Portal)** + **US3/US4 (Ingestion & Gemini Extraction)** build on Phase 2 and US1 and can parallelize across UI/portal (`T023`) and backend extraction (`T029`).
4. **US5 (Split-Screen Verification & Sync)** consumes results produced in US3/US4.
5. **US6 (Dossier Trends & PDF Export)** consumes verified `investigation_observations` from US5 and orders from US2.
6. **Phase 8 (Polish & Verification Gate)** executes after all User Stories are complete.
