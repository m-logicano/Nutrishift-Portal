# Implementation Plan: 083-patient-assessments-tabbed-filters

**Branch**: `083-patient-assessments-tabbed-filters` | **Date**: 2026-11-19 | **Spec**: [spec.md](spec.md)

**Input**: User description: "create 3 design in tabbed view and add filters toolbar for appling filter like patietn and datre and assemnt name and so 2 - in patient profiel want to show assemtn in the 3 tabbed view /speckit-plan"

---

## Summary

This feature resolves the critical UX and clinical information gaps in the Patient Clinical Dossier assessments panel (**سجل التقييمات الإكلينيكية للمريض**). It implements:
1. **Human-Readable Form Identity & Badges**: Resolves form titles and assessment types dynamically instead of displaying truncated UUIDs.
2. **Interactive 3-Mode Tabbed View**: Enables clinicians to toggle instantly between:
   - **Mode 1 (Rich Cards)**: Visual cards with vitals strip, $\Delta$ weight change, BMI category, clinical risk tags, and expandable responses accordion.
   - **Mode 2 (EMR Matrix Table)**: High-density comparative table with one-click quick peek modal.
   - **Mode 3 (Journey Timeline)**: Longitudinal milestone timeline showing patient transformation over time.
3. **Clinical Filters & Search Toolbar**: Search by assessment title/code/notes, filter by assessment type, date range, and risk alerts toggle with quick reset.
4. **Clean Component Architecture**: Fully decomposed under `src/components/admin/patients/assessments/` adhering to SOLID and Constitution principles.

---

## Technical Context

**Language/Version**: TypeScript 5.x, React 19, Next.js 16 (App Router)  
**Primary Dependencies**: `lucide-react`, `@/components/ui` (Card, Badge, Dialog, Button, Select, Input), Tailwind CSS  
**Storage**: MariaDB (Assessments Ledger & Form Catalog), Redis (Session / Cache)  
**Testing**: Vitest (`@testing-library/react`), `pnpm test`  
**Target Platform**: Web (Next.js 16 Client & Server Components), Desktop & Tablet clinic displays  
**Project Type**: Clinical Portal Web Application (Nutrishift Clinic EHR & Care Hub)  
**Performance Goals**: 60fps view tab switching, <10ms in-memory filtering and trajectory calculations  
**Constraints**: 100% RTL Arabic and LTR English support, zero hardcoded strings, no `any`, strictly typed schemas  
**Scale/Scope**: Patient profile dossier assessment records across thousands of registered clinic patients  

---

## Constitution Check

*GATE: Checked before Phase 0 research. Re-evaluated post-design.*

| Principle | Requirement | Compliance Strategy | Status |
|---|---|---|---|
| **I. Fail Loud** | Never use silent fallbacks; log and surface issues contextually. | Any trajectory or calculation edge cases are logged with clear diagnostics; invalid entries surface visual error indicators. | **PASS** |
| **II. No Hardcoded Values** | All labels and copy in `src/copy/` or `src/config/`. | All titles, filters, labels, and badges placed in `src/copy/assessments.ar.ts`, `assessments.en.ts`, and `patient-profile.ar.ts`. | **PASS** |
| **III. Plan Before Act** | Documented alignment before execution. | Formal `spec.md`, `plan.md`, `research.md`, `data-model.md`, and contracts generated before implementation. | **PASS** |
| **IV. Non-Destructive Integration** | Do not mutate ERPNext core schemas. | Read-only presentation and hydration using existing `PatientAssessmentLedgerEntry` fields. No upstream schema changes. | **PASS** |
| **V. SOLID & View Separation** | Separation of concerns; modular reusable widgets. | Panel decomposed into `Toolbar`, `CardsView`, `LedgerView`, `JourneyView`, and `PeekDialog` under `src/components/admin/patients/assessments/`. | **PASS** |
| **VI. Strict Type Safety** | `strict: true`, no `any`, Zod schema boundary validation. | Strict TypeScript interfaces and Zod schemas in contracts; 0 `any`. | **PASS** |
| **VII. Test-Driven Verification** | Pass `lint`, `type-check`, `test`, `build`. | Automated unit tests for calculation helper, toolbar filtering, and component rendering. | **PASS** |

---

## Project Structure

### Documentation (this feature)

```text
specs/083-patient-assessments-tabbed-filters/
├── spec.md              # Feature specification
├── plan.md              # This implementation plan
├── research.md          # Phase 0 architectural findings
├── data-model.md        # Phase 1 domain and view models
├── contracts/           # Phase 1 interface contracts
│   └── assessment-views.contract.ts
└── quickstart.md        # Phase 1 validation scenarios
```

### Source Code Changes & New Files

```text
src/
├── copy/
│   ├── assessments.ar.ts                             # [UPDATE] Add view modes & filter dictionary keys
│   ├── assessments.en.ts                             # [UPDATE] Add English translations for view modes & filters
│   ├── patient-profile.ar.ts                         # [UPDATE] Assessment tab titles & filter labels
│   └── patient-profile.en.ts                         # [UPDATE] English counterpart
├── components/
│   └── admin/
│       └── patients/
│           ├── PatientAssessmentsPanel.tsx           # [REFACTOR] Orchestrates views, toolbar & dispatches
│           ├── assessments/                          # [NEW DIRECTORY]
│           │   ├── assessment-view-helpers.ts        # [NEW] Trajectory math, delta calculations, filtering
│           │   ├── PatientAssessmentsToolbar.tsx     # [NEW] Search & 3-mode tab switcher & filter popovers
│           │   ├── PatientAssessmentsCardsView.tsx   # [NEW] Mode 1: Rich Cards with vitals strip & accordion
│           │   ├── PatientAssessmentsLedgerView.tsx  # [NEW] Mode 2: Dense EMR Matrix Table
│           │   ├── PatientAssessmentsJourneyView.tsx # [NEW] Mode 3: Health Journey Progress Timeline
│           │   ├── AssessmentPeekDialog.tsx          # [NEW] Quick-view modal to inspect answers without leaving
│           │   └── __tests__/
│           │       ├── assessment-view-helpers.test.ts # [NEW] Unit tests for trajectories and filters
│           │       └── PatientAssessmentsPanel.test.tsx# [UPDATE/EXPAND] Component tests for all 3 views
```

---

## Implementation Strategy & Step-by-Step Milestones

### Phase 1: Contracts, Localization & Helper Functions
1. Add dictionary keys in `src/copy/assessments.ar.ts` and `src/copy/assessments.en.ts`:
   - View mode names: `cards` (بطاقات المؤشرات), `ledger` (جدول البيانات), `timeline` (مسار الرحلة).
   - Filter labels: Search placeholder, assessment type filter, date range filters, alerts-only toggle, reset filters.
   - Vitals labels: $\Delta$ weight pill, BMI classifications (Normal, Overweight, Obese I/II/III), water, activity, adherence score.
2. Implement `src/components/admin/patients/assessments/assessment-view-helpers.ts`:
   - `enrichAssessmentEntries(...)`: computes previous/baseline deltas, attaches display metadata and alert tags.
   - `filterAssessmentEntries(...)`: applies search query, type, date range, and alert filters.
   - Comprehensive unit tests in `assessment-view-helpers.test.ts`.

### Phase 2: Modular View Components & Toolbar
1. Implement `PatientAssessmentsToolbar.tsx`:
   - Search input with clear button.
   - 3-tab toggle button group with active indicators and icons.
   - Filter chips/dropdowns for Type, Date Range, and Alerts toggle.
   - Filter count badges and reset button.
2. Implement `AssessmentPeekDialog.tsx`:
   - Quick preview modal showing vitals summary, flags, and responses without page navigation.
3. Implement `PatientAssessmentsCardsView.tsx` (Mode 1):
   - Card layout with form title, vitals grid, $\Delta$ pills, flags, doctor review seal, and expandable accordion.
4. Implement `PatientAssessmentsLedgerView.tsx` (Mode 2):
   - Structured table with columns for Title/Code, Date/Appt, Weight & Trend, BMI, Alerts, Habits, and Actions.
5. Implement `PatientAssessmentsJourneyView.tsx` (Mode 3):
   - Vertical timeline linking assessments as milestones with cumulative weight loss highlights.

### Phase 3: Integration into Patient Profile & Verification
1. Integrate into `src/components/admin/patients/PatientAssessmentsPanel.tsx`:
   - Connect toolbar state to view renderers.
   - Retain pre-visit dispatches panel below.
   - Maintain full backwards compatibility for existing tests and consumers.
2. Update and run test suites:
   - `pnpm test src/components/admin/patients`
3. Execute Full Verification Gate:
   - `pnpm lint && pnpm type-check && pnpm test && pnpm build`
