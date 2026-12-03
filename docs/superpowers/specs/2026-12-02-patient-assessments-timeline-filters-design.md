# Design Specification: Patient Assessments Vertical Timeline, Appointment Linking, Advanced Filters & Pagination

**Date**: 2026-12-02  
**Target Surface**: `/admin/patients/[id]?section=assessments` (`PatientProfileWorkspace` -> `PatientAssessmentsPanel`)  
**Status**: Implemented (Verified via Vitest, ESLint, TypeScript, and Next.js Build)

---

## 1. Intent & Why

Clinicians reviewing `/admin/patients/[id]?section=assessments` during live consultations need to inspect a patient's assessment history chronologically without losing visit context or scrolling through an unpaginated wall of cards. Today:
1. The assessments panel defaults to flat `cards`, while its `timeline` mode renders flat milestone cards without day grouping, expandable answers, clinical alert tags, archive controls, or Google Docs report links.
2. Each assessment shows only a raw `#appointmentId` string even though the patient's appointments are already loaded in the dossier bundle.
3. There is no way to isolate assessments linked to the patient's latest visit.
4. Date filtering is limited to a 4-option `<select>` with no ready presets for `Today`/`Yesterday`/`Last 7 Days`/`This Month` and no custom `From -> To` range.
5. Form filtering uses a single `assessmentType` `<select>` (omitting `symptoms`, hijacking `food_recall` into a separate table, and disallowing multi-form selection across registered forms).
6. There is no pagination (`6 / page` default).

This design upgrades the patient dossier assessments section into a **chronological day-grouped vertical timeline** (e.g., `Today: 3 forms`, `Yesterday: 1 form`) backed by rich appointment linking, last-appointment isolation, ready + custom date filters, multi-select checkboxes strictly for active registered system forms, and `6 / page` default pagination.

---

## 2. Goals, Non-Goals & Anti-Goals

### Goals
- **Vertical Day-Grouped Timeline (Default View)**: Group the paginated assessments by submission calendar date in the clinic timezone (`Today`, `Yesterday`, `DD/MM/YYYY`) along a vertical spine, showing form counts per day and full interactive details on each node (linked appointment card, vitals + deltas, clinical flags, staff notes, expandable answers accordion, Google Docs report link, archive/restore, and full review link). Keep `Cards` and `EMR Table` tabs available.
- **Related Appointment Context**: Join each assessment's `appointmentId` against the pre-warmed `appointments` array (`AppointmentDoc[]`) so every assessment node/card/row displays the linked appointment's ID, date (`DD/MM/YYYY`), 12h time, visit type, practitioner name, and localized status badge.
- **Last-Appointment Quick Filter**: Provide a toggle filter (`Related to Last Appointment`) that isolates assessments belonging to the patient's most recent non-cancelled appointment (showing that appointment's ID and date on the control).
- **Advanced Date Filters**: Provide ready preset options (`All`, `Today`, `Yesterday`, `Last 7 Days`, `Last 30 Days`, `Last 90 Days`, `This Month`, `This Year`, `Custom`) plus `From` / `To` pickers using the canonical `DateInput` component (`DD/MM/YYYY`).
- **Registered Forms Checkbox Filter**: Provide multi-select checkboxes listing **only the currently active forms registered in the system catalog** (`formCatalog` active entries, falling back to active `SEEDED_ASSESSMENT_FORMS` when `formCatalog` is unavailable in unit tests).
- **Pagination (`6 / page` default)**: Paginate filtered results across all views (`timeline`, `cards`, `ledger`) with a default of `6` items per page and a selectable page-size control (`6`, `12`, `24`, `50`).

### Non-Goals
- Modifying SQL queries in `assessment-ledger.repo.ts`, adding new API endpoints, or changing the `PatientFoodRecallsView` sub-tab inside `البيانات -> تذكر الوجبات`.
- Changing URL query routing for filters (`?section=assessments` remains the only URL query param).
- Changing ERPNext appointment write flows or adding appointment mutations.

### Anti-Goals
- Never inject uncataloged/historical orphan `formId`s into the form checkbox filter.
- Never swap out the timeline to `PatientFoodRecallsView` when filtering for the Food Recall form; all selected registered forms must render uniformly within the chronological timeline/cards/table.
- Never compute weight/BMI trajectory deltas *after* filtering or pagination slicing (which would corrupt `deltaPreviousKg` and `deltaBaselineKg`).
- Never read `localStorage` inside a `useState` lazy initializer (must use `useSyncExternalStore` per Error Case #009 / Rule 17).
- Never mask failed appointment fetches silently (Rule 1: Fail Loud).

---

## 3. Architectural Constraints

- **No Hardcoded Values (Rule 2)**: Page sizes (`defaultPageSize: 6`, `pageSizeOptions: [6, 12, 24, 50]`), date preset keys, and `localStorage` view-mode key (`nutrishift_assessments_view_mode_v2`) must live in `src/config/assessments.ts`. All Arabic and English strings live in `src/copy/assessments.ar.ts`, `src/copy/assessments.en.ts`, `src/copy/patient-profile.ar.ts`, and `src/copy/patient-profile.en.ts`.
- **Canonical Form Controls (Rule 12)**: Custom date range inputs MUST reuse `src/components/ui/date-input.tsx` (`DateInput`).
- **Hydration & SSE Safety (Rule 17)**: View-mode persistence in `PatientAssessmentsPanel.tsx` must use `useSyncExternalStore` with a server snapshot returning `'timeline'` and a custom window event dispatched on write (matching `AdminSidebar.tsx`).
- **Clinic Timezone Discipline**: MariaDB timestamps (`'YYYY-MM-DD HH:mm:ss'`) are already anchored in `CLINIC_TIMEZONE` (`Africa/Cairo`), whereas ISO instants with `Z` or offsets (`'2026-11-09T23:00:00Z'`) must be converted into `CLINIC_TIMEZONE` before extracting calendar dates or times.
- **No Code Duplication**: Extract shared UI pieces (`AssessmentAppointmentBadge`, `AssessmentAnswersAccordion`, `AssessmentPaginationBar`) instead of duplicating JSX across Timeline and Cards views.

---

## 4. Approaches Considered

1. **Approach 1 — Client-Side Timeline, Filtering & Pagination over the Pre-Warmed Dossier Bundle *(Selected)***  
   - **Design**: `PatientProfileWorkspace` already loads `bundle.appointments` and `bundle.assessments` together via `GET /api/admin/patients/[id]/sections`. Pass `appointments` and any `appointmentsLoadError` down to `PatientAssessmentsPanel`, and implement all trajectory calculation, appointment joining, last-appointment resolution, date/form filtering, pagination, and day grouping as pure deterministic functions in `assessment-view-helpers.ts`.
   - **Trade-offs**: 0ms UI updates, zero extra HTTP requests, exact trajectory deltas preserved before slicing, fully unit-testable pure logic. Filter/page state is local to the active tab session (does not survive full browser refresh, though view mode persists via `localStorage`).
2. **Approach 2 — Server-Side SQL Filtering & Pagination Endpoint**  
   - **Trade-offs**: Adds a new API route, causes loading spinners on every checkbox toggle or page turn, breaks the single-patient instant dossier architecture (Error Case #001), and requires extra queries to compute baseline/previous weight deltas accurately across pages.
3. **Approach 3 — Client Engine + URL Query Param Sync**  
   - **Trade-offs**: Allows bookmarking filtered views, but adds URL-sync complexity alongside `PatientProfileWorkspace`'s `?section=` state management and clutters URLs with multi-form checkbox arrays.

**Why Approach 1 was selected**: It fits the existing `PatientProfileSectionsBundle` architecture cleanly, avoids network latency during clinical consultations, and keeps trajectory calculations strictly exact before pagination.

---

## 5. Architecture & Data Flow

### 5.1 Workspace -> Panel Wiring & Fail-Loud Appointment Loading (`PatientProfileWorkspace.tsx` & `services.ts`)
- **Engineering Call — `getPatientAppointments` Fix (`src/lib/erpnext/services.ts` & `src/app/page.tsx`)**: Currently `getPatientAppointments` omits `limit_page_length` (causing ERPNext to cap results at 20 visits while assessments return full history) and swallows non-417 errors by returning `[]`. Update `getPatientAppointments` to include `limit_page_length=${PATIENT_PROFILE_CONFIG.appointmentsFetchLimit}` (`200`, centralized in `src/config/patient-profile.ts`) and rethrow errors loudly so `fetchAppointmentsSection` populates `{ ok: false, error }` on failures instead of masking outages. Simultaneously isolate `getPatientAppointments(patientId).catch(...)` in `src/app/page.tsx` (matching line 81's pattern for `assessmentDispatchRepository.findByPatientId`) so a transient ERPNext appointments failure never blanks the patient homepage.
- Pass two additional props into `PatientAssessmentsPanel`:
  - `appointments`: `bundle?.appointments.ok ? bundle.appointments.data.appointments : []`
  - `appointmentsError`: `bundle?.appointments && !bundle.appointments.ok ? bundle.appointments.error : null`

(Note: Do NOT block rendering the assessments section if `bundle.appointments` failed; pass `appointmentsError` so `PatientAssessmentsPanel` surfaces a visible inline warning banner and disables the `Related to Last Appointment` filter loudly rather than silently claiming no appointments exist.)

### 5.2 Pure Domain Helpers (`assessment-view-helpers.ts`)

#### Types & Filter State
- `AssessmentViewMode = 'timeline' | 'cards' | 'ledger'` (default `'timeline'`).
- `AssessmentDatePreset`: `'all' | 'today' | 'yesterday' | 'last_7_days' | 'last_30_days' | 'last_90_days' | 'this_month' | 'this_year' | 'custom'`.
- `AssessmentFiltersState`:
  - `searchQuery: string`
  - `selectedFormIds: readonly string[]` (empty array `[]` means no form restriction — show all; checking 1+ forms filters to `selectedFormIds.includes(entry.formId)`)
  - `status: string` (`'all'` or `AssessmentStatus`)
  - `datePreset: AssessmentDatePreset`
  - `dateFrom: string` (ISO `'YYYY-MM-DD'` or `''`)
  - `dateTo: string` (ISO `'YYYY-MM-DD'` or `''`)
  - `onlyWithAlerts: boolean`
  - `onlyLastAppointment: boolean`

#### Clinic-Timezone Date Parsing (`toClinicCalendarDate` & `toClinicDisplayTime`)
- If `submittedAt` matches `^\d{4}-\d{2}-\d{2}(?:[ T](\d{2}:\d{2}(?::\d{2})?))?$` **without** a trailing `Z` or `[+-]\d{2}:?\d{2}` offset (standard MariaDB output from `formatMariaDbDateTime`), extract `YYYY-MM-DD` directly and time directly without re-shifting timezone.
- If `submittedAt` includes an explicit UTC/offset suffix (`Z` or `[+-]HH:MM`), convert via `getClinicToday(submittedAt)` and `formatClinicDateTime(submittedAt)` so midnight boundaries match `Africa/Cairo`.
- If unparseable, return `null` (fail visibly in UI as raw string; keep entry visible rather than crashing, or handle explicitly).

#### Registered Forms Resolution (`resolveRegisteredFilterForms`)
- Build the checkbox options strictly from currently registered active forms:
  - If `formCatalog` has entries: take `Object.values(formCatalog).filter((f) => f.isActive)` sorted by `sortOrder` ascending (then `titleEn`/`formId` tiebreaker).
  - Else (e.g., tests not passing `formCatalog`): take `SEEDED_ASSESSMENT_FORMS.filter((f) => f.isActive)` sorted by `sortOrder` ascending.
- Do **not** append uncataloged or inactive `formId`s discovered only on historical patient records.

#### Appointment Resolution & Last Appointment (`resolveLastAppointment` & `joinAssessmentAppointment`)
- `resolveLastAppointment(appointments: readonly AppointmentDoc[]): AppointmentDoc | null`:
  - Filter out appointments whose `status` is in `PATIENT_PROFILE_CONFIG.appointmentStatusBuckets.cancelledOrNoShow` (`'Cancelled'`, `'No-Show'`).
  - Extract normalized `date = appointment_date || encounter_date` (valid `YYYY-MM-DD`) and `time = appointment_time || encounter_time || '00:00:00'`.
  - Sort descending by `date`, then `time`, then `name`; return `[0] ?? null`.
- `calculateAssessmentTrajectories(assessments, locale, formCatalog, appointments)`:
  - Remains backward-compatible if `appointments` is omitted (`appointments: readonly AppointmentDoc[] = []`).
  - Anchors weight trajectory calculations (`deltaPreviousKg` and `deltaBaselineKg`) to the chronological subset of entries that actually carry `vitals.weightKg != null` (so an intervening weightless form like `72h Food Recall` or `3-Symptoms` never wipes out `deltaPreviousKg` on the next weighted assessment!).
  - Attaches `linkedAppointment: LinkedAppointmentSummary | null` to each `EnrichedAssessmentEntry` when `entry.appointmentId` matches an `AppointmentDoc.name` (holding `id`, `date`, `time`, `appointmentType`, `practitionerName`, `status`).
  - Attaches `submittedDateKey: string | null` (`YYYY-MM-DD` in clinic timezone) and `submittedTimeStr: string | null` (`HH:mm:ss` in clinic timezone).

#### Filtering (`filterAssessmentEntries(entries, filters, context?)`)
- Context accepts optional `{ lastAppointmentId?: string | null; referenceDate?: Date | string | number | null }`.
- **Search Query**: matches `id`, `displayTitle`, `externalSubmissionId`, `appointmentId`, `linkedAppointment?.practitionerName`, `linkedAppointment?.appointmentType`, `staffNotes`, or `alertTags`.
- **Registered Forms (`selectedFormIds`)**: if `selectedFormIds.length > 0`, require `selectedFormIds.includes(entry.formId)`.
- **Last Appointment (`onlyLastAppointment`)**: if `true`, require `Boolean(lastAppointmentId) && entry.appointmentId === lastAppointmentId`.
- **Advanced Date Range**:
  - Resolve `(effectiveFrom, effectiveTo)` in `CLINIC_TIMEZONE` via pure helper `resolveAssessmentDateRange(datePreset, dateFrom, dateTo, referenceDate)`:
    - `'all'` -> `{ from: null, to: null }`
    - `'today'` -> `{ from: today, to: today }`
    - `'yesterday'` -> `{ from: addClinicDays(-1, today), to: addClinicDays(-1, today) }`
    - `'last_7_days'` -> `{ from: addClinicDays(-6, today), to: today }` (7 inclusive days ending today)
    - `'last_30_days'` -> `{ from: addClinicDays(-29, today), to: today }` (30 inclusive days ending today)
    - `'last_90_days'` -> `{ from: addClinicDays(-89, today), to: today }` (90 inclusive days ending today)
    - `'this_month'` -> `{ from: `${today.slice(0, 7)}-01`, to: today }`
    - `'this_year'` -> `{ from: `${today.slice(0, 4)}-01-01`, to: today }`
    - `'custom'` -> `{ from: dateFrom || null, to: dateTo || null }`
  - If both `from` and `to` are present and `from > to`, treat as an invalid date range (`isDateRangeInvalid = true`) surfaced loudly in the toolbar (rather than silently guessing swapped dates).
  - Otherwise compare `entry.submittedDateKey` lexicographically (`>= from` and `<= to`).
- **Alerts Only**: same as today (`entry.hasCriticalFlags`).

#### Pagination (`paginateAssessmentEntries`)
- Pure helper taking `{ items, page, pageSize }`:
  - `totalItems = items.length`
  - `totalPages = Math.max(1, Math.ceil(totalItems / safePageSize))`
  - `currentPage = Math.min(Math.max(1, page), totalPages)`
  - Slices `pageItems = items.slice((currentPage - 1) * safePageSize, currentPage * safePageSize)`
  - Returns `{ pageItems, currentPage, totalPages, pageSize: safePageSize, totalItems, startIndex, endIndex }`.

#### Chronological Day Grouping (`groupAssessmentsByDay`)
- Groups `pageItems` (already ordered newest-first) into `AssessmentTimelineDayGroup[]`:
  - Each group has: `dateKey: string` (`'YYYY-MM-DD'` or `'unknown'`), `formattedDate: string` (`DD/MM/YYYY`), `relativeLabel: 'today' | 'yesterday' | null` (computed vs `getClinicToday(referenceDate)`), and `entries: EnrichedAssessmentEntry[]`.
  - Preserves descending chronological order across days and within each day.

---

## 6. UI Components & Layout

1. **`PatientAssessmentsToolbar.tsx`**:
   - **Row 1**: Search input + `timeline` / `cards` / `ledger` view switcher (with `Timeline` first as default).
   - **Row 2 (Registered Forms Checkboxes + Quick Toggles)**:
     - Multi-select checkbox chips/pills for active registered forms (`formOptions`), showing checked state clearly (`<input type="checkbox">` styled cleanly with forest-green `#1C3B2B` checked accent) and per-form submission count for this patient (e.g., `تقييم حالة التغذية الأساسي (2)`).
     - `Related to Last Appointment` toggle button/checkbox pill: displays the target appointment code & formatted date (`#HLC-APP-... • DD/MM/YYYY`), or disabled with tooltip/hint if the patient has no non-cancelled appointments (or if `appointmentsError` is present).
     - `Alerts & Risks Only` toggle pill.
   - **Row 3 (Advanced Date Filters)**:
     - Ready date-preset pill strip (`All`, `Today`, `Yesterday`, `Last 7 Days`, `Last 30 Days`, `Last 90 Days`, `This Month`, `This Year`, `Custom`).
     - Custom `From` / `To` pickers using `DateInput` (`DD/MM/YYYY` + calendar popup), synced with `datePreset`: clicking a ready preset populates or clears the `From/To` preview cleanly; editing either `DateInput` switches `datePreset` to `'custom'`.
     - If `from > to`, render an explicit inline `role="alert"` validation banner (`Invalid date range: start date is after end date`).
     - Filtered count indicator (`Showing X of Y`) + `Reset Filters` button when any filter is active.

2. **`PatientAssessmentsJourneyView.tsx` (Default Vertical Timeline)**:
   - **Engineering Call — Transformation Highlight Strip Anchoring**: Pass a dedicated `overallSummary` (or unfiltered weighted baseline + latest weighted entry computed across all `enrichedEntries` where `vitals.weightKg != null`) into `PatientAssessmentsJourneyView`. Render the Transformation Highlight Strip whenever there are at least 2 weighted assessments across the patient's clinical dossier, always displaying `Overall Baseline Weight -> Latest Recorded Weight` and the matching `totalDeltaKg` (`latestWeight - baselineWeight`). This ensures weightless forms (`Food Recall`, `3-Symptoms`) and narrow date/form/last-appointment filters never display `—` or contradictory weight math.
   - Renders the vertical timeline spine with **Day Group Nodes**:
     - Day header pill on the spine (`Today • DD/MM/YYYY` / `Yesterday • DD/MM/YYYY` / `DD/MM/YYYY` + `N forms` count badge).
     - Stacked assessment node cards under that day:
       - Header: submission time (12h), form title (`displayTitle`), form badge, status badge, short ID, and action buttons (`Show/Hide Answers`, Google Docs link if any, Archive/Restore, Open Full Review).
       - **Related Appointment Strip** (`AssessmentAppointmentBadge`): displays full linked appointment info (ID, date `DD/MM/YYYY`, 12h time, appointment type, doctor name, localized status badge), or an unlinked / unavailable indicator when absent.
       - Anthropometric 4-column summary (Weight + `Δ previous`, BMI + WHO badge, Target Weight / Height, Reviewing Clinician).
       - Clinical alert tags & Staff notes.
       - Expandable answers accordion (`AssessmentAnswersAccordion` wrapping `DynamicFormSchemaRenderer` in `compact` density).

3. **`PatientAssessmentsCardsView.tsx` & `PatientAssessmentsLedgerView.tsx` & `AssessmentPeekDialog.tsx`**:
   - Reuse `AssessmentAppointmentBadge` (and `AssessmentAnswersAccordion` in Cards) so related appointment details appear consistently across all 3 views.
   - `PatientAssessmentsPanel.tsx` removes the `food_recall` view hijack and renders `<AssessmentPaginationBar />` below the active view (`6 / page` default, `6 / 12 / 24 / 50` page-size `<select>`, previous/next + numbered page buttons).

---

## 7. Config & Copy Additions

- `src/config/assessments.ts`: add `patientTimeline`:
  - `defaultPageSize: 6`
  - `pageSizeOptions: [6, 12, 24, 50] as const`
  - `viewModeStorageKey: 'nutrishift_assessments_view_mode_v2'`
  - `datePresets: ['all', 'today', 'yesterday', 'last_7_days', 'last_30_days', 'last_90_days', 'this_month', 'this_year', 'custom'] as const`
- `src/copy/assessments.ar.ts` & `src/copy/assessments.en.ts`: add localized strings for:
  - Date presets (`Today`, `Yesterday`, `Last 7 Days`, `This Month`, `Custom`, `From`, `To`, `Invalid date range`),
  - Registered forms filter label & empty/count labels,
  - Last-appointment filter label & no-appointment / load-error messages,
  - Related appointment labels (`Linked Appointment`, `Unscheduled / Direct Submission`, `Appointment details unavailable`),
  - Timeline day labels (`Today`, `Yesterday`, `(count) forms`),
  - Pagination labels (`Rows per page`, `Showing X–Y of Z`, `Previous`, `Next`, `Page X of Y`).

---

## 8. Left to the Builder

- Exact Tailwind utility spacing, responsive breakpoints, and icon choices matching Nutrishift's `#1C3B2B` / `#C59B48` / `#F9F8F6` / `emerald` light clinical tokens.
- Test coverage layout across `assessment-view-helpers.test.ts`, `PatientAssessmentsToolbar.test.tsx`, `PatientAssessmentsViews.test.tsx`, `PatientAssessmentsPanel.test.tsx`, and any new pure component tests.
