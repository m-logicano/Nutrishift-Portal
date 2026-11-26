# Tasks: Assessment Modal Tabs, Submission Details, and Manual Dispatch Confirmation

**Input**: Design documents from `specs/066-assessment-modal-tabs-and-manual-dispatch/` (`spec.md`, `plan.md`)  
**Prerequisites**: `spec.md`, `plan.md`, `.specify/memory/constitution.md`  
**Tests**: Automated tests required for all user stories per Constitution Principle VII.  
**Organization**: Tasks are grouped by user story to enable independent implementation and testing.

## Format: `[ID] [P?] [Story] Description`
- **[P]**: Can run in parallel (different files, no dependencies)
- **[Story]**: User story identifier (`[US1]`–`[US3]`)
- Include exact file paths in descriptions

---

## Phase 1: Setup (Shared Infrastructure & Copy)

**Purpose**: Centralize localized copy keys and contracts before implementation.

- [X] T001 [P] Add localized copy keys for manual confirmation action, tab header count labels, and open in new tab action in `src/copy/assessments.ar.ts` and `src/copy/assessments.en.ts`

**Checkpoint**: Copy keys ready for bilingual UI rendering.

---

## Phase 2: Foundational (Blocking Prerequisites)

**Purpose**: Core action test harness and types that MUST be complete before user story UI implementation.

- [X] T002 [P] Create unit test suite for manual assessment confirmation action in `src/actions/__tests__/care-manual-dispatch.test.ts`

**Checkpoint**: Foundational test scaffolding in place.

---

## Phase 3: User Story 1 - Manual Send Confirmation & Automatic Sent Status Tagging (Priority: P1) 🎯 MVP

**Goal**: Staff can manually confirm that a questionnaire was sent, and automatic sending via WhatsApp immediately marks the card as successfully sent ("تم الإرسال عبر واتساب") without getting stuck in a pending state.

**Independent Test**: Trigger `confirmManualAssessmentDispatchAction` for a pending form; verify MariaDB `appointment_assessment_dispatches` updates to `'sent'`, payload reloads, and the card displays the sent badge. Trigger automatic WhatsApp send; verify synchronous execution marks the card as `'sent'`.

### Implementation for User Story 1

- [X] T003 [US1] Implement `confirmManualAssessmentDispatchAction` in `src/actions/care.ts` with `requireStaff('admin', 'dietitian', 'receptionist')`, MariaDB status update, and path revalidation
- [X] T004 [US1] Enforce `dispatchMode: 'sync'` in `dispatchFormForAppointmentAction` and `dispatchAssessmentLinkAction` in `src/actions/care.ts` to ensure immediate provider dispatch and `'sent'` status return
- [X] T005 [US1] Update `AssessmentDispatcherService.dispatchAssessmentInvitation` in `src/modules/assessments/application/dispatch-assessment-link.service.ts` to pass `payload.formId` to `markAttemptOutcome`
- [X] T006 [US1] Update `CommunicationService.dispatchOutboxMessage` in `src/modules/communications/application/communication.service.ts` to mark matching `appointment_assessment_dispatches` as `'sent'` when outbox delivery completes
- [X] T007 [US1] Add auto-reconciliation in `AppointmentAssessmentsQueryService.getAppointmentAssessmentsModalPayload` in `src/modules/assessments/application/appointment-assessments-query.service.ts` to resolve pending dispatches against dispatched communication messages
- [X] T008 [US1] Add "تأكيد الإرسال يدوياً" button with loading spinner on pending cards in `src/components/assessments/AppointmentAssessmentsModal.tsx` and hook up to `confirmManualAssessmentDispatchAction`
- [X] T009 [US1] Add `onManualConfirm` callback prop to `WhatsAppSendButton` in `src/components/communications/WhatsAppSendButton.tsx` and wire in `AppointmentAssessmentsModal.tsx`

**Checkpoint**: User Story 1 complete — manual confirmation and automatic dispatch reliably update status to sent.

---

## Phase 4: User Story 2 - Two Modal Tabs with Count Badges in Headers (Priority: P2)

**Goal**: Organize assessment modal into 2 distinct tabs: "بانتظار التعبئة ({count})" and "المكتملة ({count})" with counts in the headers so staff can cleanly toggle between pending and completed questionnaires.

**Independent Test**: Open modal for appointment with pending and completed forms; verify two tab triggers render with correct counts and switching tabs toggles the visible content.

### Implementation for User Story 2

- [X] T010 [US2] Implement active tab state (`'pending' | 'completed'`) and header tab triggers with dynamic count badges in `src/components/assessments/AppointmentAssessmentsModal.tsx`
- [X] T011 [US2] Partition modal body content: render pending forms + assign additional form in Tab 1, and completed forms in Tab 2 in `src/components/assessments/AppointmentAssessmentsModal.tsx`

**Checkpoint**: User Story 2 complete — clean 2-tab navigation with header counts.

---

## Phase 5: User Story 3 - Completed Tab Submission Details & Open Results in New Tab (Priority: P2)

**Goal**: In the Completed tab, display the exact submission date/time and render a dedicated button to open the full submission results in a new browser tab.

**Independent Test**: Switch to Completed tab on a completed assessment; verify submission timestamp is formatted and clicking "فتح النتائج في نافذة جديدة" opens `/admin/online-care/assessments/[id]` with `target="_blank"`.

### Tests for User Story 3

- [X] T012 [P] [US3] Create component unit tests for modal tabs, count headers, and external link in `src/components/assessments/__tests__/AppointmentAssessmentsModalTabs.test.tsx`

### Implementation for User Story 3

- [X] T013 [US3] Format and display submission timestamp (`submittedAt`) and status badge on completed form cards in `src/components/assessments/AppointmentAssessmentsModal.tsx`
- [X] T014 [US3] Add "فتح النتائج في نافذة جديدة" button with `ExternalLink` icon and `target="_blank"` pointing to `/admin/online-care/assessments/${card.submittedAssessmentId}` in `src/components/assessments/AppointmentAssessmentsModal.tsx`

**Checkpoint**: User Story 3 complete — dietitians can review completed submission details in a new tab.

---

## Phase 6: Polish & Verification Gate

**Purpose**: Repository-wide verification across all linters, type checks, and tests.

- [X] T015 Run full verification gate: `pnpm lint && pnpm type-check && pnpm test && pnpm build` to confirm zero warnings or errors

---

## Dependencies & Execution Order

### Phase Dependencies
- **Phase 1 (Setup)**: Can start immediately.
- **Phase 2 (Foundational)**: Depends on Phase 1 completion.
- **Phase 3 (User Story 1 - P1 MVP)**: Depends on Phase 2 completion.
- **Phase 4 (User Story 2 - P2)**: Can run after Phase 3 or in parallel with Phase 5.
- **Phase 5 (User Story 3 - P2)**: Depends on Phase 4 tab structure.
- **Phase 6 (Polish)**: Runs after all user stories are implemented.

### Parallel Opportunities
- T001 and T002 can be prepared in parallel.
- T012 test file can be written in parallel with T010/T011.

---

## Implementation Strategy: MVP First

1. **Step 1**: Complete Setup (T001) & Foundational (T002).
2. **Step 2**: Implement User Story 1 (T003–T009) to deliver the critical manual confirmation and auto-send tagging MVP.
3. **Step 3**: Implement User Story 2 (T010–T011) to add the 2 tabs with count headers.
4. **Step 4**: Implement User Story 3 (T012–T014) to enhance completed tab details and new tab link.
5. **Step 5**: Execute full verification gate (T015).
