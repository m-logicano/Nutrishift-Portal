# Tasks: 084-medical-actions-column

**Feature**: `084-medical-actions-column`  
**Input**: Design documents from `/specs/084-medical-actions-column/`  
**Prerequisites**: `spec.md`, `plan.md`, `research.md`, `data-model.md`, `contracts/`  

---

## Phase 1: Foundational (Types & Localization)

**Purpose**: Core types, schemas, and centralized copy strings required by all user stories

- [X] T001 Update domain types in `src/modules/clinical-actions/domain/clinical-action.types.ts` (`MEDICAL_DOSSIER_SECTIONS`, `MedicalDossierSectionKey`, and `targetSection` in `ProposedClinicalActionSchema`)
- [X] T002 [P] Add centralized copy dictionaries under `dossier.sectionActions` in `src/copy/patient-profile.ar.ts` and `src/copy/patient-profile.en.ts`

**Checkpoint**: Foundational types and copy available for application and presentation layers

---

## Phase 2: User Story 2 — Section-Specific Action Resolution & Filtering (Priority: P1) 🎯 MVP

**Goal**: Resolve and filter proposed clinical actions contextually by medical section

### Tests for User Story 2
- [X] T003 [US2] Add unit tests for `resolveTargetSection` and `filterActionsForSection` in `src/modules/clinical-actions/application/__tests__/evaluate-clinical-actions.service.test.ts`

### Implementation for User Story 2
- [X] T004 [US2] Implement `resolveTargetSection` and `filterActionsForSection` in `src/modules/clinical-actions/application/evaluate-clinical-actions.service.ts`
- [X] T005 [US2] Update `evaluateClinicalActions` to assign `targetSection` to all returned `ProposedClinicalAction` objects

**Checkpoint**: Section-specific action filtering is verified and 100% test-backed

---

## Phase 3: User Story 1 & User Story 3 — Presenter & Slot Layout (Priority: P1 & P2)

**Goal**: Reusable 25% proposed actions sidebar presenter and 75%/25% responsive card slot

### Tests for User Story 1 & 3
- [X] T006 [P] [US1] Create unit tests for `SectionProposedActionsColumn` in `src/components/admin/patients/__tests__/SectionProposedActionsColumn.test.tsx`

### Implementation for User Story 1 & 3
- [X] T007 [US1] Implement `SectionProposedActionsColumn` in `src/components/admin/patients/SectionProposedActionsColumn.tsx` (header, active action cards with severity tinting, matched condition code, dietary tags, and reassuring empty state)
- [X] T008 [US1] Update `PatientDossierSectionCard` in `src/components/admin/patients/PatientDossierSectionCard.tsx` to support optional `actionsColumn?: React.ReactNode` in a `grid grid-cols-1 lg:grid-cols-4` responsive layout

**Checkpoint**: Card slot and presenter are fully functional and testable in isolation

---

## Phase 4: User Story 4 & End-to-End Dossier Integration (Priority: P2)

**Goal**: Integrate the 25% actions column into all 6 medical dossier cards with full-width card stacking

### Tests for User Story 4
- [X] T009 [US4] Update integration tests in `src/components/admin/patients/__tests__/PatientFullDossierCards.test.tsx` (verify 75%/25% grid layout, section action isolation, and empty state rendering)

### Implementation for User Story 4
- [X] T010 [US4] Update `PatientFullDossierCards` in `src/components/admin/patients/PatientFullDossierCards.tsx`: filter `computedActions` into 6 section slices, switch medical tab to full-width stack (`space-y-5`), and attach `actionsColumn` to all 6 cards

**Checkpoint**: Medical dossier renders full-width cards with 75% data and 25% contextual actions

---

## Phase 5: Polish & Quality Gates

**Purpose**: Cross-cutting validation, type checks, and linting

- [X] T011 Run automated test suites: `pnpm test PatientFullDossierCards`, `pnpm test SectionProposedActionsColumn`, `pnpm test evaluate-clinical-actions`
- [X] T012 Run static type check and linter: `pnpm type-check` and `pnpm lint`
- [X] T013 Verify scenarios against `quickstart.md`
