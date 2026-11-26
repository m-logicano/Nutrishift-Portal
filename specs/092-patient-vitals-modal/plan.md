# Implementation Plan: Patient Vitals Modal, Abdominal Measurements, Medical Vitals & Appointment Integration

**Branch**: `092-patient-vitals-modal` | **Date**: 2026-11-25 | **Spec**: [Feature Specification](./spec.md)

**Input**: Feature specification from `specs/092-patient-vitals-modal/spec.md`

---

## Summary

Deliver an end-to-end clinical vitals management enhancement:
1. **Reusable Vitals Modal (`PatientVitalSignsDialog.tsx`)**: Modal conforming to Nutrishift's light clinical design tokens (`#1C3B2B` / `#C59B48` / `#FFFFFF`). When opened from the patient profile, the open patient is auto-set and locked; when opened in generic mode, it integrates the canonical `PatientSearchCombobox`.
2. **Abdominal Measurements Engine**: Captures Upper and Lower Abdomen circumferences (cm) and automatically computes the Average/Mid Abdomen circumference ($\frac{\text{upper} + \text{lower}}{2}$) and WHtR in real-time, syncing to native and provisioned custom fields on ERPNext `Vital Signs`.
3. **Medical Vitals Ingestion**: Accepts Blood Pressure (SBP/DBP), Random Blood Sugar (RBS), Heart Rate (HR/Pulse), Respiratory Rate (RR), and Temperature (Temp), mapping directly to standard and verified ERPNext fields.
4. **Appointment Desk Vitals Integration**: Adds `AppointmentVitalsTrigger` on appointment rows with live completion badges, and `AppointmentVitalsModal` to inspect appointment-linked measurements, examine patient historical vitals, and record new vitals bound to `appointmentId`.

---

## Technical Context

**Language/Version**: TypeScript 5.x (`strict: true`)  
**Primary Dependencies**: Next.js 16 (App Router), React 19, Tailwind CSS 4, Radix UI Dialog, Lucide React, Zod  
**Storage**: ERPNext Healthcare v15 (`Vital Signs` DocType with standard fields and provisioned `mid_waist` + `rbs` custom fields)  
**Testing**: Vitest (`pnpm test`), React Testing Library  
**Target Platform**: Web (Responsive Desktop & Tablet Clinical Portal)  
**Project Type**: Healthcare/Clinical SaaS Web Application  
**Performance Goals**: Client-side metric computation in <10ms; batched appointment vitals hydration in single query  
**Constraints**: Zero silent fallbacks (Rule 1); No hardcoded values (Rule 2); No Server Action read loops in `useEffect` (Rule 15); Strict light clinical design tokens (Rule 13); Zero unprovisioned query fields (Rule 14).

---

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

| Principle | Status | Compliance Details |
|---|---|---|
| **I. Fail Loud** | PASS | All inputs validated with Zod at form and action boundaries. API errors surface immediately via explicit toasts/alerts. |
| **II. No Hardcoded Values** | PASS | All bilingual strings centralized in `src/copy/care.ts`, `src/copy/patient-profile.ts`, `src/copy/appointments.ts`. Thresholds in `src/config/care.ts`. |
| **III. Plan Before Act** | PASS | Spec, research, data model, contracts, and plan documented and acknowledged. |
| **IV. Non-Destructive External Integration** | PASS | Uses standard ERPNext `Vital Signs` DocType fields and non-destructive `Custom Field` records (`mid_waist`, `rbs`). Zero vendor core monkey-patching. |
| **V. SOLID & View-Component Separation** | PASS | Dialogs, triggers, and tables decoupled as reusable components in `src/components/`. Workspace and pages retain pure layout orchestration. |
| **VI. Strict Type Safety** | PASS | `strict: true`, zero `any`, Zod schemas for `QuickVitalsInputSchema` and `VitalSignsDocSchema`. |
| **VII. Test-Driven Verification** | PASS | Co-located unit/integration tests for domain calculations and appointment vitals modal. Full verification gate mandatory. |
| **Rule 15: Read Warming Protocol** | PASS | Workspace vitals refresh uses HTTP `GET /api/admin/patients/[id]/sections?section=vitals` Route Handler, completely avoiding Server Action revalidation loops. |

---

## Project Structure

### Documentation (this feature)

```text
specs/092-patient-vitals-modal/
├── spec.md              # Feature specification
├── plan.md              # This file
├── research.md          # Technical research & decisions
├── data-model.md        # Entities, schemas & state transitions
├── contracts/           # Component and service contracts
│   ├── vitals-modal.contract.ts
│   └── appointment-vitals.contract.ts
├── quickstart.md        # Validation scenarios
└── tasks.md             # Tasks (Phase 2 output)
```

### Source Code

```text
src/
├── actions/
│   └── care.ts                                          # recordQuickVitalsAction, getAppointmentVitalsAction
├── components/
│   ├── admin/
│   │   ├── AppointmentsDirectory.tsx                    # Injects AppointmentVitalsTrigger & AppointmentVitalsModal
│   │   ├── care/
│   │   │   └── PatientVitalSignsDialog.tsx              # Canonical Reusable Vitals Modal (with PatientSearchCombobox fallback)
│   │   └── patients/
│   │       ├── PatientAppointmentsList.tsx              # Injects AppointmentVitalsTrigger
│   │       └── PatientVitalsTable.tsx                   # Adds "Add Vitals" button + enhanced waist & medical columns
│   └── vitals/
│       ├── AppointmentVitalsTrigger.tsx                 # Trigger button on appointment rows
│       ├── AppointmentVitalsModal.tsx                   # Modal for appointment vitals inspection & quick capture
│       └── __tests__/
│           └── AppointmentVitalsModal.test.tsx          # Component tests
├── copy/
│   ├── appointments.ts                                  # Bilingual copy for appointment vitals triggers/modal
│   ├── care.ts                                          # Bilingual copy for medical vitals & abdominal measurements
│   └── patient-profile.ts                               # Bilingual copy for vitals table additions
├── lib/
│   └── erpnext/
│       ├── services.ts                                  # getPatientVitalSigns, recordPatientVitalSigns, getAppointmentVitalSigns
│       └── types.ts                                     # VitalSignsDocSchema with new standard & custom fields
├── modules/
│   ├── admin/
│   │   └── appointment-desk.ts                          # Batch-hydrates hasVitals and vitalsRecordId
│   ├── care/
│   │   ├── domain/
│   │   │   ├── vitals.types.ts                          # VitalSignsRecord, QuickVitalsInputSchema
│   │   │   ├── vitals-classifier.ts                     # Auto-mid waist computation & WHtR preview
│   │   │   └── __tests__/
│   │   │       └── vitals-calculation.test.ts           # Domain calculation unit tests
│   │   └── infrastructure/
│   │       └── erpnext-care.gateway.ts                  # Maps and posts complete medical & abdominal payload
│   └── clinical/
│       ├── formulas.ts                                  # computeClinicalMetrics with midWaist support
│       └── types.ts                                     # AnthropometricInput with midWaist
scripts/
└── erpnext/
    └── setup-vitals-custom-fields.js                    # Reproducible custom field provisioning script
```

---

## Complexity Tracking

| Violation | Why Needed | Simpler Alternative Rejected Because |
|---|---|---|
| None | N/A | Fully complies with all constitutional rules and patterns. |
