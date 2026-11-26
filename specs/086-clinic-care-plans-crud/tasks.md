# Tasks: Clinic Care Plans CRUD & Patient Assignment Workspace

**Input**: Design documents from `/specs/086-clinic-care-plans-crud/`  
**Prerequisites**: plan.md (required), spec.md (required for user stories), research.md, data-model.md, contracts/  
**Organization**: Tasks are grouped by user story to enable independent implementation and testing of each story.

## Format: `[ID] [P?] [Story] Description`

- **[P]**: Can run in parallel (different files, no dependencies)
- **[Story]**: Which user story this task belongs to (e.g., US1, US2, US3, US4)
- Include exact file paths in descriptions

---

## Phase 1: Setup & Centralized Copy (Shared Infrastructure)

**Purpose**: Establish centralized copy and configuration for the Clinic Care Plans workspace.

- [X] T001 [P] Extend `src/copy/care.ts` with bilingual (`ar` and `en`) copy dictionaries for the plans workspace (`clinic.plans.uploadModal`, `clinic.plans.ledger`, `clinic.plans.tabs`, `clinic.plans.dialogs.delete`, and validation messages).
- [X] T002 [P] Create domain contracts and validation schemas in `src/modules/care/domain/clinic-plans.types.ts` derived from `specs/086-clinic-care-plans-crud/contracts/clinic-plans-crud.contract.ts`.

---

## Phase 2: Foundational (Server Actions & Gateways)

**Purpose**: Core backend mutations and queries that block user stories.

- [X] T003 [P] Implement `uploadClinicPlanAction` in `src/actions/clinic-plans.ts` validating staff permissions (`requireStaff('admin', 'dietitian')`), parsing FormData with `UploadPlanFormValuesSchema`, calling `uploadDocumentService`, revalidating cache tags, and completing optional `taskId`.
- [X] T004 [P] Implement `listClinicPlansAction` in `src/actions/clinic-plans.ts` querying ERPNext `File` records attached to `Patient` with `file_category = 'Diet Plan'`, joining patient names/details, and returning `ClinicNutritionPlan[]`.
- [X] T005 [P] Implement `deleteClinicPlanAction` in `src/actions/clinic-plans.ts` verifying staff role, detaching/deleting `File` in ERPNext, and recording an immutable audit entry via `logAudit`.
- [X] T006 Write unit tests for server actions in `src/actions/__tests__/clinic-plans.test.ts` verifying authentication enforcement, payload validation, and fail-loud error paths.

**Checkpoint**: Foundation ready — server actions validated and ready for UI consumption.

---

## Phase 3: User Story 1 - Upload New Diet Plan & Assign to Patient (Priority: P1) 🎯 MVP

**Goal**: Clinicians can search and select any clinic patient, upload a PDF plan, attach notes, and assign it to the patient.

### Tests for User Story 1
- [X] T007 [P] [US1] Create unit tests for `UploadPlanDialog` in `src/components/admin/care/__tests__/UploadPlanDialog.test.tsx` testing patient selection, file drop validation, and submit transitions.

### Implementation for User Story 1
- [X] T008 [US1] Create `src/components/admin/care/UploadPlanDialog.tsx` featuring `PatientSearchCombobox`, `FileDropzone`, notes textarea, pre-filled patient mode, and optimistic loading indicators.
- [X] T009 [US1] Update `src/components/admin/care/ClinicPlansView.tsx` header to add primary "رفع وتعيين خطة غذائية" button opening `UploadPlanDialog`.
- [X] T010 [US1] Wire `CareTaskCard`'s `onUploadPlan(taskId)` callback in `ClinicPlansView.tsx` to open `UploadPlanDialog` with the patient pre-filled and locked, passing `taskId` to complete the due task upon successful upload.

**Checkpoint**: User Story 1 functional — clinicians can upload and assign plans to patients and fulfill due tasks directly from task cards.

---

## Phase 4: User Story 2 - Comprehensive Clinic Plans Ledger & Preview (Priority: P1)

**Goal**: Consolidated, searchable table of all uploaded diet plans with in-modal PDF preview and secure download.

### Tests for User Story 2
- [X] T011 [P] [US2] Create unit tests for `ClinicPlansTable` in `src/components/admin/care/__tests__/ClinicPlansTable.test.tsx` testing row rendering, empty state, search filtering, and preview trigger.

### Implementation for User Story 2
- [X] T012 [US2] Create `src/components/admin/care/ClinicPlansTable.tsx` rendering uploaded plans with patient info, creation date, uploader, notes badge, search filtering, preview button, and download link.
- [X] T013 [US2] Integrate `DocumentPreviewDialog` into `ClinicPlansTable.tsx` for secure in-modal PDF previewing.
- [X] T014 [US2] Refactor `src/components/admin/care/ClinicPlansView.tsx` to introduce segmented tabs:
  - Tab 1: **سجل الخطط الغذائية** (`ClinicPlansTable`)
  - Tab 2: **الخطط المستحقة** (Existing `CareTaskCard` grid with priority filter)
- [X] T015 [US2] Update `src/app/admin/clinic-care/plans/page.tsx` to fetch both `listClinicPlansAction()` and `getCareTaskboardAction(CARE_CONFIG.modalities.clinic)` and pass initial data to `ClinicPlansView`.

**Checkpoint**: User Stories 1 and 2 complete — full view and creation capabilities operational.

---

## Phase 5: User Story 3 - Plan Lifecycle Update & Task Resolution (Priority: P2)

**Goal**: Delivery status updates (in-clinic / WhatsApp) and notes editing for uploaded plans.

- [X] T016 [US3] Implement `updateClinicPlanNotesAction` in `src/actions/clinic-plans.ts` to edit clinical notes on an existing plan.
- [X] T017 [US3] Add quick delivery status toggle ("تأكيد التسليم بالعيادة" / "إرسال واتساب") to `ClinicPlansTable.tsx` rows.

---

## Phase 6: User Story 4 - Archive & Delete Obsolete Plans (Priority: P2)

**Goal**: Secure deletion/archival of obsolete or mistakenly uploaded plans with confirmation.

- [X] T018 [US4] Add delete action button with an `AlertDialog` confirmation modal to `ClinicPlansTable.tsx` rows.
- [X] T019 [US4] Connect confirmation to `deleteClinicPlanAction`, updating local state optimistically upon success and displaying fail-loud alerts on failure.

---

## Phase 7: Polish & Verification Gate

**Purpose**: End-to-end verification and quality gate.

- [X] T020 [P] Create integration tests in `src/components/admin/care/__tests__/ClinicPlansView.test.tsx` verifying tab switching, search filtering, and end-to-end upload flow.
- [X] T021 Execute full verification gate: `pnpm lint && pnpm type-check && pnpm test && pnpm build`.
- [X] T022 Validate all acceptance scenarios in `specs/086-clinic-care-plans-crud/quickstart.md`.
