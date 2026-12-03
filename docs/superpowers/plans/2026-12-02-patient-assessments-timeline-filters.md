# Patient Assessments Vertical Timeline, Appointment Linking, Advanced Filters & Pagination Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Upgrade `/admin/patients/[id]?section=assessments` to a chronological day-grouped vertical timeline (`6 / page` default pagination with page-size selector), displaying linked appointment details on each assessment, a "Related to Last Appointment" toggle, ready + custom `DateInput` date filters, and multi-select checkboxes strictly for currently active registered system forms.

**Architecture:** `PatientProfileWorkspace` already loads `bundle.appointments` and `bundle.assessments` together via `GET /api/admin/patients/[id]/sections`. We fix `getPatientAppointments` to fail loud with an explicit `200`-row `limit_page_length` (isolated with `.catch` on `src/app/page.tsx`), pass `appointments` + `appointmentsError` into `PatientAssessmentsPanel`, compute trajectories/appointment joins/last-appointment/date-filters/form-filters/pagination/day-grouping via pure functions in `assessment-view-helpers.ts`, and render the upgraded `PatientAssessmentsJourneyView` as the default `useSyncExternalStore`-persisted mode alongside extracted shared UI widgets.

**Tech Stack:** Next.js 16 App Router, React 19, TypeScript (`strict: true`), Tailwind CSS 4, Vitest, `DateInput` (`DD/MM/YYYY`), `CLINIC_TIMEZONE` (`Africa/Cairo`).

**Spec:** `docs/superpowers/specs/2026-12-02-patient-assessments-timeline-filters-design.md`

## Global Constraints

- **Fail Loud (`engineering-principles.md §1`)**: Never swallow errors silently (`getPatientAppointments` must throw non-404 errors; `PatientAssessmentsPanel` must display `appointmentsError` visibly and disable the last-appointment filter; inverted date range `dateFrom > dateTo` must surface an explicit `role="alert"` error).
- **No Hardcoded Values (`§2`)**: Page sizes (`6`, `[6, 12, 24, 50]`), `appointmentsFetchLimit` (`200`), view mode storage key (`nutrishift_assessments_view_mode_v2`), and date presets (`all`, `today`, `yesterday`, `last_7_days`, `last_30_days`, `last_90_days`, `this_month`, `this_year`, `custom`) live in `src/config/`; all AR/EN labels live in `src/copy/`.
- **Clean Code (`§6-7`)**: `strict: true`, zero `any`, functions <= 20 lines, max nesting depth 3, co-located tests.
- **Canonical Form Controls (`Rule 12`)**: Custom date pickers must use `src/components/ui/date-input.tsx`.
- **Hydration Safety (`Rule 17`)**: View mode persistence must use `useSyncExternalStore` with server snapshot `'timeline'` and a custom window event dispatched on write.

## Review Focus

- MariaDB datetime strings (`'YYYY-MM-DD HH:mm:ss'`) must not be shifted by host UTC vs `Africa/Cairo` when extracting day keys, while UTC ISO strings (`'2026-11-09T23:00:00Z'`) must convert into `Africa/Cairo` calendar days.
- Weightless forms (`Food Recall`, `3-Symptoms`) inserted between weighted intakes must not break `deltaPreviousKg` or render `—` in the Transformation Highlight Strip.
- Historical uncataloged or inactive `formId`s on older records must never appear in the registered-forms checkbox list.
- Out-of-range page numbers after filtering/archiving must clamp safely to valid bounds (`1..totalPages`), and filter/pageSize changes must reset `page` to `1`.
- Cancelled / No-Show appointments must be ignored when resolving `lastAppointment`, and an appointments fetch outage must not blank `src/app/page.tsx`.

---

### Task 1: Config, Localized Copy & Fail-Loud `getPatientAppointments`

**Files:**
- Modify: `src/config/patient-profile.ts`
- Modify: `src/config/assessments.ts`
- Modify: `src/copy/assessments.ar.ts`
- Modify: `src/copy/assessments.en.ts`
- Modify: `src/lib/erpnext/services.ts:205-239`
- Modify: `src/app/page.tsx:75-87`
- Test: `src/lib/erpnext/__tests__/patient-appointments.test.ts`

**Interfaces:**
- Produces:
  - `PATIENT_PROFILE_CONFIG.appointmentsFetchLimit = 200`
  - `ASSESSMENT_CONFIG.patientTimeline`: `{ defaultPageSize: 6, pageSizeOptions: [6, 12, 24, 50] as const, viewModeStorageKey: 'nutrishift_assessments_view_mode_v2', datePresets: [...] as const }`
  - `AssessmentDatePreset` type exported from `src/config/assessments.ts`
  - Bilingual filter/timeline/appointment/pagination copy keys on `assessmentsCopyAr` & `assessmentsCopyEn`

- [ ] **Step 1: Write the failing test in `src/lib/erpnext/__tests__/patient-appointments.test.ts`**
  Verify `getPatientAppointments('PAT-1')` sends `limit_page_length=200`, falls back to `Patient Encounter` when `Patient Appointment` returns empty, throws `ConfigurationError` on 417 missing duration fields, and throws (does not return `[]`) on 500/network errors.
- [ ] **Step 2: Run test to verify it fails**
  Run: `pnpm test src/lib/erpnext/__tests__/patient-appointments.test.ts`
  Expected: FAIL (missing `limit_page_length=200` and swallowed error returns `[]`).
- [ ] **Step 3: Update `src/config/patient-profile.ts`, `src/config/assessments.ts`, `src/copy/assessments.ar.ts`, `src/copy/assessments.en.ts`, `src/lib/erpnext/services.ts`, and `src/app/page.tsx`**
  - Add `appointmentsFetchLimit: 200` to `PATIENT_PROFILE_CONFIG`.
  - Add `ASSESSMENT_DATE_PRESETS`, `AssessmentDatePreset`, and `ASSESSMENT_CONFIG.patientTimeline`.
  - Add synchronized AR/EN copy keys (strict structural parity).
  - Update `getPatientAppointments` to append `limit_page_length=${PATIENT_PROFILE_CONFIG.appointmentsFetchLimit}` and rethrow unexpected errors after `assertAppointmentSchemaError(err)`.
  - Wrap `getPatientAppointments(patientId)` in `src/app/page.tsx` with `.catch(...)` matching line 81's pattern.
- [ ] **Step 4: Run test to verify it passes**
  Run: `pnpm test src/lib/erpnext/__tests__/patient-appointments.test.ts`
  Expected: PASS.

---

### Task 2: Pure Timeline, Appointment Linking, Date Filter & Pagination Helpers

**Files:**
- Modify: `src/components/admin/patients/assessments/assessment-view-helpers.ts`
- Test: `src/components/admin/patients/assessments/__tests__/assessment-view-helpers.test.ts`

**Interfaces:**
- Consumes: `PATIENT_PROFILE_CONFIG`, `ASSESSMENT_CONFIG`, `AssessmentDatePreset`, `AppointmentDoc`, `getClinicToday`, `addClinicDays`, `formatClinicDateTime`, `formatDateDDMMYYYY`
- Produces:
  - `LinkedAppointmentSummary`, `RegisteredFilterFormOption`, `OverallWeightSummary`, `AssessmentTimelineDayGroup`, `PaginatedAssessmentsResult`
  - `toClinicCalendarDate(raw: string | null | undefined): string | null`
  - `toClinicDisplayTime(raw: string | null | undefined): string | null`
  - `resolveRegisteredFilterForms(formCatalog?: Readonly<Record<string, AssessmentFormDefinition>>): RegisteredFilterFormOption[]`
  - `resolveLastAppointment(appointments: readonly AppointmentDoc[]): AppointmentDoc | null`
  - `computeOverallWeightSummary(entries: readonly EnrichedAssessmentEntry[]): OverallWeightSummary | null`
  - `resolveAssessmentDateRange(preset, dateFrom, dateTo, referenceDate?): { from: string | null; to: string | null; isInvalidRange: boolean }`
  - `calculateAssessmentTrajectories(assessments, locale?, formCatalog?, appointments?): EnrichedAssessmentEntry[]`
  - `filterAssessmentEntries(entries, filters, context?): EnrichedAssessmentEntry[]`
  - `paginateAssessmentEntries(items, page, pageSize): PaginatedAssessmentsResult<T>`
  - `groupAssessmentsByDay(entries, referenceDate?): AssessmentTimelineDayGroup[]`

- [ ] **Step 1: Write failing tests in `assessment-view-helpers.test.ts`**
  Cover: MariaDB vs UTC midnight `toClinicCalendarDate`, active-only `resolveRegisteredFilterForms` ignoring inactive/uncataloged IDs, `resolveLastAppointment` skipping `Cancelled`/`No-Show`, weighted trajectory continuity across intervening weightless forms, `computeOverallWeightSummary`, all date presets + inverted custom range detection, multi-form + last-appointment + practitioner search filtering, `paginateAssessmentEntries` (6/page + page clamping), and `groupAssessmentsByDay` (`today`/`yesterday`/date keys).
- [ ] **Step 2: Run tests to verify failure**
  Run: `pnpm test src/components/admin/patients/assessments/__tests__/assessment-view-helpers.test.ts`
  Expected: FAIL on missing exports/behaviors.
- [ ] **Step 3: Implement helpers cleanly in `assessment-view-helpers.ts`**
  Keep every helper single-purpose (`<= 20` lines, nesting `<= 3`).
- [ ] **Step 4: Run tests to verify pass**
  Run: `pnpm test src/components/admin/patients/assessments/__tests__/assessment-view-helpers.test.ts`
  Expected: PASS.

---

### Task 3: Shared Presentational Widgets (`AssessmentAppointmentBadge`, `AssessmentAnswersAccordion`, `AssessmentPaginationBar`)

**Files:**
- Create: `src/components/admin/patients/assessments/AssessmentAppointmentBadge.tsx`
- Create: `src/components/admin/patients/assessments/AssessmentAnswersAccordion.tsx`
- Create: `src/components/admin/patients/assessments/AssessmentPaginationBar.tsx`
- Test: `src/components/admin/patients/assessments/__tests__/AssessmentWidgets.test.tsx`

**Interfaces:**
- Consumes: `EnrichedAssessmentEntry`, `LinkedAppointmentSummary`, `ASSESSMENT_CONFIG.patientTimeline`, `PATIENT_PROFILE_CONFIG.appointmentStatusStyles`, `DynamicFormSchemaRenderer`
- Produces: Reusable widgets consumed by Timeline, Cards, Ledger, PeekDialog, and Panel.

- [ ] **Step 1: Write failing tests in `AssessmentWidgets.test.tsx`**
  Cover: linked appointment card rendering (ID, `DD/MM/YYYY`, 12h time, type, practitioner, localized status), unlinked & missing-detail variants, answers accordion expand/collapse copy & renderer integration, pagination bar showing `6` default selected in `<select>`, options `6/12/24/50`, `Showing X–Y of Z`, and disabled Prev/Next boundary states.
- [ ] **Step 2: Run test to verify it fails**
  Run: `pnpm test src/components/admin/patients/assessments/__tests__/AssessmentWidgets.test.tsx`
  Expected: FAIL (modules do not exist).
- [ ] **Step 3: Implement the 3 shared widgets**
- [ ] **Step 4: Run test to verify it passes**
  Run: `pnpm test src/components/admin/patients/assessments/__tests__/AssessmentWidgets.test.tsx`
  Expected: PASS.

---

### Task 4: Upgraded Toolbar (`PatientAssessmentsToolbar`)

**Files:**
- Modify: `src/components/admin/patients/assessments/PatientAssessmentsToolbar.tsx`
- Test: `src/components/admin/patients/assessments/__tests__/PatientAssessmentsToolbar.test.tsx`

**Interfaces:**
- Consumes: `AssessmentFiltersState`, `RegisteredFilterFormOption`, `LinkedAppointmentSummary`, `DateInput`, `ASSESSMENT_CONFIG.patientTimeline`
- Produces: Toolbar emitting `onFiltersChange`, `onResetFilters`, `onViewModeChange`, `isDateRangeInvalid` inline alert, active registered-form checkboxes with patient counts, `Related to Last Appointment` toggle, ready date preset pills, and `From`/`To` `DateInput` controls.

- [ ] **Step 1: Update `PatientAssessmentsToolbar.test.tsx` with failing tests**
  Assert: `Timeline` button appears first, registered active form checkboxes render with counts (without inactive/uncataloged IDs), `Related to Last Appointment` renders target appointment ID + `DD/MM/YYYY` (and disabled state on `appointmentsError` or null), ready date preset pills (`Today`, `Yesterday`, `Last 7 Days`, `This Month`, etc.) and `DateInput` `From`/`To` fields render, and `dateFrom > dateTo` displays an inline `role="alert"`.
- [ ] **Step 2: Run test to verify it fails**
  Run: `pnpm test src/components/admin/patients/assessments/__tests__/PatientAssessmentsToolbar.test.tsx`
  Expected: FAIL.
- [ ] **Step 3: Refactor `PatientAssessmentsToolbar.tsx`**
- [ ] **Step 4: Run test to verify it passes**
  Run: `pnpm test src/components/admin/patients/assessments/__tests__/PatientAssessmentsToolbar.test.tsx`
  Expected: PASS.

---

### Task 5: Upgraded Timeline, Cards, Ledger, Peek Dialog & Panel/Workspace Wiring

**Files:**
- Modify: `src/components/admin/patients/assessments/PatientAssessmentsJourneyView.tsx`
- Modify: `src/components/admin/patients/assessments/PatientAssessmentsCardsView.tsx`
- Modify: `src/components/admin/patients/assessments/PatientAssessmentsLedgerView.tsx`
- Modify: `src/components/admin/patients/assessments/AssessmentPeekDialog.tsx`
- Modify: `src/components/admin/patients/PatientAssessmentsPanel.tsx`
- Modify: `src/views/admin/patients/PatientProfileWorkspace.tsx`
- Modify: `src/components/admin/patients/assessments/__tests__/PatientAssessmentsViews.test.tsx`
- Modify: `src/components/admin/patients/__tests__/PatientAssessmentsPanel.test.tsx`
- Modify: `src/app/admin/patients/[id]/__tests__/patient-routes.test.ts`

- [ ] **Step 1: Update view, panel, and workspace tests first (RED)**
  Assert:
  - `PatientAssessmentsJourneyView` groups items by clinic day (`اليوم` / `أمس` / `DD/MM/YYYY` + count), uses `overallWeightSummary` for the Transformation Highlight Strip even when weightless entries exist, renders `AssessmentAppointmentBadge`, expandable answers button (`عرض الإجابات`), Google Docs link, and archive/restore action.
  - `PatientAssessmentsPanel` defaults to `'timeline'` (via `useSyncExternalStore`), slices `6` items per page by default with `<select>` options `6/12/24/50`, surfaces `appointmentsError` as a `role="alert"` warning, renders registered-form checkboxes instead of hijacking `food_recall` to `PatientFoodRecallsView`, and renders `AssessmentPaginationBar`.
  - `PatientProfileWorkspace` passes `appointments` and `appointmentsError` into `PatientAssessmentsPanel`.
- [ ] **Step 2: Run tests to verify failure**
  Run: `pnpm test src/components/admin/patients/assessments/__tests__/PatientAssessmentsViews.test.tsx src/components/admin/patients/__tests__/PatientAssessmentsPanel.test.tsx src/app/admin/patients/[id]/__tests__/patient-routes.test.ts`
  Expected: FAIL.
- [ ] **Step 3: Implement all view, panel, and workspace updates**
- [ ] **Step 4: Run targeted tests to verify pass**
  Run: `pnpm test src/components/admin/patients/assessments/__tests__/PatientAssessmentsViews.test.tsx src/components/admin/patients/__tests__/PatientAssessmentsPanel.test.tsx src/app/admin/patients/[id]/__tests__/patient-routes.test.ts`
  Expected: PASS.
- [ ] **Step 5: Run full repo verification gate**
  Run: `pnpm lint && pnpm type-check && pnpm test && pnpm build`
  Expected: All 4 commands pass with zero errors/warnings.
