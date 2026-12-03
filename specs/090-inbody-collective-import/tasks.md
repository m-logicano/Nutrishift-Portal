# Tasks: Dynamic Multi-Device Body Composition & Collective InBody File Import

**Input**: Design documents from `specs/090-inbody-collective-import/`  
**Prerequisites**: `plan.md`, `spec.md`, `research.md`, `data-model.md`, `contracts/`, `quickstart.md`

Organization: Tasks are grouped by foundational infrastructure and user stories to enable independent implementation and testing.

## Format: `[ID] [P?] [Story] Description`
- **[P]**: Can run in parallel (different files, no dependencies)
- **[Story]**: Mapped to user story (US1, US2, US3, US4)

---

## Phase 1: Setup & Configuration

- [X] T001 Add H40 constants, service codes (`SRV-INBODY-H40`), template IDs (`tpl-inbody-h40-basic`), and metric bounds to `src/config/diagnostics.ts`
- [X] T002 [P] Add Arabic and English localized strings for capture modal, CSV dropzone, filter buttons, duplicate badges, and review slider to `src/copy/diagnostics.ar.ts` and `src/copy/diagnostics.en.ts`
- [X] T003 [P] Add Arabic and English localized strings for pinned InBody dossier card and trends comparison to `src/copy/patient-profile.ar.ts` and `src/copy/patient-profile.en.ts`

---

## Phase 2: Foundational (Blocking Prerequisites)

- [X] T004 Update `src/server/db/schema.ts` to add `'device_file_import'` to `capture_method` ENUM on `patient_inbody_assessments` and `service_reports`, and add columns: `device_model`, `external_scan_id` (UNIQUE), `extended_metrics_json`, `is_pinned`, `pinned_at`, `pinned_by`
- [X] T005 [P] Update `src/modules/service-reports/domain/service-report.types.ts` to add `'device_file_import'` to `InBodyCaptureMethodSchema`, and extend `PatientInBodyAssessmentRecord` with `isPinned`, `pinnedAt`, `pinnedBy`, `deviceModel`, `externalScanId`, `extendedMetricsJson`
- [X] T006 [P] Update `src/modules/service-reports/domain/sync-rule.types.ts` to extend `InBodyAssessmentSyncPayload` with optional `deviceModel`, `externalScanId`, `extendedMetricsJson`
- [X] T007 Implement repository methods in `src/modules/service-reports/infrastructure/inbody-assessment.repo.ts`: `checkExistingScanOwnership()`, `batchUpsertAssessments()`, `setPinnedAssessment()`, `clearPinnedAssessment()`, `getPinnedAssessment()`, and update `mapRowToAssessment()`
- [X] T008 [P] Update `src/modules/service-reports/infrastructure/sync-adapters/inbody-ledger.adapter.ts` with backward-compatible default parameters for existing OCR/LCD capture paths
- [X] T009 Write repository unit tests in `src/modules/service-reports/infrastructure/__tests__/inbody-assessment.repo.test.ts` and verify all pass

---

## Phase 3: User Story 1 - Collective CSV Ingestion & Deduplication (Priority: P1)

**Goal**: Parse collective daily InBody CSV files, detect device models, parse timestamps, and lock already-imported scans (Option A) via a dedicated Route Handler.

- [X] T010 [US1] Create domain types in `src/modules/service-reports/domain/body-composition-device.types.ts` and concrete H30 spec in `src/modules/service-reports/domain/specs/inbody-h30.spec.ts`
- [X] T011 [US1] Create concrete H40 spec in `src/modules/service-reports/domain/specs/inbody-h40.spec.ts` mapping `Soft Lean Mass`, `Leg Muscle Level`, and segmental flags
- [X] T012 [US1] Implement `BodyCompositionDeviceRegistry` in `src/modules/service-reports/infrastructure/device-registry/body-composition-device.registry.ts`
- [X] T013 [US1] Write unit tests for device registry in `src/modules/service-reports/infrastructure/device-registry/__tests__/body-composition-device.registry.test.ts`
- [X] T014 [US1] Implement `InBodyCollectiveCsvParser` in `src/modules/service-reports/infrastructure/parsers/inbody-collective-csv.parser.ts` (delimiter normalization, device detection, date string conversion to ISO, deterministic `external_scan_id`)
- [X] T015 [US1] Write unit tests for CSV parser in `src/modules/service-reports/infrastructure/parsers/__tests__/inbody-collective-csv.parser.test.ts` using sample data from `InBody-20261122.csv`
- [X] T016 [US1] Implement Route Handler `src/app/api/admin/inbody/parse-csv/route.ts` adhering to Rule 15, querying `checkExistingScanOwnership()` and returning badged candidate scans
- [X] T017 [US1] Write automated tests for Route Handler in `src/app/api/admin/inbody/parse-csv/__tests__/route.test.ts` verifying Option A duplicate locking

---

## Phase 4: User Story 2 - Multi-Record Review Carousel & Batch Ingestion (Priority: P1)

**Goal**: Provide interactive candidate selection, multi-scan review slider/tabs, and transactional batch import Server Action with isolated ERPNext vital signs sync.

- [X] T018 [US2] Implement Server Action `batchImportPatientInBodyAction` in `src/actions/inbody-capture.ts` (validating scans, creating `ServiceReport` records, writing assessments to MariaDB, and isolating ERPNext Vital Signs sync)
- [X] T019 [US2] Write unit tests for batch import in `src/actions/__tests__/inbody-capture.action.test.ts`
- [X] T020 [US2] Create candidate selection table `src/components/admin/patients/inbody/PatientInBodyCandidateGrid.tsx` with filter buttons (`Last 1`, `Last 5`, `All`), status badges, and disabled duplicate checkboxes
- [X] T021 [US2] Create multi-record review carousel `src/components/admin/patients/inbody/PatientInBodyReviewSlider.tsx` with scan tabs, editable metric fields (pre-filling patient height), and delete button
- [X] T022 [US2] Implement `src/components/admin/patients/inbody/PatientInBodyCaptureModal.tsx` integrating Manual Entry, CSV Dropzone, Candidate Grid, and Review Slider
- [X] T023 [US2] Write component tests for `PatientInBodyCaptureModal` in `src/components/admin/patients/inbody/__tests__/PatientInBodyCaptureModal.test.tsx`
- [X] T024 [US2] Wire modal launch buttons into Tab 6 (`PatientInBodyQuickCapture.tsx`) and Tab 3 (`PatientDocumentsGrid.tsx`) *(Note: Tab 3 `PatientDocumentsGrid.tsx` trigger later superseded by Feature 099 in-context document upload; InBody capture remains on Tab 6 & Appointments)*

---

## Phase 5: User Story 3 - Longitudinal Baseline Pinning (Priority: P2)

**Goal**: Pin an InBody scan as reference baseline, mirror compact snapshot to ERPNext for instant Tab 1 SSR paint, and show comparison in Tab 6 Trends.

- [X] T025 [US3] Create `src/modules/service-reports/domain/pinned-inbody.types.ts` with `PinnedInBodySnapshotSchema`
- [X] T026 [US3] Implement Server Actions `pinPatientInBodyAction` and `unpinPatientInBodyAction` in `src/actions/inbody-capture.ts` (updating MariaDB `is_pinned` and ERPNext `custom_pinned_inbody_json`)
- [X] T027 [US3] Create `src/components/admin/patients/PatientPinnedInBodyCard.tsx` and integrate it into `src/components/admin/patients/PatientFullDossierCards.tsx` on Tab 1 Dossier
- [X] T028 [US3] Update `src/components/admin/patients/PatientInBodyTrendsCard.tsx` on Tab 6 to support comparison against pinned baseline with a toggle switch
- [X] T029 [US3] Update `src/components/admin/patients/PatientInBodyHistoryTable.tsx` on Tab 6 to render pinned badge and Pin/Unpin confirmation dialogs
- [X] T030 [US3] Write tests in `src/components/admin/patients/__tests__/PatientPinnedInBodyCard.test.tsx` and `src/components/admin/patients/__tests__/PatientInBodyTrendsCard.test.tsx`

---

## Phase 6: User Story 4 - Multi-Device Extensibility Engine (Priority: P2)

**Goal**: Register H40 service report template and bootstrap it during application startup for downstream review compatibility.

- [X] T031 [US4] Create `src/modules/service-reports/templates/inbody-h40-basic.template.ts` with H40 fields and sync rules
- [X] T032 [US4] Update `src/modules/service-reports/templates/register-templates.ts` to register `INBODY_H40_BASIC_TEMPLATE` during startup bootstrap
- [X] T033 [US4] Update `src/modules/service-reports/templates/__tests__/extensibility.test.ts` to verify H40 template invariants against registered adapters

---

## Phase 7: Polish & Full Verification Gate

- [X] T034 Run full linter check: `pnpm lint` and resolve any warnings
- [X] T035 Run TypeScript compiler check: `pnpm type-check` and resolve any type errors
- [X] T036 Run complete test suite: `pnpm test` and verify 100% pass
- [X] T037 Run production build check: `pnpm build` and verify build succeeds
