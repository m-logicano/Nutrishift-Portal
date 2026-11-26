# Tasks: 083-patient-assessments-tabbed-filters

**Input**: Design documents from `/specs/083-patient-assessments-tabbed-filters/`  
**Prerequisites**: `spec.md`, `plan.md`, `research.md`, `data-model.md`, `contracts/assessment-views.contract.ts`, `quickstart.md`  

---

## Phase 1: Setup & Localization Dictionaries

**Purpose**: Establish centralized translation keys, domain helpers, and test scaffolds without modifying UI components.

- [X] T001 [P] Add assessment view modes and filter dictionary keys to `src/copy/assessments.ar.ts`
- [X] T002 [P] Add assessment view modes and filter dictionary keys to `src/copy/assessments.en.ts`
- [X] T003 [P] Add patient profile assessment sub-routes and filter labels to `src/copy/patient-profile.ar.ts`
- [X] T004 [P] Add patient profile assessment sub-routes and filter labels to `src/copy/patient-profile.en.ts`

---

## Phase 2: Foundational Domain & Mathematical Helpers

**Purpose**: Implement pure calculation utilities and unit tests for vitals deltas, WHO BMI classifications, and filter predicates.

- [X] T005 [P] Create unit tests in `src/components/admin/patients/assessments/__tests__/assessment-view-helpers.test.ts`
- [X] T006 Implement pure trajectory and delta calculation functions (`calculateAssessmentTrajectories`, `getAssessmentDisplayMeta`) in `src/components/admin/patients/assessments/assessment-view-helpers.ts`
- [X] T007 Implement pure filter predicates (`filterAssessmentEntries`) in `src/components/admin/patients/assessments/assessment-view-helpers.ts`

---

## Phase 3: User Story 1 — 3-Mode Tabbed View Switching (Priority: P1) 🎯 MVP

**Goal**: Allow clinicians to switch smoothly between Rich Cards, EMR Data Matrix, and Health Journey Timeline.

### Tests for User Story 1
- [X] T008 [P] [US1] Create unit and render tests for view components in `src/components/admin/patients/assessments/__tests__/PatientAssessmentsViews.test.tsx`

### Implementation for User Story 1
- [X] T009 [P] [US1] Implement Mode 1 component `PatientAssessmentsCardsView.tsx` with vitals strip, delta pills, BMI classification, and clinical flag tags in `src/components/admin/patients/assessments/PatientAssessmentsCardsView.tsx`
- [X] T010 [P] [US1] Implement Mode 2 component `PatientAssessmentsLedgerView.tsx` with dense EMR table columns, status indicators, and inspect action in `src/components/admin/patients/assessments/PatientAssessmentsLedgerView.tsx`
- [X] T011 [P] [US1] Implement Mode 3 component `PatientAssessmentsJourneyView.tsx` with chronological milestone progress nodes and total weight loss summary in `src/components/admin/patients/assessments/PatientAssessmentsJourneyView.tsx`
- [X] T012 [US1] Refactor `src/components/admin/patients/PatientAssessmentsPanel.tsx` to host tabbed view state and conditionally render `CardsView`, `LedgerView`, or `JourneyView`

---

## Phase 4: User Story 2 — Clinical Filters & Search Toolbar (Priority: P1)

**Goal**: Provide live search and multi-criteria filtering across all assessment records in the patient profile.

### Tests for User Story 2
- [X] T013 [P] [US2] Create unit tests for toolbar and filtering interactions in `src/components/admin/patients/assessments/__tests__/PatientAssessmentsToolbar.test.tsx`

### Implementation for User Story 2
- [X] T014 [US2] Implement `PatientAssessmentsToolbar.tsx` with search input, 3-tab toggle button group, assessment type selector, date range selector, and "Alerts Only" switch in `src/components/admin/patients/assessments/PatientAssessmentsToolbar.tsx`
- [X] T015 [US2] Integrate `PatientAssessmentsToolbar` into `PatientAssessmentsPanel.tsx` with filtered count badges, empty filter state, and single-click reset

---

## Phase 5: User Story 3 — In-Place Assessment Preview & Answer Inspection (Priority: P2)

**Goal**: Inspect questionnaire sections and dietary responses in-place without page navigation.

### Tests for User Story 3
- [X] T016 [P] [US3] Create tests for peek dialog and accordion toggle in `src/components/admin/patients/assessments/__tests__/AssessmentPeekDialog.test.tsx`
- [X] T017 [P] [US3] Add interactive expandable answer accordion to `PatientAssessmentsCardsView.tsx`
- [X] T018 [US3] Implement `AssessmentPeekDialog.tsx` modal for instant inspection from `PatientAssessmentsLedgerView.tsx`

---

## Phase 6: Polish & Verification Gate

**Purpose**: End-to-end regression validation and build verification.

- [X] T019 Update existing test suite in `src/components/admin/patients/__tests__/PatientAssessmentsPanel.test.tsx` to verify tab switching and backward compatibility
- [X] T020 Run full quality gate: `pnpm lint && pnpm type-check && pnpm test && pnpm build`
