# Tasks: Appointment Lifecycle Harmonization & Loud Error Handling

**Input**: Design documents from `specs/010-appointment-lifecycle-fix/`  
**Prerequisites**: `spec.md`, `plan.md`, `research.md`, `data-model.md`, `quickstart.md`  

---

## Phase 1: Setup & ERPNext DocType Harmonization (Priority: P1)

**Purpose**: Ensure ERPNext's `Patient Appointment` DocType natively accepts `In Examination`.

- [x] T001 Create `scripts/erpnext-finance/05-update-appointment-status-options.js` to create or update the Frappe Property Setter for `Patient Appointment`'s `status` field options to include `In Examination`.
- [x] T002 Execute `scripts/erpnext-finance/05-update-appointment-status-options.js --execute` against ERPNext to apply the status options live.

---

## Phase 2: Domain State Guards & Resilient Server Action (Priority: P1) 🎯 MVP

**Purpose**: Guard transitions in the backend and surface loud, actionable error messages.

- [x] T003 Update `updateAppointmentStatus` in `src/modules/admin/appointment-desk.ts` to surface the exact Frappe error message when a status update fails instead of masking it with a generic string.
- [x] T004 Update `updateAppointmentStatusAction` in `src/actions/admin.ts` to validate the transition using state guards and return actionable Arabic error messages when validation fails.
- [x] T005 Update unit tests in `test/appointment-state-guards.test.ts` to verify the state transitions: `Scheduled` -> `Checked In` -> `In Examination` -> `Closed`, including invalid skips.

---

## Phase 3: Fail Loud UI & Harmonized Buttons (Priority: P1) 🎯 MVP

**Purpose**: Fix silent rollbacks in UI components and unify button labels across Directory and Quick Card modal.

- [x] T006 Update `AppointmentStatusBtn.tsx` to surface failure errors via an alert/toast banner, preventing silent rollbacks and notifying receptionists immediately.
- [x] T007 Update `PatientQuickCardModal.tsx` queue actions:
  - Fix button label: Change `إدخال للكشف` (which was sending `Checked In`) to `تسجيل الحضور` (Check-In).
  - Add explicit `إدخال للكشف` button that sends `In Examination` when appointment is in `Checked In` state.
  - Fix `handleQueueStatusChange` type signature to include `'In Examination'`.
  - Display error banner with loud failure message on any action failure.
- [x] T008 Update `LiveQueueBoard.tsx` to ensure stage badges and admission buttons reflect `In Examination` and `Checked In` consistently.

---

## Phase 4: Polish & Quality Gate (Priority: P1)

**Purpose**: End-to-end verification and gate execution.

- [x] T009 Run verification gate: `pnpm type-check && pnpm test && pnpm build`.
- [x] T010 Commit all changes cleanly following Git conventions.
