# Phase 0 Research: 083-patient-assessments-tabbed-filters

**Feature**: Patient Clinical Assessments 3 Tabbed View Modes & Filters Toolbar  
**Date**: 2026-11-19  
**Status**: Completed  

---

## 1. Technical Context & Findings

### Research Question 1: Form Title & Identity Resolution Strategy
- **Context**: In `PatientAssessmentLedgerEntry`, each record holds `formId: string` (e.g. `'evu5SnvQzaus'`, `'nutrishift-internal-intake'`) and `assessmentType: AssessmentType` (`'intake'`, `'weekly_checkin'`, `'monthly_reassessment'`). Currently, the UI only renders `entry.id.slice(0, 8)`.
- **Decision**: Create a centralized helper `getAssessmentDisplayMeta(formId, assessmentType, locale)` backed by `src/config/forms/seed-catalog.ts` and `src/copy/assessments.ar.ts` / `assessments.en.ts`.
- **Rationale**: Keeps form titles and platform badges dynamic, consistent across external Fillout forms and internal Nutrishift questionnaires, and 100% compliant with Constitution Principle II (No Hardcoded Values).
- **Alternatives Considered**:
  - *Inline string mapping in component*: Rejected. Violates Constitution Principle II and breaks localization.
  - *Async DB query on every render*: Rejected. Overkill for known form catalogs and would introduce loading flickers during view tab switching.

---

### Research Question 2: Vitals Delta & Longitudinal Trend Calculations
- **Context**: Doctors need to immediately see if the patient is losing weight, how much was lost since the previous visit, and how much has been lost since baseline.
- **Decision**: Implement a pure functional utility `calculateAssessmentTrajectories(assessments: readonly PatientAssessmentLedgerEntry[])`:
  1. Orders assessments chronologically ascending by `submittedAt`.
  2. Identifies the initial baseline entry (earliest `intake` or first record).
  3. Computes:
     - `deltaFromPreviousKg`: difference from the immediately preceding assessment.
     - `deltaFromBaselineKg`: cumulative difference from baseline.
     - `bmiClassification`: calculated based on WHO / clinical nutrition categories (Underweight, Normal, Overweight, Obese I, Obese II, Obese III) with corresponding badge colors.
- **Rationale**: Decouples medical math from JSX rendering, allows 100% test coverage with unit tests, and guarantees deterministic numbers across all 3 view modes.

---

### Research Question 3: State Management for Tabbed View Modes & Filters
- **Context**: The patient profile contains 7 sections (`data`, `appointments`, `documents`, `assessments`, `vitals`, `inbody`, `invoices`, `audit`). Tab 4 renders `PatientAssessmentsPanel`.
- **Decision**: 
  - Manage `activeViewMode` (`'cards' | 'ledger' | 'timeline'`) and `filters` in client component state with `useMemo` for filtering.
  - Persist `preferredAssessmentsViewMode` in `localStorage` so the user's preferred layout (cards vs. ledger vs. timeline) remains active across patient switches.
- **Rationale**: Zero network round-trips when toggling views or applying search/filters. Immediate 60fps responsiveness during clinical consultations.

---

### Research Question 4: Architectural Decomposition & SOLID Compliance
- **Context**: The existing `PatientAssessmentsPanel.tsx` is 193 lines. Adding 3 full layouts, a filter toolbar, and a preview modal directly into that file would violate Single Responsibility (Constitution Principle V) and exceed clean code rules (file > 300 lines, functions > 20 lines).
- **Decision**: Create a dedicated subfolder `src/components/admin/patients/assessments/` with:
  1. `PatientAssessmentsPanel.tsx`: Container orchestrating data fetching, header, and dispatch sub-panel.
  2. `PatientAssessmentsToolbar.tsx`: Search input, 3-mode tab switcher, and filter selectors.
  3. `PatientAssessmentsCardsView.tsx`: Mode 1 (Rich cards with expandable accordion).
  4. `PatientAssessmentsLedgerView.tsx`: Mode 2 (Dense EMR matrix table).
  5. `PatientAssessmentsJourneyView.tsx`: Mode 3 (Health journey timeline with milestone markers).
  6. `AssessmentPeekDialog.tsx`: Reusable quick-view modal for instant response review.
  7. `assessment-view-helpers.ts`: Pure functional utilities for delta calculations, filtering, and badge formatting.
- **Rationale**: Strict adherence to SOLID, clean component responsibilities, and isolated unit testability.
