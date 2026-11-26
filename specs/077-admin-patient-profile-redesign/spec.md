# Feature Specification: Admin Full Patient Profile Redesign

**Feature Branch**: `077-admin-patient-profile-redesign`  
**Created**: 2026-11-18  
**Status**: Draft  
**Input**: User description: "When I click a patient name in the admin console, I want to see the patient's full profile with their full data, with improved visual polish and clinical hierarchy (executive header, KPI summary, layout, and spacing)."

---

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Executive Clinical Header & Safety Awareness (Priority: P1)

When a clinic administrator, receptionist, or dietitian opens a patient's profile (`/admin/patients/[id]`) by clicking a patient's name in `/admin/patients` or from the Quick Card modal, they immediately see an executive Nutrishift-branded clinical header with the patient's core identity, subscription badge, computed age, direct contact actions (1-click Copy Patient ID, WhatsApp, Call), and a persistent clinical allergy alert banner whenever allergies are recorded.

**Why this priority**: Staff rely on the top header across all 7 profile sections for instant identity verification, communication, and clinical safety (allergies). Improving the shared layout delivers immediate value on every sub-route without adding extra API queries.

**Independent Test**: Render `AdminPatientDetailLayout` with a full `PatientDoc` (including `dob`, `allergies`, `mobile`, `custom_subscription_tier`, `custom_subscription_expires_at`, `primary_healthcare_practitioner`) and verify:
- Only `getPatientProfile(patientId)` is called (zero cross-ledger overfetching).
- Monogram avatar, canonical `SubscriptionStatusBadge`, Copy ID button, WhatsApp link (`wa.me`), `tel:` link, `TierOverrideDialog`, and Allergy Alert Banner render accurately.
- When `allergies` is empty/null, the Allergy Alert Banner is omitted cleanly.

**Acceptance Scenarios**:

1. **Given** a patient exists in ERPNext with `dob`, `mobile`, `email`, `allergies`, `custom_subscription_tier`, and `primary_healthcare_practitioner`, **When** staff navigates to `/admin/patients/[id]`, **Then** the header renders the Nutrishift forest-green hero card with monogram avatar, computed age, canonical `SubscriptionStatusBadge`, active status pill, Copy Patient ID button, WhatsApp & Call quick actions, essential contact bar, and a high-contrast clinical allergy alert banner.
2. **Given** a patient has no recorded `allergies`, **When** staff opens `/admin/patients/[id]`, **Then** no allergy warning banner is displayed and the layout stays compact.
3. **Given** staff clicks the Copy Patient ID button, **When** clipboard copy completes, **Then** visual confirmation feedback appears for the configured timeout and resets automatically.
4. **Given** the patient ID does not exist in ERPNext (`getPatientProfile` returns `null`), **When** staff navigates to `/admin/patients/[id]`, **Then** Next.js `notFound()` is triggered loudly.

---

### User Story 2 - Full Patient Data Dossier & Clinical KPI Summary on Default Landing Route (Priority: P1)

When staff clicks a patient's name and lands on `/admin/patients/[id]`, they see both a **4-card Clinical KPI Summary Strip** (Total & Completed Visits, Next Scheduled Visit, Subscription & Expiry Countdown, Insurance & Clinical Safety Status) and a **12-column Bento layout** displaying the patient's **complete ERPNext data dossier** (Personal & Demographics, Clinical Background, Insurance Coverage, Billing & Family Account Linkage) alongside their **Appointments & Visits Timeline**.

**Why this priority**: Currently, clicking a patient name lands on a page showing only an appointments list while hiding 15+ ERPNext fields (`dob`, `occupation`, `custom_job_company`, `custom_referral_source`, `workflow_state`, `medical_history`, `allergies`, `primary_healthcare_practitioner`, 5 insurance fields, `custom_family_role`, `custom_primary_patient`, `custom_subscription_expires_at`). Surfacing all of this data directly answers the user's core requirement.

**Independent Test**: Render `AdminPatientAppointmentsPage` with mocked `getPatientProfile` and `getPatientAppointments`, and verify:
- All 4 KPI cards render accurate counts/dates derived from `profile` and `appointments`.
- All 4 dossier cards (Personal & Demographics, Clinical Background, Insurance Coverage, Billing & Family Linkage) render every populated ERPNext field and explicit localized empty states when optional fields are absent.
- If `custom_primary_patient` is populated, it renders as a clickable link to `/admin/patients/[custom_primary_patient]`.
- Neither `getPatientFiles`, `getPatientVitalSigns`, `getPatientInvoices`, nor `getPatientAuditLogs` is called.

**Acceptance Scenarios**:

1. **Given** a patient with full ERPNext metadata (demographics, insurance, medical history, allergies, family linkage) and multiple appointments (Scheduled, Closed, No-Show), **When** staff visits `/admin/patients/[id]`, **Then** the KPI strip displays exact total/completed counts, the nearest upcoming scheduled appointment, subscription expiry countdown, and insurance coverage badge; and the 4 dossier cards display every populated field cleanly.
2. **Given** a self-pay patient without insurance details and with no appointments yet, **When** staff visits `/admin/patients/[id]`, **Then** the Insurance card shows an explicit "Self-Pay / No Insurance" state, KPI cards show zero / "No upcoming visits" cleanly, and the appointments timeline shows a polished empty state.
3. **Given** a dependent family member patient with `custom_family_role` and `custom_primary_patient`, **When** staff inspects the Billing & Family card, **Then** they see the family role badge and a direct link to the primary account holder's profile.

---

### User Story 3 - Refined Nested Section Navigation (Priority: P2)

When staff navigates between the 7 nested App Router views of a patient profile (Overview & Full Profile, Documents, Clinical Assessments, Vital Signs, InBody Composition, Billing & Invoices, Audit Log), the navigation bar provides clear active-route visual contrast, smooth horizontal scrolling on narrow viewports, and maintains strict App Router URL navigation without `?tab=` query strings.

**Why this priority**: Clear spatial orientation across the 7 clinical sub-routes improves clinical speed and visual polish while honoring Nutrishift's nested-routing architecture (Architectural Error #001).

**Independent Test**: Render `PatientProfileNav` with different mocked `usePathname()` values and verify active `aria-current="page"` state, exact nested `href` URLs, and absence of any `?tab=` parameters.

**Acceptance Scenarios**:

1. **Given** staff is on `/admin/patients/PAT-1/inbody`, **When** `PatientProfileNav` renders, **Then** the InBody link has `aria-current="page"` and active visual styling while all other links remain inactive.
2. **Given** staff clicks or middle-clicks any section link, **When** navigation occurs, **Then** the browser navigates to the dedicated App Router sub-route so sections can be bookmarked or opened side-by-side.

---

### User Story 4 - Visual Cohesion Across Patient Profile Sub-Routes (Priority: P3)

When staff switches from the redesigned Overview to Documents, Clinical Assessments, Vital Signs, Invoices, or Audit Log, every card shares unified Nutrishift clinical card borders, header typography, badge hierarchy, table contrast, and clean empty states.

**Why this priority**: Prevents visual jarring between the upgraded header/overview and the sibling domain views.

**Independent Test**: Render each sub-route widget (`PatientDocumentsGrid`, `PatientVitalsTable`, `PatientInvoicesList`, `PatientAuditLogTable`, `AdminPatientAssessmentsPage`) with populated and empty datasets and verify consistent card framing, headers, and zero runtime errors.

**Acceptance Scenarios**:

1. **Given** a patient with records in Documents, Assessments, Vitals, Invoices, and Audit Log, **When** staff visits each nested sub-route, **Then** all cards follow consistent rounded-2xl framing, crisp header icons/counters, readable tabular numbers, and subtle hover states.
2. **Given** a patient with empty datasets in any sub-route, **When** staff visits that sub-route, **Then** a structured clinical empty state with icon and descriptive message renders instead of plain unstyled text.

---

### Edge Cases

- **Missing or malformed `dob`**: Age calculation MUST return `null` (never `NaN` or negative age) and omit the age suffix gracefully while showing a "Not recorded" fallback in the Demographics card.
- **Future `dob`**: Treated as invalid for age display (`null`), preventing negative age artifacts.
- **Expired vs. expiring-soon vs. lifetime subscription**: `custom_subscription_expires_at` in the past surfaces an explicit "Expired" status; within 7 days surfaces an amber "Expiring soon (N days)" alert; absent expiry on a paid tier displays "Active / No expiry set"; `'free'` tier displays Free state cleanly.
- **Phone numbers with local Egyptian formats vs. international formats**: WhatsApp URL MUST use the centralized `buildWhatsAppUrl(profile.mobile)` utility; if invalid/missing, the WhatsApp and Call buttons are cleanly omitted rather than rendering broken `wa.me/` or `tel:` links.
- **Very long `medical_history`, `allergies`, or `email` values**: Must wrap or truncate cleanly without breaking the 12-column Bento grid or overflowing mobile viewports.
- **Special characters / URL-encoded patient IDs**: All links MUST use `encodeURIComponent(patientId)` consistently via `DIAGNOSTICS_CONFIG.routes`.

---

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: The shared patient profile layout (`src/app/admin/patients/[id]/layout.tsx`) MUST fetch **only** `getPatientProfile(patientId)` and MUST NOT fetch appointments, documents, vitals, InBody, invoices, or audit logs.
- **FR-002**: The profile header MUST display the patient's full name, monogram avatar, Patient ID with 1-click copy action, Customer billing ID (when present), registration date, computed age & gender (when present), active status indicator, and the canonical `SubscriptionStatusBadge` (removing duplicate inline tier badge maps).
- **FR-003**: The profile header MUST provide direct quick actions: WhatsApp chat link (via `buildWhatsAppUrl`), direct phone call (`tel:`), Admin-only `TierOverrideDialog`, Book Appointment link, and Upload Document link.
- **FR-004**: Whenever `profile.allergies` contains a non-empty trimmed value, the shared profile layout MUST display a prominent clinical allergy alert strip visible across all nested patient sub-routes.
- **FR-005**: The default overview route (`src/app/admin/patients/[id]/page.tsx`) MUST render a 4-card KPI Summary Strip computed purely from `profile` and `appointments`: Total & Completed Visits, Next Scheduled Visit, Subscription Status & Expiry Countdown, and Insurance & Clinical Coverage Summary.
- **FR-006**: The default overview route MUST display a full structured Patient Dossier covering all ERPNext `PatientDoc` fields across 4 cards: (1) Personal & Demographics, (2) Clinical Background, (3) Insurance Coverage, and (4) Billing & Family Account Linkage.
- **FR-007**: When `profile.custom_primary_patient` is populated, the Billing & Family card MUST render a clickable link to `/admin/patients/[encodedPrimaryPatientId]`.
- **FR-008**: The default overview route MUST continue rendering the patient's appointments timeline (`PatientAppointmentsList`) with assessment dispatch triggers (`AppointmentAssessmentsModal`), upgraded to match the new visual hierarchy.
- **FR-009**: `PatientProfileNav` MUST preserve all 7 nested App Router routes (`/`, `/documents`, `/assessments`, `/vitals`, `/inbody`, `/invoices`, `/audit`) with zero `?tab=` query strings and upgraded active/inactive visual contrast.
- **FR-010**: All user-facing strings, labels, empty states, and tooltips introduced or updated by this redesign MUST be centralized in `src/copy/patient-profile.ar.ts` and `src/copy/patient-profile.en.ts` (strictly type-checked against each other), and all thresholds/styling tokens in `src/config/patient-profile.ts`.
- **FR-011**: Pure domain calculations (age computation from DOB, subscription expiry countdown, appointment KPI aggregation, clinical safety/coverage flags) MUST live in a dedicated framework-agnostic helper (`src/lib/patients/patient-profile-metrics.ts`) backed by unit tests.
- **FR-012**: Sibling patient profile widgets (`PatientDocumentsGrid`, `PatientVitalsTable`, `PatientInvoicesList`, `PatientAuditLogTable`, `AdminPatientAssessmentsPage`) MUST be harmonized to match the redesigned card framing, typography, and structured empty states.

### Key Entities

- **PatientDoc** *(existing ERPNext Patient schema)*: Core patient record containing identity (`name`, `patient_name`, `customer`), demographics (`sex`, `dob`, `blood_group`, `country`, `occupation`, `custom_job_company`, `custom_referral_source`), clinical metadata (`allergies`, `medical_history`, `primary_healthcare_practitioner`, `workflow_state`), insurance metadata (`custom_insurance_company`, `custom_insurance_plan`, `custom_insurance_policy_no`, `custom_insurance_code`, `custom_insurance_expiry`), subscription metadata (`custom_subscription_tier`, `custom_subscription_expires_at`, `status`), and family metadata (`custom_family_role`, `custom_primary_patient`).
- **AppointmentDoc** *(existing ERPNext Appointment/Encounter schema)*: Clinical visits linked to the patient used for the visit timeline and derived KPI metrics.
- **PatientProfileMetrics** *(derived read-only view model)*: Computed age, subscription expiry state (`daysRemaining`, `isExpiringSoon`, `isExpired`), visit KPIs (`total`, `completed`, `upcoming`, `cancelledOrNoShow`, `nextAppointment`, `lastCompletedDate`), and clinical safety/coverage flags (`hasAllergies`, `hasMedicalHistory`, `hasInsurance`).

---

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: 100% of populated ERPNext `PatientDoc` profile fields (22+ clinical, demographic, insurance, subscription, and family attributes) are visible immediately on `/admin/patients/[id]` without navigating away or opening developer tools.
- **SC-002**: Zero additional cross-ledger ERPNext requests are introduced on `layout.tsx` or `page.tsx`; `patient-routes.test.ts` route-isolation assertions remain 100% green.
- **SC-003**: 100% of new UI strings reside in `src/copy/patient-profile.{ar,en}.ts` and 100% of numeric thresholds/status style mappings reside in `src/config/patient-profile.ts`.
- **SC-004**: Clinical allergies surface within the top viewport fold on all 7 nested patient profile routes whenever `profile.allergies` is non-empty.
- **SC-005**: Unit test coverage covers age edge cases, subscription expiry thresholds, appointment KPI aggregation, dossier card rendering, and nested route isolation.
- **SC-006**: Full verification gate (`pnpm lint && pnpm type-check && pnpm test && pnpm build`) passes with zero errors and zero warnings.

---

## Assumptions

- Inline editing of ERPNext patient fields (e.g., Edit Patient Modal) and querying linked sibling family members via a separate ERPNext Customer lookup are out of scope for this iteration and can be added cleanly as a follow-up feature without breaking the redesigned layout.
- The admin patient profile defaults to Arabic (`patientProfileCopyAr`, `dir="rtl"`) consistent with `AdminPatientInBodyPage`, `AdminPatientAssessmentsPage`, and `PatientProfileNav`, while maintaining a strictly-typed English copy twin (`patientProfileCopyEn`) for future locale toggle parity.
- Existing Next.js `fetch` cache/tag deduplication (`tags: ['patient-${patientId}']`, `revalidate: 300`) handles reusing `getPatientProfile(patientId)` across `layout.tsx` and `page.tsx` with zero duplicate network cost during a single RSC render pass.
