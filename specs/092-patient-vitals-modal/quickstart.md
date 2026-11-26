# Quickstart Validation: Patient Vitals Modal, Abdominal Measurements & Appointment Integration

**Branch**: `092-patient-vitals-modal` | **Date**: 2026-11-25 | **Status**: Complete

---

## Scenario 1: Record Vitals from Open Patient Profile (Auto-Set Patient)

### Goal
Prove that opening the Add Vitals modal from `/admin/patients/[id]?section=vitals` auto-locks the patient and records both abdominal and medical vitals with real-time computations.

### Steps
1. Navigate to `/admin/patients/PAT-2026-00008?section=vitals`.
2. Click the new button **"تسجيل علامات حيوية"** (`+ Add Vitals`) in the `PatientVitalsTable` header.
3. Verify that the modal opens with `cre vira (PAT-2026-00008)` locked in the patient banner, and no manual search combobox is displayed.
4. Fill in the values:
   - Weight: `80` kg
   - Height: `170` cm
   - Upper Waist: `82` cm
   - Lower Waist: `92` cm
5. **Observe Live Computations**:
   - BMI immediately displays `27.68` (`Overweight` / `زيادة وزن`).
   - Average Waist (المتوسط) immediately computes to `87.0 cm` with label `(يحسب تلقائي)`.
   - WHtR displays `0.51` with `Elevated Risk` (`مخاطر حشوية مرتفعة`).
6. Fill in Medical Vitals:
   - BP: `125 / 82` mmHg
   - RBS: `105` mg/dL
   - HR (Pulse): `74` bpm
   - RR: `16` breaths/min
   - Temp: `36.8` °C
   - Notes: `فحص دوري واستقرار في المؤشرات الحيوية`
7. Click **"حفظ القياسات"** (`Save Vitals`).
8. **Expected Outcome**:
   - Success toast appears.
   - Modal closes.
   - `PatientVitalsTable` updates immediately showing the new record with all waist circumferences and medical vitals.
   - No infinite revalidation loop or disconnect in notifications SSE stream.

---

## Scenario 2: Generic Vitals Modal (Reusable Patient Search Combobox)

### Goal
Prove that when the dialog is invoked without a pre-set patient, it seamlessly integrates the canonical `PatientSearchCombobox`.

### Steps
1. Open `PatientVitalSignsDialog` without passing `patient`.
2. Verify the canonical `PatientSearchCombobox` is rendered.
3. Search for `محمود` or enter `PAT-2026-00007`.
4. Select the patient, fill in weight/height and submit.
5. **Expected Outcome**:
   - Vitals are recorded against the selected patient cleanly.

---

## Scenario 3: Appointment Desk Vitals Trigger & Modal

### Goal
Prove that appointments display an interactive vitals status trigger, and the modal allows inspecting and recording visit vitals.

### Steps
1. Navigate to `/admin/appointments`.
2. Inspect the action buttons in any appointment row.
3. Observe `AppointmentVitalsTrigger`:
   - If vitals exist for this appointment: green checkmark badge (`العلامات الحيوية ✓`).
   - If not yet recorded: neutral button (`العلامات الحيوية`).
4. Click `AppointmentVitalsTrigger`.
5. Observe `AppointmentVitalsModal`:
   - Shows patient header and appointment date/time.
   - Shows appointment vitals card (or alert that vitals are pending).
   - Shows chronological table of patient's past vitals.
   - Click "تسجيل علامات حيوية للموعد الآن".
   - Submit vitals.
6. **Expected Outcome**:
   - Record is saved with `appointment = appt.id`.
   - Modal refreshes to show the appointment vitals card.
   - Trigger badge in the appointment directory turns green with checkmark.

---

## Scenario 4: Automated Test Gate

Execute unit and integration tests:
```bash
pnpm test src/modules/care/domain/__tests__/vitals-calculation.test.ts
pnpm test src/components/vitals/__tests__/AppointmentVitalsModal.test.tsx
pnpm type-check
pnpm lint
```
**Expected Outcome**: All tests green, zero TypeScript errors, zero lint warnings.
