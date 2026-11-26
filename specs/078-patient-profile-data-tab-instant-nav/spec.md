# Feature Specification: Patient Profile Data Tab Separation & Instant Navigation

**Feature Branch**: `078-patient-profile-data-tab-instant-nav`  
**Created**: 2026-11-18  
**Status**: Draft  
**Input**: User description: "Patient data (`البيانات`) should be the first tab separated from the appointments tab (`المواعيد`), and switching between patient profile tabs should feel instant instead of blocking and waiting on every click."

---

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Dedicated Patient Data (`البيانات`) First Tab (Priority: P1)

When staff clicks a patient's name in `/admin/patients` and lands on `/admin/patients/[id]`, the first tab is titled **`البيانات`** (`Patient Data`) and displays **only** the patient's complete ERPNext profile dossier in a spacious, balanced 2-column grid (Personal & Demographics, Clinical Background, Insurance Coverage, Subscription & Family Account) without mixing appointments into the same view.

**Why this priority**: Staff opening a patient profile want an uncluttered, comprehensive clinical identity dossier first, and removing appointments from the default route eliminates unnecessary ERPNext appointment + PostgreSQL assessment-dispatch queries on initial page load.

**Independent Test**: Render `AdminPatientDataPage` (`/admin/patients/[id]/page.tsx`) with mocked `getPatientProfile` and verify:
- All 4 dossier cards render in a 2-column responsive grid.
- Only `getPatientProfile(patientId)` is called (`getPatientAppointments`, `getPatientFiles`, `getPatientVitalSigns`, `getPatientInvoices`, and `getPatientAuditLogs` are NOT called).
- If `profile` is `null`, `notFound()` is triggered loudly.

**Acceptance Scenarios**:

1. **Given** a patient exists in ERPNext, **When** staff opens `/admin/patients/[id]`, **Then** the first navigation tab **`البيانات`** is active and the page renders the 4 full patient data cards in a balanced 2-column grid without rendering the appointments list.
2. **Given** a patient profile page renders `/admin/patients/[id]`, **When** inspecting server queries, **Then** zero appointment or cross-ledger queries are executed.

---

### User Story 2 - Dedicated Appointments (`المواعيد`) Second Tab (Priority: P1)

When staff clicks the second tab **`المواعيد`** (`/admin/patients/[id]/appointments`), they see a dedicated clinical visits workspace combining the **4-card Clinical Visit KPI Summary Strip** (Total & Completed Visits, Next Scheduled Visit, Subscription Status, Coverage & Clinical Status) and the full-width **Appointments & Visits Timeline** (`PatientAppointmentsList`) with working `AppointmentAssessmentsModal` triggers.

**Why this priority**: Separating visits into its own dedicated App Router sub-route honors Single Responsibility and Architectural Error #001 (distinct domain entities on distinct nested routes) while giving appointments full horizontal breathing room.

**Independent Test**: Render `AdminPatientAppointmentsPage` (`/admin/patients/[id]/appointments/page.tsx`) with mocked `getPatientProfile` and `getPatientAppointments`, and verify:
- `getPatientAppointments(patientId)` is called and assessment summaries are hydrated when appointments exist.
- Both `PatientOverviewKpiStrip` and `PatientAppointmentsList` render cleanly.
- Neither `getPatientFiles`, `getPatientVitalSigns`, `getPatientInvoices`, nor `getPatientAuditLogs` is called.

**Acceptance Scenarios**:

1. **Given** a patient has scheduled and completed appointments, **When** staff navigates to `/admin/patients/[id]/appointments`, **Then** the **`المواعيد`** tab is active and displays both the 4-card Visit KPI strip and the full-width visit timeline.
2. **Given** staff opens `/admin/patients/[id]/appointments` in a second browser window alongside `/admin/patients/[id]/invoices`, **When** both load, **Then** each URL is independently bookmarkable and renders its isolated ledger cleanly.

---

### User Story 3 - Instant Nested-Route Tab Switching (Priority: P1)

When staff clicks between any of the 8 patient profile tabs (`البيانات`, `المواعيد`, `المستندات`, `التقييمات الطبية`, `المؤشرات الحيوية`, `قياسات InBody`, `الفواتير والمدفوعات`, `سجل التدقيق`), navigation responds instantaneously without freezing on the previous tab, preserves scroll position, prefetches sibling RSC payloads in the background, and reuses cached segments when toggling back and forth.

**Why this priority**: Previously, the absence of a `loading.tsx` boundary, default non-prefetching `<Link>` behavior on dynamic routes, and `staleTimes.dynamic = 0` caused visible multi-second stalls on every click between tabs.

**Independent Test**:
- Verify `PatientProfileNav` renders all 8 `<Link>` items with `prefetch={true}` and `scroll={false}` in exact order (`البيانات`, `المواعيد`, `المستندات`, `التقييمات الطبية`, `المؤشرات الحيوية`, `قياسات InBody`, `الفواتير والمدفوعات`, `سجل التدقيق`) and zero `?tab=` query strings.
- Verify `src/app/admin/patients/[id]/loading.tsx` renders a structured clinical skeleton matching the patient profile card layout.
- Verify `next.config.ts` sets `experimental.staleTimes` (`dynamic: 30`, `static: 180`).

**Acceptance Scenarios**:

1. **Given** staff opens `/admin/patients/[id]` and views `البيانات`, **When** background prefetching completes and staff clicks `المواعيد` or `المستندات`, **Then** the route switches immediately from the Next.js Client Router Cache without re-fetching or scrolling to the top.
2. **Given** staff clicks a tab before its background prefetch completes, **When** navigation starts, **Then** `loading.tsx` displays an immediate clinical skeleton under the persistent header and navigation bar (never freezing on the old tab's content).
3. **Given** staff switches from `المواعيد` to `الفواتير والمدفوعات` and back to `المواعيد` within the `staleTimes` window, **When** returning to `المواعيد`, **Then** the cached segment renders instantaneously.

---

### Edge Cases

- **Legacy bookmarks or links to `/admin/patients/[id]`**: Continue to work seamlessly — they land on `البيانات` (Tab 1) with `المواعيد` one click away as Tab 2.
- **Direct deep link to `/admin/patients/[id]/appointments` for a non-existent patient**: Handled loudly by `AdminPatientDetailLayout` calling `notFound()` before the child page renders.
- **Data mutations while `staleTimes` is active** (e.g., Admin changes subscription tier via `TierOverrideDialog`, or records an InBody assessment): Server Actions calling `revalidateTag` / `revalidatePath` and client `router.refresh()` immediately bypass and invalidate the Client Router Cache.
- **Long horizontal nav bar on narrow/tablet screens**: All 8 tabs remain horizontally scrollable cleanly inside `PatientProfileNav` with `shrink-0` and crisp active contrast.

---

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: `DIAGNOSTICS_CONFIG.routes` in `src/config/diagnostics.ts` MUST expose `patientAppointments(patientId)` returning `/admin/patients/${encodeURIComponent(patientId)}/appointments`.
- **FR-002**: `diagnosticsCopyAr.patientTabs` and `diagnosticsCopyEn.patientTabs` MUST define `overview` as `'البيانات'` / `'Patient Data'` and add `appointments` as `'المواعيد'` / `'Appointments'`.
- **FR-003**: `src/app/admin/patients/[id]/page.tsx` MUST render **only** the dedicated `البيانات` Patient Full Data dossier view (`PatientFullDossierCards` in a balanced 2-column grid layout) and fetch **only** `getPatientProfile(patientId)` (zero appointment queries).
- **FR-004**: `src/app/admin/patients/[id]/appointments/page.tsx` MUST render the dedicated `المواعيد` view containing `PatientOverviewKpiStrip` + full-width `PatientAppointmentsList`, fetching `getPatientProfile(patientId)` (cached), `getPatientAppointments(patientId)`, and `assessmentDispatchRepository.findSummariesByAppointmentIds`.
- **FR-005**: `PatientFullDossierCards` MUST support a `layout?: 'stack' | 'grid'` prop (defaulting to `'grid'` on the dedicated `البيانات` route for a balanced 2-column desktop layout).
- **FR-006**: `PatientProfileNav` MUST render all 8 nested App Router routes in order: `البيانات`, `المواعيد`, `المستندات`, `التقييمات الطبية`, `المؤشرات الحيوية`, `قياسات InBody`, `الفواتير والمدفوعات`, `سجل التدقيق`, with `prefetch={true}`, `scroll={false}`, and zero `?tab=` query strings.
- **FR-007**: `src/app/admin/patients/[id]/loading.tsx` MUST provide a clean, light-clinical skeleton fallback under the persistent patient header and nav bar so uncached transitions never freeze on the previous tab.
- **FR-008**: `next.config.ts` MUST configure `experimental.staleTimes` (`dynamic: 30`, `static: 180`) using centralized numeric literals per Next.js 16 documentation so dynamic and prefetched route segments stay warm in the Client Router Cache.
- **FR-009**: `src/app/admin/patients/[id]/__tests__/patient-routes.test.ts` MUST verify strict route isolation for both `/admin/patients/[id]` (`البيانات` only) and `/admin/patients/[id]/appointments` (`المواعيد` only), plus all 8 nested links in `PatientProfileNav`.

### Key Entities

- **Patient Profile Route Tree** (`/admin/patients/[id]/*`):
  - `layout.tsx` (shared executive header + allergy alert + 8-tab `PatientProfileNav`)
  - `loading.tsx` (shared instant transition skeleton for child routes)
  - `page.tsx` (`البيانات` — full `PatientDoc` dossier only)
  - `appointments/page.tsx` (`المواعيد` — visit KPIs + `AppointmentDoc` timeline)
  - `documents/page.tsx`, `assessments/page.tsx`, `vitals/page.tsx`, `inbody/page.tsx`, `invoices/page.tsx`, `audit/page.tsx`

---

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: Landing on `/admin/patients/[id]` executes **0** appointment/encounter queries and **0** assessment-dispatch queries — only the cached `getPatientProfile` call.
- **SC-002**: `البيانات` (Tab 1) and `المواعيد` (Tab 2) are completely decoupled across separate Next.js App Router segments and independently testable.
- **SC-003**: Clicking any of the 8 navigation links triggers an immediate transition (0ms via Router Cache when prefetched, or instant `loading.tsx` skeleton without freezing when cold) with zero scroll jump (`scroll={false}`).
- **SC-004**: All targeted unit/route tests, ESLint on all modified files, `pnpm type-check`, and `pnpm build` pass with zero errors.

---

## Assumptions

- In local development (`next dev` / Turbopack), the very first visit to a previously uncompiled route incurs a one-time dev-server compilation cost that does not exist in production (`pnpm build && pnpm start`); `loading.tsx` ensures even that one-time dev compile responds visually immediately.
- `experimental.staleTimes` (`dynamic: 30`, `static: 180`) is a documented Next.js 16 configuration (`node_modules/next/dist/docs/01-app/03-api-reference/05-config/01-next-config-js/staleTimes.md`) that safely coexists with Server Action `revalidateTag` / `revalidatePath` invalidation.
