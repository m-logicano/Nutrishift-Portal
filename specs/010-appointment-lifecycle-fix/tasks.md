---
description: "Task list for feature 010-appointment-lifecycle-fix"
---

# Tasks: Appointment Lifecycle Harmonization & Loud Error Handling

**Input**: Design documents from `specs/010-appointment-lifecycle-fix/`  
**Prerequisites**: `spec.md`, `plan.md`, `research.md`, `data-model.md`, `contracts/appointment-lifecycle.contract.ts`, `quickstart.md`  

---

## Phase 1: Setup (ERPNext Synchronization & Domain Types)

**Purpose**: Synchronize ERPNext schema and establish shared domain types with zero ambiguity.

- [X] T001 Create synchronization script `scripts/erpnext-finance/05-create-clinical-status-custom-field.js` to ensure `custom_clinical_status` (`Waiting\nIn Examination\nCompleted`) exists on `Patient Appointment`.
- [X] T002 [P] Update domain types and schemas in `src/modules/appointments/domain/appointment.types.ts` and `src/lib/erpnext/types.ts` to include `custom_clinical_status` and `ClinicalStatus`.
- [X] T003 [P] Add unit test suite in `test/appointment-state-guards.test.ts` validating lifecycle guards, dual-field mapping logic, and MariaDB DATETIME regex format for ERPNext payload timestamps.

---

## Phase 2: Foundational (Desk Adapter Dual-Field Mapping)

**Purpose**: Core data layer that translates between ERPNext's standard Healthcare status and the Portal's clinical stages.

**⚠️ CRITICAL**: Must complete before frontend UI wiring to prevent ERPNext schema rejections.

- [X] T004 Update `getAppointmentsList` and `DeskAppointmentDocSchema` in `src/modules/admin/appointment-desk.ts` to query `custom_clinical_status` and map `In Examination` when `rec.status === 'Checked In' && rec.custom_clinical_status === 'In Examination'`.
- [X] T005 Update `updateAppointmentStatus` in `src/modules/admin/appointment-desk.ts` to implement dual-field payload mapping: send `{ status: 'Checked In', custom_clinical_status: 'Waiting', custom_check_in_timestamp: formatClinicDateTime() }` (strictly `YYYY-MM-DD HH:mm:ss` for MariaDB) on check-in, `{ status: 'Checked In', custom_clinical_status: 'In Examination' }` when admitting to exam room, and `{ status: 'Closed', custom_clinical_status: 'Completed' }` on completion.

---

## Phase 3: User Story 1 - Loud Error Handling & UI Notification (Priority: P1) 🎯 MVP

**Goal**: Ensure every status update failure immediately surfaces a visible error notification to the user, completely eliminating silent rollback per Rule §1 (Fail Loud).

**Independent Test**: Simulate an API error in `updateAppointmentStatusAction` and verify an error toast and banner appear with the exact error message while maintaining UI responsiveness.

- [X] T006 [US1] Update `updateAppointmentStatusAction` in `src/actions/admin.ts` to validate transitions against domain guards and return structured Arabic error messages with contextual logging.
- [X] T007 [US1] Update `handleStatusTransition` in `src/components/admin/AppointmentStatusBtn.tsx` to trigger `toast.error(res.error || 'فشل تحديث حالة الموعد')` when `res.success === false`.
- [X] T008 [US1] Add pending transition state handling in `src/components/admin/AppointmentStatusBtn.tsx` to disable buttons and display loading spinners during active mutations.
- [X] T009 [US1] Update `handleQueueStatusChange` in `src/components/admin/PatientQuickCardModal.tsx` to display persistent error messages in the modal's error alert block when an update fails.

---

## Phase 4: User Story 2 - Harmonize Lifecycle Semantics Across Components (Priority: P1)

**Goal**: Guarantee unified action button labels and transition paths across the Appointments Directory, Quick Card Modal, and Live Queue Board.

**Independent Test**: Navigate through `/admin/appointments` and `/admin/queue`, confirming that `Scheduled` shows `تسجيل الحضور`, `Checked In` shows `إدخال للكشف`, and `In Examination` shows `إنهاء الكشف` across all modal and table views.

- [X] T010 [US2] Update `PatientQuickCardModal.tsx` line 377 in `src/components/admin/PatientQuickCardModal.tsx` to re-label the `Checked In` trigger as `تسجيل الحضور` with `UserCheck` icon.
- [X] T011 [US2] Add a dedicated `إدخال للكشف` action button in `src/components/admin/PatientQuickCardModal.tsx` enabled when `currentAppt.status === 'Checked In'`, transitioning to `In Examination`.
- [X] T012 [US2] Add an `إنهاء الكشف` action button in `src/components/admin/PatientQuickCardModal.tsx` enabled when `currentAppt.status === 'In Examination'`, transitioning to `Closed`.
- [X] T013 [US2] Harmonize status badge labels and colors in `src/components/admin/AppointmentsDirectory.tsx` and `src/components/admin/LiveQueueBoard.tsx` for `Checked In` (Waiting Room) vs `In Examination` (Active Consultation).

---

## Phase 5: User Story 3 - Execute ERPNext Schema Sync (Priority: P1)

**Goal**: Apply the `custom_clinical_status` custom field to the live ERPNext instance to enable native persistence.

**Independent Test**: Run `node scripts/erpnext-finance/05-create-clinical-status-custom-field.js --execute` and verify HTTP 200 and successful DocType introspection.

- [X] T014 [US3] Execute `node scripts/erpnext-finance/05-create-clinical-status-custom-field.js --execute` against ERPNext and verify field creation.

---

## Phase 6: Polish & Verification Gate

**Purpose**: End-to-end testing, quality gates, and scenario verification.

- [X] T015 Run unit tests: `pnpm test test/appointment-state-guards.test.ts`.
- [X] T016 Run full verification gate: `pnpm lint && pnpm type-check && pnpm test && pnpm build`.
- [X] T017 Validate complete scenario flow per `specs/010-appointment-lifecycle-fix/quickstart.md`.

---

## Dependencies & Execution Order

### Phase Dependencies
- **Phase 1 (Setup)**: Completed.
- **Phase 2 (Foundational)**: Completed.
- **Phase 3 (User Story 1 - Fail Loud)**: Completed.
- **Phase 4 (User Story 2 - UI Harmonization)**: Completed.
- **Phase 5 (User Story 3 - ERPNext Migration)**: Completed.
- **Phase 6 (Polish)**: Completed.
