# Feature Specification: Appointment Lifecycle Harmonization & Loud Error Handling

**Feature Branch**: `010-appointment-lifecycle-fix`  
**Created**: 2026-11-04  
**Status**: Ready for Implementation  
**Input**: Harmonize appointment lifecycle transitions between AppointmentStatusBtn and PatientQuickCardModal with loud error handling and ERPNext status alignment

---

## 1. Context & Problem Statement

In the clinic reception and doctor queue views, transitioning appointment statuses fails and causes confusing UI behavior:

1. **ERPNext Status Field Rejection**:
   - In ERPNext Healthcare, `Patient Appointment`'s `status` Select field only includes: `Scheduled`, `Open`, `Confirmed`, `Checked In`, `Checked Out`, `Closed`, `Cancelled`, `No Show`.
   - The portal introduces `In Examination` as a domain status. Updating an appointment to `In Examination` causes ERPNext validation errors or drops the update, reverting to previous status.

2. **Silent Failure & Rollback (Violating Rule §1: Fail Loud)**:
   - In `AppointmentStatusBtn.tsx`, when `updateAppointmentStatusAction` fails, it executes:
     ```tsx
     if (!res.success) {
       setLocalStatus(previousStatus);
       onStatusChange?.(previousStatus);
     }
     ```
   - It silently catches the error, rolls back the optimistic status to `Scheduled`, and renders `تسجيل الحضور` again without showing any alert or error toast to the receptionist.

3. **Conflicting UI Terminology & Action Mappings**:
   - In `PatientQuickCardModal.tsx`, a button labeled `إدخال للكشف` (Admit to Examination) calls `handleQueueStatusChange('Checked In')`.
   - Meanwhile in `AppointmentStatusBtn.tsx`, `Checked In` represents reception attendance (`تسجيل الحضور`), and `إدخال للكشف` transitions to `In Examination`.
   - This creates semantic dissonance: clicking "إدخال للكشف" in one modal performs "تسجيل الحضور", while clicking it on the table attempts an unsupported ERPNext status change.

---

## 2. Goals & Success Criteria

1. **Rule §1 (Fail Loud) Compliance**:
   - When an appointment status transition fails, the error message **must surface visibly** to the user via toast/banner notification. Never silently revert.
2. **ERPNext Dual-Field Harmonization**:
   - Standard Frappe Healthcare restricts `Patient Appointment.status` to standard values (`Scheduled`, `Checked In`, `Closed`, etc.).
   - Use a dedicated custom field `custom_clinical_status` (`Waiting`, `In Examination`, `Completed`) created via `scripts/erpnext-finance/05-create-clinical-status-custom-field.js` while maintaining standard `status = 'Checked In'` during examination. This preserves native ERPNext healthcare invariants without throwing validation errors.
   - MariaDB `DATETIME` fields (including `custom_check_in_timestamp`) must strictly follow the `YYYY-MM-DD HH:mm:ss` format anchored in clinic timezone (`Africa/Cairo`).
3. **Unified Component Semantics**:
   - Harmonize `AppointmentStatusBtn.tsx`, `PatientQuickCardModal.tsx`, and `LiveQueueBoard.tsx` with unified state guards and action labels:
     - **Stage 1 (Scheduled/Open)**: `تسجيل الحضور` -> transitions to `Checked In`.
     - **Stage 2 (Checked In)**: `إدخال للكشف` -> transitions to `In Examination`.
     - **Stage 3 (In Examination)**: `إنهاء الكشف` -> transitions to `Closed`.
4. **Resilient Server Action**:
   - `updateAppointmentStatusAction` in `src/actions/admin.ts` validates transitions against domain guards before sending to ERPNext, logging context on failure and returning actionable Arabic error messages.

---

## 3. User Scenarios & Acceptance Criteria

### User Story 1 - Loud Error Handling & UI Notification (Priority: P1) 🎯 MVP

As a receptionist or clinic admin, when a status update fails on any appointment button or modal, I want to see an immediate, clear error message, so that I am never left wondering why the status reverted.

- **AC 1.1**: If `updateAppointmentStatusAction` returns `{ success: false, error: ... }`, `AppointmentStatusBtn` displays a prominent error toast with the exact error message and does not mask the error.
- **AC 1.2**: In `PatientQuickCardModal`, if a status transition fails, the error message is displayed in the modal's error banner.
- **AC 1.3**: During pending async transitions, all status buttons display a loading spinner and are disabled to prevent duplicate concurrent transitions.

---

### User Story 2 - Harmonize Lifecycle Semantics Across Components (Priority: P1)

As a receptionist or doctor, I want consistent buttons and labels across the Appointments Directory, Quick Card Modal, and Live Queue Board.

- **AC 2.1**: In `PatientQuickCardModal`, the button transitioning to `Checked In` is labeled `تسجيل الحضور` (Check-In) instead of `إدخال للكشف`.
- **AC 2.2**: In `PatientQuickCardModal`, an `إدخال للكشف` button is enabled when status is `Checked In`, transitioning the appointment to `In Examination`.
- **AC 2.3**: In `AppointmentStatusBtn`, the progression strictly follows: `تسجيل الحضور` (`Checked In`) -> `إدخال للكشف` (`In Examination`) -> `إنهاء الكشف` (`Closed`).

---

### User Story 3 - ERPNext Dual-Field Customization & Persistence (Priority: P1)

As a developer/system administrator, I want ERPNext to persist clinic room statuses via `custom_clinical_status` and enforce MariaDB-compliant datetime formats, so that ERPNext and Nutrishift Portal stay synchronized without schema or SQL exceptions.

- **AC 3.1**: Script `scripts/erpnext-finance/05-create-clinical-status-custom-field.js` creates `custom_clinical_status` (`Waiting\nIn Examination\nCompleted`) on `Patient Appointment`.
- **AC 3.2**: In `src/modules/admin/appointment-desk.ts`, `updateAppointmentStatus` safely maps `In Examination` to `{ status: 'Checked In', custom_clinical_status: 'In Examination' }` and records `custom_check_in_timestamp` in `YYYY-MM-DD HH:mm:ss` format.
