# Tasks: Dynamic Categorized Schema-Driven Assessment Form Renderer

**Input**: Design documents from `/specs/091-schema-driven-assessment-rendering/`  
**Prerequisites**: `plan.md`, `spec.md`, `research.md`, `data-model.md`, `contracts/`  
**Tests**: Unit tests in `src/views/admin/care/__tests__/AssessmentDetailView.test.tsx`  
**Organization**: Tasks are grouped by user story to enable independent implementation and testing of each story.

---

## Phase 1: Setup (Shared Infrastructure)

**Purpose**: Initialize component directory and export contracts.

- [X] T001 Verify contracts in `specs/091-schema-driven-assessment-rendering/contracts/dynamic-form-renderer.contract.ts`
- [X] T002 [P] Create directory structure `src/components/admin/assessments/dynamic/`

---

## Phase 2: Foundational (Blocking Prerequisites)

**Purpose**: Core resolution helpers and typed field item renderer needed by all user stories.

**⚠️ CRITICAL**: Must be completed before Phase 3-5.

- [X] T003 [P] Implement `src/components/admin/assessments/dynamic/DynamicFormFieldItem.tsx` formatting values by `InternalFormFieldType` (`text`, `textarea`, `number`, `scale`, `date`, `select`) with appropriate Lucide icons and severity pill classes.
- [X] T004 [P] Implement value resolution helper `src/components/admin/assessments/dynamic/resolve-field-value.ts` to map values across `sections[sectionId][fieldId]`, `sections[fieldId]`, `foodRecallAnalysis`, and `rawUnmappedQuestions`.

**Checkpoint**: Core field renderer and value resolver ready.

---

## Phase 3: User Story 1 - Review Multi-Day Food Recall Assessments Without Incompatible Schema Leaks (Priority: P1) 🎯 MVP

**Goal**: Dietitians reviewing a Food Recall assessment (`assessment_type = 'food_recall'`) see the 72-hour macro telemetry and day-by-day recall cards without any empty intake cards.

**Independent Test**: Load `/admin/online-care/assessments/6e10913c-5487-4648-9538-46a797cf56fa`, verify zero blank intake cards render, the calorie & macro distribution banner displays, and the 3-day recall sections display recorded meals.

- [X] T005 [P] [US1] Create `src/components/admin/assessments/FoodRecallTelemetryBanner.tsx` rendering cumulative calories, P/C/F macro distribution bar, recorded days, identified defects, and proposed swaps.
- [X] T006 [US1] Update `src/app/admin/online-care/assessments/[id]/page.tsx` to pass `assessmentType`, `recallScope`, `sections`, and `formDef.formSchema.sections` to `AssessmentDetailView`.
- [X] T007 [US1] Update `src/views/admin/care/AssessmentDetailView.tsx` to conditionally render `FoodRecallTelemetryBanner` and dynamic recall day cards when `assessmentType === 'food_recall'`, ensuring zero blank intake cards render.

**Checkpoint**: Food Recall assessments render properly with telemetry and day cards without schema leaks.

---

## Phase 4: User Story 2 - Dynamic Categorized Form Schema Rendering for All Forms (Priority: P2)

**Goal**: Replace rigid, hardcoded presentation cards with dynamic category cards driven by `formSchema.sections` for all assessment types (Intake, Symptoms, Custom).

**Independent Test**: Load an intake assessment (`evu5SnvQzaus`) and a symptoms assessment (`3-symptoms-complain-form`); verify both render their own category cards and field values purely from their respective `formSchema.sections`.

- [X] T008 [P] [US2] Implement `src/components/admin/assessments/dynamic/DynamicFormSectionCard.tsx` rendering a responsive light clinical card for each schema section with localized header and field grid.
- [X] T009 [US2] Implement `src/components/admin/assessments/dynamic/DynamicFormSchemaRenderer.tsx` rendering all sections in a responsive 2-column grid.
- [X] T010 [US2] Integrate `<DynamicFormSchemaRenderer />` into `AssessmentDetailView.tsx` replacing the static 6 intake cards (`PersonalHistoryCard`, etc.).

**Checkpoint**: All assessment forms render dynamically from their schema definitions.

---

## Phase 5: User Story 3 - Unmapped Questions & Polish (Priority: P3)

**Goal**: Guarantee unmapped webhook questions display at the bottom, and verify complete test coverage with zero regressions.

**Independent Test**: Submit a form with an unexpected question and verify it displays in `AssessmentUnmappedAnswersCard`.

- [X] T011 [US3] Verify and ensure unmapped questions from `rawUnmappedQuestions` render gracefully below dynamic schema cards.
- [X] T012 [P] [US3] Upgrade unit tests in `src/views/admin/care/__tests__/AssessmentDetailView.test.tsx` testing Food Recall, Intake, and Symptoms views.

---

## Phase 6: Verification Gate

**Purpose**: End-to-end verification across lint, type-check, tests, and build.

- [X] T013 Run full verification gate: `pnpm lint && pnpm type-check && pnpm test && pnpm build`

---

## Dependencies & Execution Order

- **Phase 1 (Setup)** &rarr; **Phase 2 (Foundational)** &rarr; **Phase 3 (US1: Food Recall MVP)** &rarr; **Phase 4 (US2: Dynamic Schema)** &rarr; **Phase 5 (US3: Unmapped & Tests)** &rarr; **Phase 6 (Gate)**.
