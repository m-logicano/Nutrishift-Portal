# Feature Specification: 083-patient-assessments-tabbed-filters

**Feature Branch**: `083-patient-assessments-tabbed-filters`  
**Created**: 2026-11-19  
**Status**: Specified  
**Input**: "create 3 design in tabbed view and add filters toolbar for appling filter like patietn and datre and assemnt name and so 2 - in patient profiel want to show assemtn in the 3 tabbed view"

---

## 1. Executive Summary & Problem Statement

In the Nutrishift Clinic Portal, the Patient Clinical Dossier contains an assessments ledger under the title **سجل التقييمات الإكلينيكية للمريض** (`PatientAssessmentsPanel.tsx`). Currently, assessment records suffer from critical UX and clinical information gaps:
1. **Lack of Identity**: Records display only a truncated UUID (`id.slice(0, 8)`) instead of the human-readable assessment name or template title (e.g. "التقييم الغذائي والطبي الشامل" or "استمارة المتابعة الأسبوعية").
2. **Poor Data Visualization**: Vitals are rendered as raw text without comparative baseline context, weight change deltas ($\Delta$ kg), or color-coded BMI risk classes.
3. **Hidden Clinical Risks**: High-priority health alerts (`clinicalFlags`: chronic diseases, active medications, severe allergies) are invisible in the list view.
4. **Monotonous Layout & Inability to Filter**: Clinicians cannot filter records by assessment template, date, or status, nor can they switch between different view modes tailored for rapid consultation vs. deep clinical audit.

This feature introduces a unified, interactive **3-Mode Tabbed View** (Rich Clinical Cards, EMR Data Matrix, and Health Journey Timeline) coupled with a dynamic **Clinical Filters Toolbar** embedded directly inside the Patient Profile workspace.

---

## 2. User Scenarios & Acceptance Criteria

### User Story 1 — 3-Mode Tabbed View Switching (Priority: P1)
**As a** clinical nutritionist or attending physician viewing a patient's dossier,  
**I want to** toggle between three distinct visual assessment views (Clinical Cards, EMR Matrix, Journey Timeline),  
**So that** I can adapt the data presentation to whether I am conducting a rapid consultation, conducting an EMR audit, or reviewing longitudinal patient transformation with the patient.

#### Acceptance Scenarios:
1. **Given** a patient with one or more clinical assessments, **When** navigating to the "التقييمات الطبية" section in the patient profile, **Then** a tabbed view controller is displayed allowing switching between:
   - **Mode 1 (Cards)**: Rich cards with assessment title, vitals grid, $\Delta$ weight pill, BMI indicator, clinical risk tags, and expandable answers accordion.
   - **Mode 2 (Ledger Table)**: Compact EMR matrix displaying chronological rows with sortable columns, risk dots, and a 1-click Quick Peek modal.
   - **Mode 3 (Journey Timeline)**: Vertical milestone-driven timeline showcasing cumulative transformation ($\Delta$ total weight, BMI change) and clinical notes.
2. **Given** the user selects a view mode, **When** switching modes, **Then** active filters remain applied without re-fetching or page reloads.

---

### User Story 2 — Clinical Filters & Search Toolbar (Priority: P1)
**As a** clinician managing a patient with multiple visits and assessment submissions,  
**I want to** filter assessments by search text (name/code/notes), assessment template/type, date range, and clinical risk flags,  
**So that** I can instantly isolate relevant clinical findings without scrolling through irrelevant records.

#### Acceptance Scenarios:
1. **Given** the assessments list in the patient profile, **When** the clinician enters search text (e.g., "شامل" or "متابعة" or "ASM-"), **Then** the records across all 3 view modes instantly filter to match the search query.
2. **Given** the filters toolbar, **When** selecting a filter by assessment type (`intake`, `weekly_checkin`, `monthly_reassessment`), date range, or toggling "الحالات ذات التنبيهات الصحية فقط", **Then** the view updates immediately with an active filter badge and reset button.
3. **Given** a filter configuration with zero matches, **When** applied, **Then** a clear, localized empty state is displayed with a button to reset filters.

---

### User Story 3 — In-Place Assessment Preview & Answer Inspection (Priority: P2)
**As an** attending doctor,  
**I want to** inspect submitted questionnaire sections and dietary answers directly inside the patient profile without leaving the page,  
**So that** I maintain clinical context and avoid disruptive navigation to external routes during live consultations.

#### Acceptance Scenarios:
1. **Given** an assessment record in Card Mode, **When** clicking "عرض الإجابات" (Show Answers), **Then** an in-place accordion expands displaying key responses (food preferences, dietary habits, medical notes).
2. **Given** an assessment record in Table Mode, **When** clicking the eye/peek button, **Then** an interactive `AssessmentPeekDialog` modal opens displaying vitals, clinical flags, and response summaries with an option to navigate to the full review page.

---

## 3. Data Requirements & UI Models

1. **Assessment Name & Form Resolution**:
   - Each `PatientAssessmentLedgerEntry` contains `formId` (e.g., `'evu5SnvQzaus'`, `'nutrishift-internal-intake'`) and `assessmentType` (`'intake'`, `'weekly_checkin'`, `'monthly_reassessment'`).
   - Resolution maps `formId` and `assessmentType` to localized human-readable titles (e.g. "التقييم الغذائي والطبي الشامل", "استمارة المتابعة الأسبوعية", "إعادة التقييم الإكلينيكي وتعديل الخطة").
2. **Vitals Delta Tracking**:
   - Calculate $\Delta$ weight (kg) and $\Delta$ BMI relative to:
     - Baseline (the earliest `intake` assessment).
     - Previous visit (the immediately preceding assessment chronologically).
3. **Filter State Model**:
   - `searchQuery: string`
   - `assessmentType: AssessmentType | 'all'`
   - `dateRange: 'all' | 'last_30_days' | 'last_90_days' | 'this_year'`
   - `onlyWithAlerts: boolean`
   - `activeViewMode: 'cards' | 'ledger' | 'timeline'`

---

## 4. Non-Functional Requirements & Governance

1. **RTL / LTR & Localization**: All labels, toolbars, and empty states must be defined in `src/copy/assessments.ar.ts`, `src/copy/assessments.en.ts`, and `src/copy/patient-profile.ar.ts`. No hardcoded strings.
2. **Constitution Compliance**:
   - **Fail Loud**: Any failure to parse assessment data or calculate deltas must log full diagnostics and gracefully flag the field rather than silently masking.
   - **SOLID**: Filter logic, view renderers, and peek dialog must be decoupled into single-responsibility components under `src/components/admin/patients/assessments/`.
   - **Verification Gate**: `pnpm lint && pnpm type-check && pnpm test && pnpm build` must pass with zero errors.
