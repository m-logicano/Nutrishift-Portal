# Tasks: Patient Clinical Profile Marley Mapping & Proposed Actions Engine

**Input**: Design documents from `specs/082-patient-clinical-profile-actions/` (`spec.md`, `plan.md`, `research.md`, `data-model.md`, `contracts/`, `quickstart.md`)  
**Prerequisites**: plan.md (required), spec.md (required), data-model.md, contracts/  
**Organization**: Tasks are grouped by user story to enable independent implementation and testing of each story.

## Format: `- [ ] [TaskID] [P?] [Story?] Description with file path`

- **[P]**: Can run in parallel (different files, no dependencies)
- **[Story]**: Which user story this task belongs to (e.g. US1, US2, US3, US4, US5, US6)
- Exact file paths are included in all task descriptions

---

## Phase 1: Setup & Core Infrastructure

**Purpose**: Database migration, configuration registries, copy dictionaries, and ERPNext schema extensions.

- [X] T001 Create MariaDB migration for clinical action rules in `src/server/db/migrations/037-create-clinical-action-rules.sql`
- [X] T002 [P] Create canonical clinical profile sections registry and Zod schemas in `src/config/clinical-profile.ts`
- [X] T003 [P] Create clinical action baseline rules and condition operator definitions in `src/config/clinical-actions.ts`
- [X] T004 [P] Add Arabic and English localization strings for assessment profile diffs and action rules in `src/copy/assessments.ar.ts` and `src/copy/assessments.en.ts`
- [X] T005 [P] Add Arabic and English localization strings for patient clinical profile sections and guidance cards in `src/copy/patient-profile.ar.ts` and `src/copy/patient-profile.en.ts`
- [X] T006 Update ERPNext Patient types to include 9 custom fields and native EHR fields in `src/lib/erpnext/types.ts`
- [X] T007 Create idempotent provisioning script for ERPNext Marley template and Patient custom fields in `src/server/db/setup-marley-clinical-fields.ts`

**Checkpoint**: Foundation ready — database schema and type definitions established.

---

## Phase 2: Foundational Services & ERPNext Infrastructure

**Purpose**: Core ERPNext gateway methods and Marley template provisioning required before user stories.

- [X] T008 Execute migration 037 on MariaDB and run `setup-marley-clinical-fields.ts` to provision `Nutrition Assessment Template` and 9 custom fields on ERPNext Marley HMS
- [X] T009 Update ERPNext assessment sync projector in `src/modules/assessments/infrastructure/sync/erpnext-assessment-sync.projector.ts` to use configured `Nutrition Assessment Template` instead of formId, eliminating HTTP 417
- [X] T010 Implement `updateClinicalProfile` on ERPNext Patient Gateway in `src/modules/patients/infrastructure/erpnext-patient.gateway.ts`

**Checkpoint**: ERPNext Marley template seeded and gateway methods ready.

---

## Phase 3: User Story 1 - Real Fillout Widget Mapping & Ingestion (Priority: P1) 🎯 MVP

**Goal**: Map 100% of questions from Fillout `evu5SnvQzaus` into structured clinical sections, eliminating the 39 unmapped question drops.

**Independent Test**: Simulate inbound webhook with live `evu5SnvQzaus` payload; assert `raw_unmapped_json` has 0 items and `sections_json` has all 6 structured domains populated.

- [X] T011 [US1] Update `src/config/forms/evu5SnvQzaus.config.ts` with real Fillout widget IDs for all 44 questions across eating behavior, medical history, dietary habits, and food preferences
- [X] T012 [P] [US1] Update form catalog repository in `src/modules/assessments/infrastructure/repositories/assessment-form-catalog.repo.ts` to support dynamic mapping schemas and template name persistence
- [X] T013 [US1] Refactor assessment ingestion parser in `src/modules/assessments/application/ingest-assessment.action.ts` to populate grouped clinical sections and compute clinical flags accurately

**Checkpoint**: Inbound `evu5SnvQzaus` submissions map 100% of fields into structured sections with 0 dropped items.

---

## Phase 4: User Story 2 - ERPNext Marley Single Source of Truth (Priority: P1) 🎯 MVP

**Goal**: Store clinical patient profile data directly in ERPNext `Patient` using standard fields + 6 grouped JSON fields + 3 core scalars, eliminating MariaDB profile duplication.

**Independent Test**: Hydrate a patient chart via `getPatientAction`; verify clinical history, condition tags, early hunger flag, and grouped JSON sections are read directly from ERPNext Marley HMS.

- [X] T014 [US2] Update ERPNext patient query and hydration services in `src/lib/erpnext/services.ts` to fetch and parse the 9 custom fields alongside standard clinical fields
- [X] T015 [P] [US2] Create clinical profile hydration service in `src/modules/patients/application/get-patient-clinical-profile.service.ts` to assemble the unified `PatientClinicalProfileContract`
- [X] T016 [US2] Unit test patient clinical profile hydration and fallback handling in `src/modules/patients/application/__tests__/get-patient-clinical-profile.service.test.ts`

**Checkpoint**: ERPNext Marley `Patient` is verified as the single source of truth for all clinical profile data.

---

## Phase 5: User Story 3 - Approval-Gated Profile Sync with Preview Diff (Priority: P1) 🎯 MVP

**Goal**: Incoming assessments remain staged in MariaDB; when a dietitian reviews an assessment, display a Before/After diff and atomically sync approved changes to ERPNext `Patient`.

**Independent Test**: Ingest an assessment for a patient, verify active profile is unchanged; view Before/After diff dialog; click Approve; verify ERPNext `Patient` is updated and audit log records approval.

- [X] T017 [US3] Implement Before/After profile diff calculation action in `src/modules/assessments/application/get-assessment-profile-diff.action.ts`
- [X] T018 [US3] Implement approval and profile synchronization action with optimistic locking in `src/modules/assessments/application/approve-and-sync-profile.action.ts`
- [X] T019 [P] [US3] Create visual Before/After profile diff dialog component in `src/components/admin/assessments/AssessmentProfileDiffDialog.tsx`
- [X] T020 [US3] Integrate diff dialog and approval sync action into `src/components/admin/assessments/AssessmentReviewActionsBar.tsx`
- [X] T021 [US3] Integration test for approval-gated profile sync and diff preview in `src/modules/assessments/application/__tests__/approve-and-sync-profile.action.test.ts`

**Checkpoint**: Dietitians can visually inspect differences and safely approve updates into ERPNext `Patient`.

---

## Phase 6: User Story 4 - Admin Clinical Action Rules Engine (Priority: P2)

**Goal**: Provide an admin management interface in `/admin/settings/assessments/clinical-actions` to configure condition-to-action rules persisted in MariaDB.

**Independent Test**: Navigate to `/admin/settings/assessments/clinical-actions`, create a rule (e.g. IBS → Low-FODMAP), toggle it active/inactive, and verify MariaDB persistence.

- [X] T022 [US4] Define clinical action domain types and AST validation schemas in `src/modules/clinical-actions/domain/clinical-action.types.ts`
- [X] T023 [P] [US4] Implement MariaDB repository for clinical action rules in `src/modules/clinical-actions/infrastructure/clinical-action-rules.repo.ts`
- [X] T024 [US4] Implement admin server actions for listing, upserting, and toggling rules in `src/modules/clinical-actions/application/manage-clinical-actions.action.ts`
- [X] T025 [P] [US4] Add 3rd tab "الإجراءات الإكلينيكية (Clinical Actions)" to `/admin/settings/assessments/layout.tsx`
- [X] T026 [US4] Create Server Component page at `src/app/admin/settings/assessments/clinical-actions/page.tsx`
- [X] T027 [P] [US4] Create clinical actions management table view in `src/app/admin/settings/assessments/clinical-actions/views/ClinicalActionsView.tsx`
- [X] T028 [US4] Create modal dialog for adding/editing rules in `src/app/admin/settings/assessments/clinical-actions/views/ClinicalActionRuleDialog.tsx`
- [X] T029 [US4] Unit tests for clinical action rule repository and admin actions in `src/modules/clinical-actions/infrastructure/__tests__/clinical-action-rules.repo.test.ts`

**Checkpoint**: Clinic administrators can manage clinical rules dynamically through the Portal settings UI.

---

## Phase 7: User Story 5 - Live Consultation Guidance Panel & Medical Cards (Priority: P2)

**Goal**: Display dynamic nutrition protocol recommendations (Low-FODMAP, volumetric diet, calorie-dense foods, allergen exclusion) in the patient medical dossier tab.

**Independent Test**: Open patient chart with early hunger `< 2h` and BMI `44.9`; verify Guidance Panel renders High-Volume Volumetric Protocol and severe obesity considerations.

- [X] T030 [US5] Implement pure rule evaluation engine in `src/modules/clinical-actions/application/evaluate-clinical-actions.service.ts` to evaluate active rules against patient profile & vitals in < 50ms
- [X] T031 [P] [US5] Create visual guidance banner component in `src/components/admin/patients/PatientClinicalGuidancePanel.tsx`
- [X] T032 [US5] Update `src/components/admin/patients/PatientFullDossierCards.tsx` to render the 5 structured nutrition section cards and embed `PatientClinicalGuidancePanel`
- [X] T033 [US5] Unit test for rule evaluator covering early hunger, BMI thresholds, IBS, and allergy triggers in `src/modules/clinical-actions/application/__tests__/evaluate-clinical-actions.service.test.ts`

**Checkpoint**: Dietitians see tailored clinical actions and structured nutrition cards during consultation.

---

## Phase 8: User Story 6 - Backfill of Staged Submissions (Priority: P2)

**Goal**: Re-parse existing submissions in MariaDB `patient_assessments` to extract all 44 fields into structured sections, reducing `unmappedCount` to 0.

**Independent Test**: Run `tsx scripts/backfill-assessment-sections.ts`; verify all 3 existing records update with 0 unmapped questions and populated clinical flags.

- [X] T034 [US6] Create idempotent CLI backfill script in `scripts/backfill-assessment-sections.ts` with dry-run support
- [X] T035 [US6] Execute backfill against staged database records and verify database output

**Checkpoint**: Historical assessment submissions are upgraded to 100% structured data.

---

## Phase 9: Polish & Verification Gate

**Purpose**: Cross-cutting validation, security checks, and build verification.

- [X] T036 Run quickstart verification scenarios from `specs/082-patient-clinical-profile-actions/quickstart.md`
- [X] T037 Run full quality gate: `pnpm lint && pnpm type-check && pnpm test && pnpm build`

---

## Dependencies & Execution Order

- **Phase 1 (Setup)** → **Phase 2 (Foundational)** → **Phase 3 (US1)** & **Phase 4 (US2)** → **Phase 5 (US3)** → **Phase 6 (US4)** → **Phase 7 (US5)** → **Phase 8 (US6)** → **Phase 9 (Polish)**.
- US1 (Fillout Ingest) and US2 (Marley SSoT) form the core P1 MVP ingestion foundation.
- US3 (Approval Diff) builds upon US1 & US2.
- US4 (Rules Admin) and US5 (Consultation Panel) deliver the dynamic guidance engine.
- US6 (Backfill) validates the pipeline against live historical data.
