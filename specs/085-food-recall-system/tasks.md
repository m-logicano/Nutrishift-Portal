# Tasks: Multi-Scope Food Recall System

**Feature**: `085-food-recall-system`  
**Input**: Design documents from `/specs/085-food-recall-system/`  
**Prerequisites**: `spec.md`, `plan.md`, `research.md`, `data-model.md`, `contracts/`, `quickstart.md`  

---

## Phase 1: Setup & Foundational (Domain Schemas, Config & Localization)

**Purpose**: Core types, Zod schemas, database migration, and centralized bilingual copy required across all user stories.

- [X] T001 [P] Create domain types and Zod schemas in `src/modules/assessments/domain/food-recall.types.ts` (`FoodRecallScopeSchema`, `UnifiedFoodRecallAnalysisSchema`, `PinnedFoodRecallSnapshotSchema`, `MacroTotalsSchema`, `ChronoMetricsSchema`, `DayRecallSchema`)
- [X] T002 [P] Create unit tests for food recall domain schemas in `src/modules/assessments/domain/__tests__/food-recall.types.test.ts`
- [X] T003 [P] Create centralized configuration in `src/config/food-recall.ts` (meal slots, scope labels, macro targets, defect categories, chrono thresholds including `nocturnalHourCutoff: 20`)
- [X] T004 [P] Create Arabic copy dictionary in `src/copy/food-recall.ar.ts` (table headers, filters, modal titles, defect categories, swap labels)
- [X] T005 [P] Create English copy dictionary in `src/copy/food-recall.en.ts` (matching keys with Arabic dictionary)
- [X] T006 Extend `AssessmentTypeSchema` enum in `src/modules/assessments/domain/assessment.types.ts` with `'food_recall'`
- [X] T007 Create database migration in `src/server/db/migrations/038-food-recall-extensions.sql` (extend `assessment_type` enum to include `'food_recall'`, add `recall_scope VARCHAR(16) DEFAULT NULL` column and index `idx_patient_assessments_recall_scope` on `patient_assessments`)
- [X] T007b [P] Add ERPNext custom field provisioning definition in `src/server/erpnext/migrations/provision-pinned-food-recall-field.ts` for `custom_pinned_food_recall_json` on `Patient` DocType

**Checkpoint**: Foundational types, schemas, config, copy, and database migration ready.

---

## Phase 2: User Story 1 — Ingestion of Multi-Scope Recalls via Dynamic Adapter (Priority: P1) 🎯 MVP

**Goal**: Ingest food recall submissions from external/internal forms, sanitize malformed JSON, and map via DB-driven questionnaire mapping.

### Tests for User Story 1
- [X] T008 [P] [US1] Create unit tests for JSON sanitization service in `src/modules/assessments/application/__tests__/sanitize-recall-json.service.test.ts` (UTF-8 byte normalization, missing array commas repair, control char stripping, loud failure on invalid input)
- [X] T009 [P] [US1] Create unit tests for schema adapter in `src/modules/assessments/infrastructure/adapters/__tests__/food-recall-schema.adapter.test.ts` (mapping flat Q&A to structured N-day recall)

### Implementation for User Story 1
- [X] T010 [US1] Implement resilient JSON sanitization service in `src/modules/assessments/application/sanitize-recall-json.service.ts`
- [X] T011 [US1] Implement `FoodRecallSchemaAdapter` in `src/modules/assessments/infrastructure/adapters/food-recall-schema.adapter.ts` reading `assessment_forms.form_schema_json` (mapping flat Q&A to structured N-day recall, dynamically aggregating `clinicalDataQuality.missingPortionItems` and `missingTimestampsDays`)
- [X] T012 [US1] Register `FoodRecallSchemaAdapter` under `'food_recall_v1'` in `src/config/forms/registry.ts`
- [X] T013 [US1] Extend ingestion pipeline in `src/modules/assessments/application/ingest-assessment.action.ts` to handle `'food_recall'` type, invoke sanitization, and populate `recall_scope` column

**Checkpoint**: Food recall webhook payloads ingest cleanly into `patient_assessments` with validated `sections_json`.

---

## Phase 3: User Story 2 — Longitudinal Recalls Ledger & Filtering (Priority: P1) 🎯 MVP

**Goal**: Filterable, sortable table of submitted recalls within the patient profile's Assessments section.

### Tests for User Story 2
- [X] T014 [P] [US2] Create unit tests for recalls view in `src/components/admin/patients/recalls/__tests__/PatientFoodRecallsView.test.tsx` (filtering by scope, status, date range, and empty states)

### Implementation for User Story 2
- [X] T015 [P] [US2] Create filter toolbar component in `src/components/admin/patients/recalls/PatientFoodRecallFiltersToolbar.tsx` (scope dropdown, status dropdown, date range, search)
- [X] T016 [US2] Create recalls table view in `src/components/admin/patients/recalls/PatientFoodRecallsView.tsx` (date range, scope badge, status badge, calories, macro split, actions)
- [X] T017 [US2] Update `src/components/admin/patients/assessments/PatientAssessmentsToolbar.tsx` to include `'food_recall'` in assessment type filter options
- [X] T018 [US2] Update `src/views/admin/patients/PatientProfileWorkspace.tsx` to render `PatientFoodRecallsView` when `assessment_type === 'food_recall'` is active in assessments section

**Checkpoint**: Recalls ledger table renders and filters dynamically in the patient profile.

---

## Phase 4: User Story 3 — Pinned Food Recall in Medical Dossier (Priority: P1) 🎯 MVP

**Goal**: Pinned recall card in the Medical Data dossier tab and Server Action for pinning/unpinning approved recalls.

### Tests for User Story 3
- [X] T019 [P] [US3] Create unit tests for pinning Server Action in `src/modules/assessments/application/__tests__/pin-patient-food-recall.action.test.ts` (verifying approved status requirement, optimistic locking version check, ERPNext snapshot write)
- [X] T020 [P] [US3] Create unit tests for pinned card component in `src/components/admin/patients/__tests__/PatientPinnedFoodRecallCard.test.tsx`

### Implementation for User Story 3
- [X] T021 [US3] Implement Server Actions `pinPatientFoodRecallAction` and `unpinPatientFoodRecallAction` in `src/modules/assessments/application/pin-patient-food-recall.action.ts`
- [X] T022 [P] [US3] Implement pin action button & confirmation dialog in `src/components/admin/patients/recalls/PatientFoodRecallPinAction.tsx`
- [X] T023 [US3] Implement pinned recall card in `src/components/admin/patients/PatientPinnedFoodRecallCard.tsx` (scope, date range, macro progress bar, top defects, unpin button)
- [X] T024 [US3] Update `src/lib/patients/patient-profile-sections.service.ts` to include `custom_pinned_food_recall_json` in the patient dossier query
- [X] T025 [US3] Mount `PatientPinnedFoodRecallCard` in `src/components/admin/patients/PatientFullDossierCards.tsx` under `activeSubTab === 'medical'`

**Checkpoint**: Clinician can approve and pin a recall; pinned snapshot renders immediately in the Medical Dossier.

---

## Phase 5: User Story 4 — Clinical Document Modal & Print View (Priority: P2)

**Goal**: Comprehensive printable clinical report modal showing itemized meal logs, macro calculations, defects, and swaps.

### Tests for User Story 4
- [X] T026 [P] [US4] Create unit tests for document modal in `src/components/admin/patients/recalls/__tests__/PatientFoodRecallDocumentModal.test.tsx`

### Implementation for User Story 4
- [X] T027 [US4] Implement clinical document modal in `src/components/admin/patients/recalls/PatientFoodRecallDocumentModal.tsx` (expandable daily meal cards, macro breakdown, chrono-nutrition indicators, defects list, swaps, and `@media print` styles)
- [X] T028 [US4] Wire document modal trigger (`📄` button) in `PatientFoodRecallsView.tsx`

**Checkpoint**: Clinicians can view full meal breakdowns and print high-fidelity clinical reports.

---

## Phase 6: Polish & Verification Gate

**Purpose**: Cross-cutting verification, linter/type check validation, and documentation synchronization.

- [X] T029 Update copy strings and section headers in `src/copy/patient-profile.ar.ts` and `src/copy/patient-profile.en.ts`
- [X] T030 Execute end-to-end quickstart validation scenarios from `specs/085-food-recall-system/quickstart.md`
- [X] T031 Run full quality verification gate: `pnpm lint && pnpm type-check && pnpm test && pnpm build`

---

## Dependencies & Execution Order

### Phase Dependencies
- **Phase 1 (Foundational)**: No dependencies. Can start immediately.
- **Phase 2 (US1 - Ingestion)**: Depends on Phase 1 completion.
- **Phase 3 (US2 - Recalls View)**: Depends on Phase 1 & Phase 2 completion.
- **Phase 4 (US3 - Pinned Dossier)**: Depends on Phase 1 & Phase 3 completion (requires approved recalls from Phase 3).
- **Phase 5 (US4 - Document Modal)**: Depends on Phase 1 & Phase 3 completion.
- **Phase 6 (Polish & Verification)**: Depends on all prior phases.

### Parallel Opportunities
- T001, T002, T003, T004, T005 in Phase 1 can execute in parallel.
- T008, T009 in Phase 2 can execute in parallel.
- T014, T015 in Phase 3 can execute in parallel.
- T019, T020 in Phase 4 can execute in parallel.
- Phase 4 (US3) and Phase 5 (US4) can proceed in parallel once Phase 3 is completed.
