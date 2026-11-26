# Feature Specification: Patient Profile & Diagnostics RSC Serialization, Dynamic Locale, and Fail-Loud Hardening

**Feature Branch**: `079-patient-profile-rsc-locale-hardening`  
**Created**: 2026-11-18  
**Status**: Draft  
**Input**: Root-cause investigation and remediation of Next.js 16 RSC function-prop serialization crash (`ageYears: function ageYears`), remaining diagnostics RSC function-prop crashes (`versionLabel`), hardcoded Arabic/RTL locale anti-patterns, inline magic literals, and prohibited silent/legacy fallbacks across Admin Patient Profile and Diagnostics routes.

---

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Zero Non-Serializable Props Across Server → Client Boundaries (Priority: P1)

When staff visits `/admin/patients/[id]`, `/admin/patients/[id]/inbody`, or `/admin/services/reports/[reportId]/review`, Next.js Server Components pass only Flight-serializable primitive/plain-object props (such as `locale: 'ar' | 'en'` and plain data records) to `'use client'` components — never copy dictionaries containing formatter functions (`ageYears`, `versionLabel`, `countBadge`, etc.).

**Why this priority**: Passing objects containing functions across a Server Component → Client Component boundary causes an immediate fatal Next.js 16 runtime error (`Functions cannot be passed directly to Client Components unless you explicitly expose it by marking it with "use server"`). Standard Vitest `renderToStaticMarkup` tests do not catch this boundary violation because they execute in a single Node realm without RSC Flight serialization.

**Independent Test**:
- Recursively traverse the React element trees returned by `AdminPatientDetailLayout`, `AdminPatientDataPage`, `AdminPatientAppointmentsPage`, `AdminPatientInBodyPage`, and `AdminServiceReportReviewPage`, inspecting every prop passed to `'use client'` components (except explicitly allowed Server Action props on `DocumentExtractionReview`) and asserting zero plain JS functions exist anywhere inside nested objects/arrays.

**Acceptance Scenarios**:
1. **Given** an authenticated staff member opens `/admin/patients/[id]`, **When** `AdminPatientDetailLayout` renders `PatientIdCopyChip`, `PatientProfileHeaderActions`, and `PatientProfileNav`, **Then** only serializable primitives/plain strings cross the RSC boundary and the page renders with zero runtime serialization errors.
2. **Given** an authenticated staff member with `clinical:inbody:read` opens `/admin/patients/[id]/inbody`, **When** `AdminPatientInBodyPage` renders `PatientInBodyQuickCapture`, **Then** only serializable `locale` and `patientId` cross the RSC boundary (never `diagnosticsCopyAr` containing `versionLabel`).
3. **Given** an authenticated staff member opens `/admin/services/reports/[reportId]/review`, **When** `AdminServiceReportReviewPage` renders `DocumentExtractionReview`, **Then** `DocumentExtractionReview` resolves its copy dictionary locally from the serializable `locale` prop rather than receiving a `copy` object containing `common.versionLabel`.

---

### User Story 2 - Dynamic Bilingual Locale & Direction Without Hardcoded Arabic/RTL (Priority: P1)

When staff switches admin language between Arabic (`ar`/`eg`/`sa`/`ae`) and English (`en`) via the admin language switcher (`NEXT_LOCALE` / `NS_LOCALE` cookie), every patient profile route (`/admin/patients/[id]` and all 7 nested sub-routes) and the service report review route dynamically render in the active locale (`ar` or `en`), apply the matching `dir` (`rtl` or `ltr`), use logical CSS alignment (`text-start` instead of `text-right`), and format times/timestamps in the active locale.

**Why this priority**: Currently, `.en.ts` copy files exist (`patient-profile.en.ts`, `diagnostics.en.ts`, `assessments.en.ts`), yet every patient profile route and component hardcodes `patientProfileCopyAr`, `diagnosticsCopyAr`, `dir="rtl"`, `locale="ar"`, `'ar-EG'`, and silent default fallbacks (`copy = patientProfileCopyAr`), violating Constitution Principle II (No Hardcoded Values) and Spec 047 (Locale Architecture).

**Independent Test**:
- Mock `cookies()` with `NEXT_LOCALE=en` and `NEXT_LOCALE=eg` (Arabic) and verify that `AdminPatientDetailLayout`, `AdminPatientDataPage`, `AdminPatientAppointmentsPage`, `AdminPatientDocumentsPage`, `AdminPatientAssessmentsPage`, `AdminPatientVitalsPage`, `AdminPatientInBodyPage`, `AdminPatientInvoicesPage`, `AdminPatientAuditPage`, and `AdminServiceReportReviewPage` render English (`dir="ltr"`) vs Arabic (`dir="rtl"`) labels accurately without any default-Arabic prop fallbacks.

**Acceptance Scenarios**:
1. **Given** cookie `NEXT_LOCALE=en`, **When** staff opens `/admin/patients/[id]` and navigates across all nested tabs, **Then** every heading, badge, button, table header, date/time label, and empty state renders in English with `dir="ltr"`.
2. **Given** cookie `NEXT_LOCALE=eg` (or `ar`), **When** staff opens `/admin/patients/[id]` and navigates across all nested tabs, **Then** every label renders in Arabic with `dir="rtl"`.
3. **Given** any patient profile or diagnostics presentation component is instantiated in code or tests, **When** inspected via TypeScript, **Then** `locale: AdminUiLocale` is explicitly required (no silent `copy = ...Ar` or `locale = 'ar'` fallbacks hiding missing wiring).

---

### User Story 3 - Fail-Loud Error Handling & Removal of Prohibited Silent/Legacy Fallbacks (Priority: P1)

When ERPNext or PostgreSQL queries fail or patient fields are absent, the patient profile routes fail loudly and accurately instead of swallowing exceptions, fabricating demographic values, or falling back to deprecated flat `Patient` subscription fields.

**Why this priority**: Constitution Principle I (Fail Loud), Principle IV / Architectural Error #007 (Rule 14: native ERPNext `Subscription` linked to `Customer`), and Engineering Principle §4 (No Backward Compatibility Without Authorization) strictly prohibit silent `.catch(() => null)`, data-fabricating `|| 'Egypt'` / `|| 'Active'` fallbacks, and legacy `Patient.custom_subscription_tier` / `Patient.custom_subscription_expires_at` lookups.

**Independent Test**:
- Verify `AdminPatientDetailLayout`, `AdminPatientDataPage`, and `AdminPatientAppointmentsPage` resolve subscriptions exclusively through `erpnextSubscriptionGateway.getActiveSubscriptionForCustomer(profile.customer)` — never reading `profile.custom_subscription_tier` or `profile.custom_subscription_expires_at`.
- Verify `AdminPatientAssessmentsPage` propagates `getPatientProfile` failures instead of swallowing them with `.catch(() => null)`, and `AdminPatientAppointmentsPage` calls `notFound()` when `!profile` and propagates `findSummariesByAppointmentIds` errors loudly.
- Verify missing `country`, `custom_family_role`, and `status` render explicit unrecorded states (`notRecorded`) rather than fabricating `'Egypt'`, `'Primary Account Holder'`, or `'Active'`.

**Acceptance Scenarios**:
1. **Given** a patient record with `customer = 'CUST-1'` and an active native ERPNext `Subscription` on `CUST-1`, **When** staff opens `/admin/patients/[id]` or `/admin/patients/[id]/appointments`, **Then** the subscription badge and expiry snapshot reflect the Customer's native `Subscription` exclusively.
2. **Given** a patient record with no `country`, no `custom_family_role`, and empty `status`, **When** staff views the header and Patient Data dossier, **Then** those fields display the localized `notRecorded` state instead of fabricated `'Egypt'`, `'Primary Account Holder'`, or `'Active'`.
3. **Given** `assessmentDispatchRepository.findSummariesByAppointmentIds` or `getPatientProfile` rejects with an infrastructure error, **When** the route renders, **Then** the error surfaces loudly with structured context (captured by Next.js error boundary) rather than silently returning `{}` or `null`.

---

### User Story 4 - Zero Inline Magic Literals in Patient Profile Config & Metrics (Priority: P2)

All domain thresholds, limits, sort sentinels, status badge classes, and cookie keys used across patient profile routes and utilities reside in centralized `src/config/` modules.

**Why this priority**: Eliminates scattered magic constants (`'free'`, `cleaned.length >= 6`, `'23:59:59'`, `30`, inline `STATUS_STYLE` maps, inline Tailwind fallback strings) in compliance with Constitution Principle II.

**Independent Test**:
- Static audit & unit tests confirm `PATIENT_PROFILE_CONFIG` owns `auditLogLimit`, `minTelDigits`, `missingTimeSortSentinel`, `assessmentStatusStyles`, `defaultBadgeStyle`, and `subscription.freeTierKey`, with zero inline magic duplicates in route or component files.

---

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: A centralized server helper (`src/lib/i18n/server-locale.ts`) MUST resolve the active `AdminUiLocale` (`'ar' | 'en'`) and `dir` (`'rtl' | 'ltr'`) from Next.js `cookies()` using centralized cookie name constants (`NEXT_LOCALE`, `NS_LOCALE`).
- **FR-002**: Centralized typed copy selectors `getPatientProfileCopy(locale)` and `getDiagnosticsCopy(locale)` MUST return the corresponding AR or EN dictionary cleanly, and every patient profile / diagnostics Client Component MUST accept serializable `locale: AdminUiLocale` instead of receiving non-serializable `copy` objects from Server Components.
- **FR-003**: `AdminPatientInBodyPage` (`src/app/admin/patients/[id]/inbody/page.tsx`) and `AdminServiceReportReviewPage` (`src/app/admin/services/reports/[reportId]/review/page.tsx`) MUST NOT pass `diagnosticsCopyAr` (or any object containing `versionLabel` or other functions) to `'use client'` components (`PatientInBodyQuickCapture`, `DocumentExtractionReview`).
- **FR-004**: `AdminPatientDetailLayout`, `AdminPatientDataPage`, and `AdminPatientAppointmentsPage` MUST hydrate subscription state exclusively via `erpnextSubscriptionGateway.getActiveSubscriptionForCustomer(profile.customer)` (Rule 14) and MUST NOT read legacy `profile.custom_subscription_tier` or `profile.custom_subscription_expires_at` *(requires explicit breaking-change authorization per §4)*.
- **FR-005**: `AdminPatientAssessmentsPage` MUST NOT call `.catch(() => null)` on `getPatientProfile(patientId)`; `AdminPatientAppointmentsPage` MUST call `notFound()` when `!profile` and MUST NOT silently swallow `assessmentDispatchRepository.findSummariesByAppointmentIds` errors.
- **FR-006**: Missing `profile.country`, `profile.custom_family_role`, and `profile.status` MUST display explicit localized unrecorded copy (`notRecorded`) — never fabricated defaults (`'Egypt'`, `'Primary Account Holder'`, `'Active'`).
- **FR-007**: Silent `copy = ...Ar` default prop fallbacks MUST be removed from `PatientIdCopyChip`, `PatientProfileHeaderActions`, `PatientOverviewKpiStrip`, `PatientFullDossierCards`, `PatientInBodyQuickCapture`, and `DocumentExtractionReview`.
- **FR-008**: All inline magic literals (`'free'`, `6`, `'23:59:59'`, `30`, `STATUS_STYLE`, inline fallback badge Tailwind classes, `'ar-EG'`) MUST be centralized in `src/config/patient-profile.ts` / `src/config/locale.ts`.
- **FR-009**: An automated RSC-serializability test helper MUST verify that every Server Component in the patient profile and diagnostics review routes passes zero plain JavaScript functions inside non-Server-Action props to `'use client'` components.

### Key Entities

- **`AdminUiLocale`**: Canonical binary UI locale (`'ar' | 'en'`) derived from `SupportedLocale` (`en` → `'en'`, all Arabic regional variants `sa | eg | ae | ar` → `'ar'`).
- **`AdminLocaleResolution`**: `{ locale: AdminUiLocale; dir: 'rtl' | 'ltr'; intlLocale: 'ar-EG' | 'en-US' }`.
- **`CustomerSubscription` (native ERPNext `Subscription`)**: Authoritative commercial subscription record hydrated via `erpnextSubscriptionGateway.getActiveSubscriptionForCustomer(customerId)`.

---

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: Visiting `/admin/patients/[id]`, all 7 nested patient profile sub-routes (including `/inbody` and `/appointments`), and `/admin/services/reports/[reportId]/review` produces zero Next.js RSC serialization errors.
- **SC-002**: Toggling the admin language cookie between `en` and `eg`/`ar` switches 100% of labels, `dir`, table alignment, and date/time formatting across all patient profile and report review routes.
- **SC-003**: Zero occurrences of `custom_subscription_tier`, `custom_subscription_expires_at`, `.catch(() => null)`, `defaultCountry`, `defaultFamilyRole`, `|| 'Active'`, or `copy = patientProfileCopyAr` / `copy = diagnosticsCopyAr` remain in patient profile and diagnostics routes/components.
- **SC-004**: Full verification gate (`pnpm lint && pnpm type-check && pnpm test && pnpm build`) passes with zero warnings and zero errors.
