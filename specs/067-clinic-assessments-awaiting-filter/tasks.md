# Tasks: Clinic Care Assessments Awaiting Filling Filter & Review Workflow

**Input**: Design documents from `/specs/067-clinic-assessments-awaiting-filter/`  
**Prerequisites**: `spec.md`, `plan.md`, `research.md`, `data-model.md`, `contracts/`, `quickstart.md`  

## Format: `[ID] [P?] [Story] Description`

- **[P]**: Can run in parallel (different files, no dependencies)
- **[Story]**: Which user story this task belongs to (`US1`, `US2`, `US3`)
- Paths are exact and project-relative

---

## Phase 1: Setup & Contracts

**Purpose**: Update domain interfaces, contracts, and copy dictionaries for awaiting assessments.

- [X] T001 [P] [US1] Extend `CareAssessmentListItem` in `src/modules/care/domain/care-gateway.interface.ts` with optional awaiting fields (`isDispatchedAwaiting`, `dispatchStatus`, `assessmentUrl`, `formId`).
- [X] T002 [P] [US1] Add localization labels and filter entries for `sentAwaiting` in `src/copy/assessments.ar.ts` and `src/copy/care.ts`.

---

## Phase 2: Foundational (Data Access & Gateway)

**Purpose**: Database repository query and gateway orchestration for unsubmitted dispatches.

- [X] T003 [US1] Add `listAwaitingDispatches` to `IAssessmentDispatchRepository` interface in `src/modules/assessments/application/ports/assessment.ports.ts`.
- [X] T004 [US1] Implement `listAwaitingDispatches` in `src/modules/assessments/infrastructure/repositories/assessment-dispatch.repo.ts` querying `appointment_assessment_dispatches` where `submitted_assessment_id IS NULL`.
- [X] T005 [US1] Update `ERPNextCareGateway.getFilteredAssessments` in `src/modules/care/infrastructure/erpnext-care.gateway.ts` to merge awaiting dispatches matching the modality cohort when status is `'all'` or `'Sent_Awaiting'`.

**Checkpoint**: Data access layer retrieves unsubmitted clinic form dispatches cleanly.

---

## Phase 3: User Story 1 - "مرسل وبانتظار التعبئة" (Sent & Awaiting Filling) Tab & Actions 🎯 MVP

**Goal**: Deliver the live filter pill and direct row actions (Copy Link, Open Form, WhatsApp) in `AssessmentsQueueView`.

- [X] T006 [US1] Update `src/components/admin/care/AssessmentsQueueView.tsx` to:
  - Add `Sent_Awaiting` filter pill with active counter badge.
  - Add `STATUS_BADGES` styling for `Sent_Awaiting`.
  - For rows where `isDispatchedAwaiting === true`, render Copy Link button with copied feedback, Open Form link in new tab, and `WhatsAppSendButton` instead of the review page link.
- [X] T007 [P] [US1] Add unit test in `src/components/admin/care/__tests__/AssessmentsQueueView-awaiting.test.tsx` verifying the awaiting filter, badge count, and direct action buttons.

**Checkpoint**: Clinicians can filter and take action on unsubmitted forms on `/admin/clinic-care/assessments`.

---

## Phase 4: User Story 2 - Doctor Review & Approval Workflow Polish

**Goal**: Verify and enhance review workflow visibility on `/admin/clinic-care/assessments` and the assessment detail view.

- [X] T008 [US2] Update `src/components/admin/care/AssessmentsQueueView.tsx` to display reviewer name/email if present on approved/reviewed items.
- [X] T009 [P] [US2] Add integration test in `src/actions/__tests__/care-assessment-review-workflow.test.ts` verifying `transitionAssessmentStatusAction` approves an assessment, records doctor audit trail, and revalidates clinic care routes.

**Checkpoint**: Doctor review and approval workflow verified end-to-end.

---

## Phase 5: Verification Gate & Polish

**Purpose**: Run full verification suite and end-to-end checks.

- [X] T010 Run complete quality verification gate:
  ```bash
  pnpm lint && pnpm type-check && pnpm test && pnpm build
  ```
- [X] T011 Run quickstart manual verification scenarios from `specs/067-clinic-assessments-awaiting-filter/quickstart.md`.
