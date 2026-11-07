# Tasks: Confirmation Domain Alignment & Clinic Workflow Separation

**Feature**: `020-public-booking-and-confirmation-toggle`  
**Input**: Design documents from `specs/020-public-booking-and-confirmation-toggle/` (`spec.md`, `plan.md`, `research.md`, `data-model.md`, `contracts/public-booking.contract.ts`)  
**Status**: Ready for Implementation  

---

## Format: `[ID] [P?] [Story] Description`
- **[P]**: Can run in parallel (different files, no dependencies)
- **[Story]**: Associated User Story (US1, US2, US3)
- Include exact file paths in all descriptions

---

## Phase 1: Setup

**Purpose**: Verify repository state and ensure clean branch baseline before applying domain corrections.

- [x] T001 Verify branch context and git status in `c:\wamp64\www\Nutrishift-Portal`
- [x] T002 Inspect `src/components/admin/queue/` and `src/components/admin/AppointmentsDirectory.tsx` for confirmation references

---

## Phase 2: Foundational (Copy & Domain Contracts)

**Purpose**: Centralize localized copy and contract types for the deliberate status selector and directory actions.

- [x] T003 Update `src/copy/appointments.ts` to add copy for deliberate status selector cards (`confirmedOptionTitle`, `confirmedOptionDesc`, `pendingOptionTitle`, `pendingOptionDesc`) and directory actions (`confirmActionBtn`, `unconfirmActionBtn`, `cancelActionBtn`, `confirmSuccessNotice`, `unconfirmSuccessNotice`) in Arabic (`ar`) and English (`en`)
- [x] T004 [P] Update `src/modules/admin/appointment-desk.ts` to ensure `confirmationStatus` is consistently mapped and typed across directory fetch functions

---

## Phase 3: User Story 1 — Clean Separation of Queue View & Deliberate Booking Status Selector (Priority: P1) 🎯 MVP

**Goal**: Remove irrelevant confirmation toggles from live waiting room queue cards, and replace the casual toggle switch in booking forms with a professional, deliberate Confirmation Status Selector (`[✓ مؤكد مسبقاً]` vs `[⏳ حجز مبدئي]`).

### Tests for User Story 1
- [x] T005 [P] [US1] Create unit tests in `test/modules/appointments/confirmation-selector.test.ts` testing deliberate status selection values ('Confirmed' vs 'Unconfirmed')

### Implementation for User Story 1
- [x] T006 [P] [US1] In `src/components/admin/queue/QueueRowStripCard.tsx`, remove the `onConfirmationToggle` button and badge from Section 2, keeping the card focused exclusively on check-in, waiting telemetry, and financial payment status
- [x] T007 [P] [US1] In `src/components/admin/queue/QueuePatientCard.tsx`, remove the `onConfirmationToggle` button and badge
- [x] T008 [P] [US1] In `src/components/admin/queue/QueueSplitTicketCard.tsx`, remove the `onConfirmationToggle` button and badge
- [x] T009 [US1] In `src/components/admin/QuickAppointmentDialog.tsx`, replace the `<input type="checkbox">` switch with a deliberate Segmented Status Selector with two distinct options: `[✓ مؤكد مسبقاً]` (default) and `[⏳ حجز مبدئي - قيد التأكيد]`
- [x] T010 [US1] In `src/components/admin/QuickBookingForm.tsx`, replace the `<input type="checkbox">` switch with the matching deliberate Segmented Status Selector

**Checkpoint**: Queue view cards no longer display confirmation toggles. Booking creation dialogs present deliberate status cards instead of casual switches.

---

## Phase 4: User Story 2 — Appointments Directory Interactive Confirmation & Revert Action (Priority: P1)

**Goal**: Empower receptionists in the Appointments Directory (`/admin/appointments`) to confirm unconfirmed bookings with a single green checkmark action (`تأكيد الموعد ✓`), and provide the ability to revert (`إلغاء التأكيد`) if marked by mistake, or cancel the booking.

### Tests for User Story 2
- [x] T011 [P] [US2] Create unit tests in `test/modules/appointments/directory-confirmation-actions.test.ts` testing status transition from Unconfirmed $\rightarrow$ Confirmed and reverting Confirmed $\rightarrow$ Unconfirmed

### Implementation for User Story 2
- [x] T012 [US2] In `src/components/admin/AppointmentsDirectory.tsx`, add an interactive Confirmation Action in the appointment row:
  - For `Unconfirmed` (Soft Yellow) appointments: render a prominent green checkmark button `✓ تأكيد الموعد` that invokes `updateAppointmentConfirmationStatusAction(appt.id, 'Confirmed')`
  - For `Confirmed` appointments: render a verified badge with an action menu providing `إلغاء التأكيد (إرجاع لقيد التأكيد)` via `updateAppointmentConfirmationStatusAction(appt.id, 'Unconfirmed')` and `إلغاء الموعد`
- [x] T013 [US2] In `src/components/admin/AppointmentsDirectory.tsx`, add optimistic state updates and toast notifications for confirmation state changes so the table updates immediately without full-page reloads

**Checkpoint**: Receptionists can verify phone-confirmed patients directly from the directory with one click, or revert mistakes immediately.

---

## Phase 5: User Story 3 — Automatic Confirmation on Payment / Check-In Domain Enforcement (Priority: P2)

**Goal**: Guarantee at the domain and application level that any paid appointment or arrived patient (`Checked In`) is inherently treated and persisted as `custom_confirmation_status: 'Confirmed'`.

- [x] T014 [US3] In `src/actions/admin.ts` (`collectAppointmentPaymentAction`), ensure that when payment status transitions to `'Paid'`, `custom_confirmation_status` is automatically updated to `'Confirmed'` in ERPNext
- [x] T015 [US3] In `src/modules/appointments/infrastructure/appointment.repo.ts`, verify that `isConfirmed` evaluates true whenever `rec.custom_payment_status === 'Paid'` or `['Checked In', 'In Examination', 'Closed'].includes(rec.status)`

---

## Phase 6: Polish & Verification Gate

**Purpose**: End-to-end repository verification against project constitution and automated test suites.

- [x] T016 Run all appointment unit tests: `pnpm test test/modules/appointments/`
- [x] T017 Run full repository verification gate: `pnpm lint && pnpm type-check && pnpm test && pnpm build`
- [x] T018 Review all modified files against Constitution principles: Fail Loud, No Hardcoded Values, SOLID, Clean Code

---

## Dependencies & Execution Order

```mermaid
flowchart TD
  Phase1[Phase 1: Setup] --> Phase2[Phase 2: Foundational Copy & Contracts]
  Phase2 --> Phase3[Phase 3: US1 Queue Separation & Deliberate Selector]
  Phase2 --> Phase4[Phase 4: US2 Directory Checkmark & Revert Action]
  Phase3 --> Phase5[Phase 5: US3 Automatic Confirmation on Payment/Arrival]
  Phase4 --> Phase5
  Phase5 --> Phase6[Phase 6: Verification Gate]
```

---

## Parallel Opportunities

- **Phase 3 (US1)**:
  - `T006` (`QueueRowStripCard.tsx`), `T007` (`QueuePatientCard.tsx`), and `T008` (`QueueSplitTicketCard.tsx`) can be executed in parallel (different files, no mutual dependencies).
- **Phase 4 (US2)**:
  - `T011` (Unit test) can be written concurrently with copy updates in `T003`.

---

## Implementation Strategy (MVP First)

1. **Step 1 (US1 MVP)**: Clean up queue cards so live waiting room telemetry is clean; update booking dialogs to use deliberate state selectors.
2. **Step 2 (US2)**: Implement the checkmark confirmation button (`✓ تأكيد الموعد`) and revert dropdown in `AppointmentsDirectory.tsx`.
3. **Step 3 (US3 & Gate)**: Enforce payment auto-confirmation and pass all 48 routes in `pnpm build`.
