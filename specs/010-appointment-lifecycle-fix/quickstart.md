# Quickstart / Manual Verification: Appointment Lifecycle

## Scenarios to Verify

### Scenario 1: Step-by-Step Happy Path Progression
1. Open `/admin/appointments`.
2. Locate a `Scheduled` appointment.
3. Click `تسجيل الحضور` -> changes to `Checked In` (Waiting Room).
4. Click `إدخال للكشف` -> changes to `In Examination` (Doctor Room).
5. Click `إنهاء الكشف` -> changes to `مكتمل` (Closed badge).

### Scenario 2: Fail Loud Verification
1. Disconnect network or trigger invalid status transition.
2. In `AppointmentStatusBtn.tsx`, observe that an error toast appears with the exact failure message, and does not silently rollback without visual notification.
3. In `PatientQuickCardModal.tsx`, observe that any error appears prominently in the modal banner.

### Scenario 3: Quick Card Modal Consistency
1. Open a patient with an appointment in `Scheduled` status.
2. Verify button `تسجيل الحضور` is enabled.
3. Click it -> appointment transitions to `Checked In`.
4. Observe `إدخال للكشف` becomes active.
5. Click `إدخال للكشف` -> appointment transitions to `In Examination`.
