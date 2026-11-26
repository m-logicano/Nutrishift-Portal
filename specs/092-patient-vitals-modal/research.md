# Research & Technical Decisions: Patient Vitals Modal & Appointment Integration

**Branch**: `092-patient-vitals-modal` | **Date**: 2026-11-25 | **Status**: Complete

---

## 1. ERPNext Vital Signs Field Mapping & Native Schema Audit

### Decision
Utilize standard ERPNext Healthcare `Vital Signs` fields for core medical vitals, alongside verified custom fields:
- Standard fields: `patient`, `appointment` (Link: Patient Appointment), `signs_date`, `signs_time`, `weight`, `height`, `bmi`, `pulse` (Heart Rate), `respiratory_rate` (RR), `temperature` (Temp), `bp_systolic`, `bp_diastolic`, `vital_signs_note`, `nutrition_note`.
- Custom fields: `upper_waist` (Float, cm), `lower_waist` (Float, cm), `mid_waist` (Float, cm - provisioned), `rbs` (Float, mg/dL - provisioned), `waist_to_height_ratio` (Float), `bmi_class` (Select).

### Rationale
Per Constitution Principle IV and Architectural Error Log Rule 14, we audited live ERPNext before touching code:
1. `appointment`, `pulse`, `respiratory_rate`, `temperature`, `bp_systolic`, `bp_diastolic` are native standard fields on Frappe Healthcare's `Vital Signs` DocType.
2. `mid_waist` and `rbs` were verified and provisioned via standard Frappe Custom Field API endpoints (`dt: 'Vital Signs'`), guaranteeing that querying or posting them produces zero HTTP 417 "Field not permitted in query" errors.
3. Summary text in `vital_signs_note` preserves human-readable clinical summaries for third-party or legacy viewers.

### Alternatives Considered
- *Storing all medical vitals in JSON or text note only*: Rejected because structured quantitative tracking and trend charts require typed scalar fields in ERPNext.
- *Creating custom doc types for visit vitals*: Rejected because ERPNext already provides `Vital Signs` natively linked to `Patient Appointment` and `Patient`.

---

## 2. Reusable Modal vs Inline Drawer Pattern

### Decision
Create `PatientVitalSignsDialog.tsx` as a centered Dialog modal following the Nutrishift light clinical design tokens (`#1C3B2B` forest green, `#C59B48` ochre accents, `#FFFFFF` card, light `#F9F8F6` input background).
- When a `patient` object is passed (e.g., from `PatientProfileWorkspace` or `AppointmentVitalsModal`), the patient is pre-set and locked with a patient banner, omitting the search input.
- When `patient` is omitted, the modal renders the canonical reusable `PatientSearchCombobox` (`src/components/admin/PatientSearchCombobox.tsx`) as instructed by the user.

### Rationale
- The existing `QuickVitalsEntryDrawer.tsx` was an unextracted right drawer tightly coupled to `VitalsLedgerView.tsx`, forcing staff to manually search for patients even when already on a patient's chart.
- A unified dialog modal can be invoked from:
  1. Patient Profile vitals tab (patient locked).
  2. Appointment Vitals modal (patient and appointment locked).
  3. Clinic Care Ledger / Quick Actions (patient searchable).
- Respects Rule 12 & Rule 13 (Design Token & Canonical Form Controls).

### Alternatives Considered
- *Duplicating dialog code across patient profile and appointment view*: Rejected per DRY and Single Responsibility.
- *Keeping the side-drawer*: A centered modal offers better focus, clear sectioning (Anthropometrics, Abdominal Circumferences, Medical Vitals), and matches `AppointmentAssessmentsModal`.

---

## 3. Abdominal Circumferences Calculation Engine

### Decision
Calculate Mid/Average Abdomen Circumference automatically in real-time on the client:
$$\text{midWaist} = \frac{\text{upperWaist} + \text{lowerWaist}}{2}$$
- Computed using `computeClinicalMetrics` in `src/modules/clinical/formulas.ts` and `computeVitalsPreview` in `src/modules/care/domain/vitals-classifier.ts`.
- Form UI displays the calculated value with a `(يحسب تلقائي)` badge, allowing the user to view the computed value immediately.
- Waist-to-Height Ratio (WHtR) uses `midWaist` (with fallback to `lowerWaist` or `upperWaist`).

### Rationale
- Clinical nutritionists require separate upper abdomen (epigastric/diaphragmatic) and lower abdomen (umbilical/iliac) circumferences for visceral fat distribution analysis.
- Auto-computing the average eliminates manual arithmetic errors and ensures standardized WHtR and visceral risk indexing.

### Alternatives Considered
- *Requiring manual input of all three*: Causes friction and arithmetic discrepancy.
- *Only computing on the server*: Creates lag and prevents instant visual feedback during physical intake.

---

## 4. Appointment Vitals Linkage & Status Hydration

### Decision
1. **Linkage**: ERPNext `Vital Signs` has a native `appointment` link field. When vitals are recorded from `AppointmentVitalsModal`, `appointment: appointmentId` is passed directly.
2. **Hydration**: In `getAppointmentsList` (`appointment-desk.ts`), when fetching a list of appointments for `/admin/appointments`, batch-query ERPNext for existing `Vital Signs` where `appointment in appointmentIds` (in a single query alongside `assessmentSummaries`), setting `hasVitals: true` and `vitalsRecordId`.
3. **UI Trigger**: `AppointmentVitalsTrigger.tsx` renders on each appointment row. If `hasVitals` is true, it displays an emerald checkmark badge; if false, a clean outline button. Clicking opens `AppointmentVitalsModal`.

### Rationale
- High performance: $O(1)$ batched hydration instead of $N$ waterfall network calls.
- Staff can immediately see on the appointment list which arrived patients have completed triage vitals.

### Alternatives Considered
- *Querying vitals individually inside each appointment card on client mount*: Rejected as a classic client waterfall anti-pattern.
- *Checking solely by patient and date*: Explicit `appointment` foreign key is cleaner and authoritative; date match is kept only as an intelligent fallback.

---

## 5. View State Synchronization Without Mutation Loops (Rule 15 Compliance)

### Decision
When vitals are saved from `PatientProfileWorkspace`:
- Update local React state in the workspace immediately with the saved record.
- Re-fetch section vitals via HTTP `GET /api/admin/patients/[id]/sections?section=vitals` with `AbortController`.
- Never call a `'use server'` action in `useEffect`.

### Rationale
Prevents Next.js Server Action router revalidation (`POST` -> `GET`), avoiding the infinite revalidation loops and SSE stream teardowns documented in Error Case #008.
