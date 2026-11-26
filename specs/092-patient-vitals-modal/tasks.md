# Tasks: Patient Vitals Modal, Abdominal Measurements, Medical Vitals & Appointment Integration

**Input**: Design documents from `/specs/092-patient-vitals-modal/` (`spec.md`, `plan.md`, `research.md`, `data-model.md`, `contracts/`, `quickstart.md`)  
**Feature Branch**: `092-patient-vitals-modal`  
**Tests**: Unit & Component tests included per project constitution.

---

## Phase 1: Setup (Infrastructure & Schemas)

**Purpose**: Establish schemas, types, ERPNext fixtures, and centralized copy.

- [X] T001 Create reproducible custom fields setup script in `scripts/erpnext/setup-vitals-custom-fields.js` for `mid_waist` and `rbs`
- [X] T002 [P] Update domain vitals types and Zod schemas with `midWaistCm`, `pulse`, `respiratoryRate`, `temperature`, `rbs`, and `appointmentId` in `src/modules/care/domain/vitals.types.ts`
- [X] T003 [P] Update ERPNext schema definitions with `appointment`, `mid_waist`, `pulse`, `respiratory_rate`, `temperature`, `rbs` in `src/lib/erpnext/types.ts`
- [X] T004 [P] Centralize Arabic and English UI strings, input labels, error messages, and calculation hints in `src/copy/care.ts`, `src/copy/patient-profile.ts`, and `src/copy/appointments.ts`

---

## Phase 2: Foundational (Calculation Engine & Gateway)

**Purpose**: Core calculation and persistence services that all user stories depend on.

- [X] T005 [P] Update `computeClinicalMetrics` in `src/modules/clinical/formulas.ts` and `src/modules/clinical/types.ts` to compute `midWaist = (upperWaist + lowerWaist) / 2` and evaluate WHtR using `midWaist`
- [X] T006 [P] Update `computeVitalsPreview` and `isHighBloodPressure` in `src/modules/care/domain/vitals-classifier.ts` to return auto-computed `midWaistCm` and classify visceral risk
- [X] T007 Update `getPatientVitalSigns` and `recordPatientVitalSigns` in `src/lib/erpnext/services.ts` to project and save all medical and abdominal fields
- [X] T008 Update `recordQuickVitals` in `src/modules/care/infrastructure/erpnext-care.gateway.ts` to map and persist `appointment`, `mid_waist`, `pulse`, `respiratory_rate`, `temperature`, and `rbs`
- [X] T009 Add `getAppointmentVitalsAction` in `src/actions/care.ts` to fetch visit-specific vitals and patient historical records

**Checkpoint**: Foundation ready — calculation engine and ERPNext gateway support full abdominal and medical vitals.

---

## Phase 3: User Story 1 - Reusable Patient Vitals Modal in Patient Profile (Priority: P1) 🎯 MVP

**Goal**: Enable clinical staff to open a light-themed Add Vitals dialog directly from the patient profile with the target patient pre-set and locked, or use canonical `PatientSearchCombobox` when opened generically.

**Independent Test**: Load `/admin/patients/PAT-2026-00008?section=vitals`. Click "تسجيل علامات حيوية", verify patient is locked, record vitals, verify modal closes and table refreshes without Server Action revalidation loops.

- [X] T010 [US1] Build canonical reusable `PatientVitalSignsDialog` in `src/components/admin/care/PatientVitalSignsDialog.tsx` adhering to Nutrishift light clinical tokens (`#1C3B2B`/`#C59B48`), supporting locked patient banner and `PatientSearchCombobox` fallback
- [X] T011 [US1] Add "تسجيل علامات حيوية" button and empty-state CTA to `src/components/admin/patients/PatientVitalsTable.tsx`
- [X] T012 [US1] Wire `PatientVitalSignsDialog` into `src/views/admin/patients/PatientProfileWorkspace.tsx` and implement non-looping section data refresh via HTTP GET route handler

**Checkpoint**: User Story 1 functional — staff can record vitals for an open patient dossier with auto-set patient.

---

## Phase 4: User Story 2 - Abdominal Circumference Measurements Engine (Priority: P1)

**Goal**: Input Upper and Lower Abdomen circumferences and automatically compute Mid/Average Abdomen ($\frac{\text{upper} + \text{lower}}{2}$) and WHtR in real time.

**Independent Test**: Run unit tests in `vitals-calculation.test.ts`. Enter `upperWaist = 80` and `lowerWaist = 90` in dialog, confirm mid-waist live preview displays `85.0 cm (يحسب تلقائي)` and WHtR updates.

- [X] T013 [P] [US2] Add unit tests for `midWaist` calculation and WHtR evaluation in `src/modules/care/domain/__tests__/vitals-calculation.test.ts`
- [X] T014 [US2] Implement live dual-input and auto-computed mid-waist display with badge in `src/components/admin/care/PatientVitalSignsDialog.tsx`
- [X] T015 [US2] Update `src/components/admin/patients/PatientVitalsTable.tsx` columns to display Upper, Mid, and Lower waist measurements

**Checkpoint**: User Story 2 functional — abdominal circumferences compute automatically and display in table.

---

## Phase 5: User Story 3 - Medical Vitals Ingestion (BP, RBS, HR, RR, Temp) (Priority: P2)

**Goal**: Accept and validate Blood Pressure (SBP/DBP), RBS, HR, RR, and Temp, persisting them to ERPNext and displaying them in the clinical ledger.

**Independent Test**: Submit vitals with BP `120/80`, RBS `105`, HR `72`, RR `16`, Temp `36.8`. Verify values persist and render with hypertension indicators.

- [X] T016 [P] [US3] Add unit tests for BP hypertension classification and medical vitals input schema validation in `src/modules/care/domain/__tests__/vitals-calculation.test.ts`
- [X] T017 [US3] Add structured medical vitals input fields (SBP/DBP, RBS, HR, RR, Temp) with clinical unit badges in `src/components/admin/care/PatientVitalSignsDialog.tsx`
- [X] T018 [US3] Add medical vitals column/badges (BP, RBS, Pulse, Temp) in `src/components/admin/patients/PatientVitalsTable.tsx`

**Checkpoint**: User Story 3 functional — full medical telemetry tracked alongside nutrition metrics.

---

## Phase 6: User Story 4 - Appointment Desk Vitals Trigger & Modal (Priority: P2)

**Goal**: Provide interactive vitals status trigger on appointment rows and dedicated appointment vitals modal for visit inspection and on-the-spot recording.

**Independent Test**: In `/admin/appointments`, click `AppointmentVitalsTrigger` for an appointment. Modal shows appointment status, patient past vitals, and allows recording new vitals linked to `appointmentId`.

- [X] T019 [P] [US4] Implement batched `hasVitals` and `vitalsRecordId` hydration in `getAppointmentsList` inside `src/modules/admin/appointment-desk.ts`
- [X] T020 [P] [US4] Create `AppointmentVitalsTrigger` component in `src/components/vitals/AppointmentVitalsTrigger.tsx` with completion status badge
- [X] T021 [US4] Create `AppointmentVitalsModal` component in `src/components/vitals/AppointmentVitalsModal.tsx` showing visit vitals, past history, and embedded quick entry
- [X] T022 [US4] Inject `AppointmentVitalsTrigger` and `AppointmentVitalsModal` into `src/components/admin/AppointmentsDirectory.tsx`
- [X] T023 [US4] Inject `AppointmentVitalsTrigger` and `AppointmentVitalsModal` into `src/components/admin/patients/PatientAppointmentsList.tsx`
- [X] T024 [P] [US4] Add component unit tests for trigger rendering and modal interactions in `src/components/vitals/__tests__/AppointmentVitalsModal.test.tsx`

**Checkpoint**: User Story 4 functional — front desk and clinicians have full appointment vitals correlation.

---

## Phase 7: Polish & Cross-Cutting Verification

**Purpose**: Execute full verification gate and end-to-end sanity check.

- [X] T025 Execute test suite: `pnpm test src/modules/care/domain/__tests__/vitals-calculation.test.ts` and `src/components/vitals/__tests__/AppointmentVitalsModal.test.tsx`
- [X] T026 Execute full quality gate: `pnpm lint && pnpm type-check && pnpm test && pnpm build`
