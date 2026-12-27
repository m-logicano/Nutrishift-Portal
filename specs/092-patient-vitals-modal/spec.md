# Feature Specification: Patient Vitals Modal, Abdominal Measurements, Medical Vitals & Appointment Integration

**Feature Branch**: `092-patient-vitals-modal`  
**Created**: 2026-11-25  
**Status**: Draft  
**Input**: "in poatient vitals view in poatient progiel need to create add modal ( use resualble modla fore addiogn vitals be autot swettign patient for open progile ) @ - need to make محيط البطن العلوي - السفلي - المتوسط ( يحسب تلقائي ) >> these measurements 4 - want to add medical vitals > bp RBS - Hr - RR - Temp - 3 - need to add icon pt in appoitment view to have modal simialr to assent but for virtal to shwo patient vitla and allow addign and check if there is vial related to this appoitment. make sure use resuabke compoent if patioent slelection"

---

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Reusable Patient Vitals Modal in Patient Profile (Priority: P1)

As a clinical nutritionist or clinic nurse viewing a patient's profile dossier (`/admin/patients/[id]?section=vitals`), I want to click an "Add Vitals" button to open a dedicated modal where the open patient is automatically pre-set and locked, so that I can immediately record their anthropometric and clinical measurements without searching or risking recording against the wrong patient.

**Why this priority**: Core workflow enhancement saving clinical time and preventing patient misidentification during consultation.

**Independent Test**: Open any patient dossier (e.g. `/admin/patients/PAT-2026-00008?section=vitals`), click "تسجيل علامات حيوية", verify patient name and ID are pre-locked in the modal banner, submit a record, and verify the record appears immediately in `PatientVitalsTable` without full-page remount.

**Acceptance Scenarios**:
1. **Given** an open patient profile for `PAT-2026-00008`, **When** clicking "تسجيل علامات حيوية", **Then** the modal opens with `PAT-2026-00008` locked as the target patient, hiding or disabling manual patient search.
2. **Given** generic modal usage (without an open patient profile), **When** opening the dialog, **Then** the canonical reusable `PatientSearchCombobox` component is presented for searchable patient selection.
3. **Given** successful submission, **When** the modal closes, **Then** the patient vitals section is refreshed via HTTP GET route handler without triggering App Router Server Action revalidation loops.

---

### User Story 2 - Abdominal Circumference Measurements Engine (Priority: P1)

As a dietitian or medical practitioner, I want to input upper abdomen (محيط البطن العلوي) and lower abdomen (محيط البطن السفلي) circumferences in centimeters, and have the average/mid abdomen (محيط البطن المتوسط) calculated automatically, so that visceral fat distribution and Waist-to-Height Ratio (WHtR) are computed accurately.

**Why this priority**: Essential clinical metric for metabolic syndrome and central obesity assessment in clinical nutrition.

**Independent Test**: Enter `upperWaist = 80` and `lowerWaist = 90`. Verify the mid-waist field automatically updates to `85.0 cm` with a clear `(يحسب تلقائي)` indicator, and Waist-to-Height Ratio adjusts accordingly with visceral risk classification.

**Acceptance Scenarios**:
1. **Given** upper waist `80 cm` and lower waist `90 cm`, **When** both fields are filled, **Then** average/mid abdomen automatically calculates to `85 cm` (`(80 + 90) / 2`).
2. **Given** an entered height of `170 cm` and mid abdomen of `85 cm`, **When** evaluated, **Then** WHtR calculates as `0.50` and is classified as `Elevated` visceral risk.
3. **Given** submission, **When** persisting to ERPNext `Vital Signs`, **Then** `upper_waist`, `lower_waist`, and `mid_waist` are stored cleanly in native and provisioned custom fields.

---

### User Story 3 - Medical Vitals Ingestion (BP, RBS, HR, SpO₂, RR, Temp) (Priority: P2)

As a clinic staff member, I want to record vital signs including Blood Pressure (SBP/DBP), Random Blood Sugar (RBS), Heart Rate (HR/Pulse), Oxygen Saturation (SpO₂ %), Respiratory Rate (RR), and Body Temperature (Temp), so that full medical telemetry is tracked in the patient's clinical record and synchronized with ERPNext.

**Why this priority**: Ensures comprehensive medical assessment alongside nutritional anthropometrics during patient visits.

**Independent Test**: Submit a record with BP `120/80 mmHg`, RBS `110 mg/dL`, HR `72 bpm`, SpO₂ `98%`, RR `16 breaths/min`, Temp `37.0 °C`. Verify values are validated, persisted to ERPNext `Vital Signs`, and displayed in the patient's vitals ledger with SpO₂ shown before RR.

**Acceptance Scenarios**:
1. **Given** BP `145/95`, **When** entered, **Then** the system flags Stage 1/2 hypertension threshold indicators.
2. **Given** RBS `110 mg/dL`, HR `72`, SpO₂ `98`, RR `16`, Temp `37.0`, **When** submitted, **Then** fields are mapped to ERPNext `bp_systolic`, `bp_diastolic`, `rbs`, `pulse`, `spo2`, `respiratory_rate`, and `temperature`.
3. **Given** missing optional medical vitals, **When** only weight and height are submitted, **Then** the record saves successfully without failing boundary schemas.

---

### User Story 4 - Appointment Vitals Trigger & Inspection Modal (Priority: P2)

As a clinic receptionist or doctor viewing the appointments desk (`/admin/appointments` or patient profile appointments list), I want to see an interactive vitals icon/badge next to each appointment row that indicates whether vitals have been recorded for this appointment, and opens an appointment-specific vitals modal to inspect records, view historical trends, and add vitals tied to that appointment.

**Why this priority**: Enables front-desk triage and clinical consultation workflows where vitals are taken per visit and directly correlated to the appointment.

**Independent Test**: View `/admin/appointments`. Click the vitals icon for an appointment without vitals (amber/slate state). Verify the modal displays an alert that no vitals exist for this appointment and offers a "Record Vitals" form pre-filling the patient and linking the `appointmentId`. Record vitals, close, and verify the icon turns emerald with a checkmark.

**Acceptance Scenarios**:
1. **Given** an appointment with linked vitals in ERPNext (`appointment = appt.id`), **When** the directory loads, **Then** the vitals trigger shows a completed/emerald badge with checkmark.
2. **Given** an appointment without linked vitals, **When** the directory loads, **Then** the vitals trigger shows a neutral action button ("العلامات الحيوية").
3. **Given** clicking the trigger, **When** `AppointmentVitalsModal` opens, **Then** it renders:
   - Appointment Vitals Card (current visit measurements if present, or "No vitals yet" prompt).
   - Patient Historical Vitals (previous records for clinical trend comparison).
   - Add Vitals Form pre-bound to this patient and `appointmentId`.

---

## Edge Cases

- **Zero or negative values**: Weight, height, or waist values $\le 0$ must be rejected with loud inline validation errors.
- **Single waist input**: If only upper waist is entered and lower waist is empty (or vice versa), mid-waist falls back to the entered value or remains uncomputed without dividing by 2 or crashing.
- **Unlinked appointment vitals**: If a vital sign was recorded on the same calendar day for the same patient but lacks an explicit `appointment` link, the modal detects and associates it as candidate visit vitals.
- **Network / ERPNext timeout**: The modal catches API errors loudly, displays user-friendly Arabic/English messages, and keeps entered form state intact for retry.

---

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: System MUST provide a reusable `PatientVitalSignsDialog` modal adhering to the Nutrishift light clinical theme (`#1C3B2B` forest green, `#C59B48` ochre, `#FFFFFF` surface).
- **FR-002**: When `patient` is passed to `PatientVitalSignsDialog`, the system MUST lock the patient and hide manual search. When `patient` is omitted, the system MUST use canonical `PatientSearchCombobox`.
- **FR-003**: System MUST compute Mid/Average Abdomen Circumference automatically when Upper and Lower Abdomen circumferences are provided: $\text{midWaist} = (\text{upperWaist} + \text{lowerWaist}) / 2$.
- **FR-004**: System MUST accept and validate medical vitals: Systolic BP, Diastolic BP, RBS (mg/dL), HR/Pulse (bpm), Oxygen Saturation SpO₂ (integer `50–100%`, displayed before RR), RR (breaths/min), and Temp (°C).
- **FR-005**: System MUST persist all anthropometric and medical vitals to ERPNext `Vital Signs` using standard fields (`patient`, `appointment`, `signs_date`, `signs_time`, `weight`, `height`, `bmi`, `pulse`, `respiratory_rate`, `temperature`, `bp_systolic`, `bp_diastolic`) and provisioned custom fields (`upper_waist`, `lower_waist`, `mid_waist`, `rbs`, `spo2`).
- **FR-006**: System MUST add an "Add Vitals" button in `PatientVitalsTable` inside the patient profile workspace (`/admin/patients/[id]?section=vitals`).
- **FR-007**: System MUST add `AppointmentVitalsTrigger` in `AppointmentsDirectory` and `PatientAppointmentsList` rows, showing appointment vitals completion status.
- **FR-008**: System MUST provide `AppointmentVitalsModal` allowing inspection of appointment-linked vitals, review of patient historical vitals, and recording new vitals linked to `appointmentId`.

---

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: Staff can record complete vitals for an open patient profile in under 30 seconds without re-typing or searching the patient.
- **SC-002**: Average Abdomen Circumference and BMI calculate in 0ms client-side upon entering inputs.
- **SC-003**: 100% of recorded vitals persist to ERPNext `Vital Signs` without HTTP 417 schema rejections.
- **SC-004**: Appointments with linked vitals display an immediate visual completion badge in the appointment directory.
