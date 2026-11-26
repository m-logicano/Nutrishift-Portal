# Phase 0 Research: Patient Profile & Diagnostics RSC Serialization, Dynamic Locale, and Fail-Loud Hardening

**Feature**: `079-patient-profile-rsc-locale-hardening`  
**Date**: 2026-11-18  

---

## Decision 1: Eliminate Server → Client `copy` Object Props in Favor of Serializable `locale: AdminUiLocale`

- **Decision**: Pass only `locale: AdminUiLocale` (`'ar' | 'en'`) from Server Components to Client Components, and resolve the static copy dictionary inside each Client Component via pure selector functions `getPatientProfileCopy(locale)` and `getDiagnosticsCopy(locale)`.
- **Rationale**:
  - Next.js 16 (React 19 RSC) Flight serialization rejects any plain JavaScript function inside props crossing a `'use client'` boundary.
  - Copy modules in `src/copy/` intentionally include typed formatter lambdas (`header.ageYears`, `common.versionLabel`, `kpis.visitsCompletedSubtitle`, `countBadge`, etc.) for type-safe interpolation.
  - Narrowing props via ad-hoc `Pick<Copy, ...>` subsets at every boundary is brittle: adding one formatter to a picked sub-object silently breaks runtime while Vitest `renderToStaticMarkup` tests still pass.
  - Passing `locale: 'ar' | 'en'` guarantees by type construction that **only a 2-byte primitive string** crosses the RSC boundary, enables true AR/EN switching in every Client Component, and removes all silent `copy = ...Ar` default prop fallbacks.
- **Alternatives considered**:
  1. *Convert all copy formatter functions to template strings (`"{years} yrs"`) across `src/copy/`*: Rejected because it weakens TypeScript compile-time parameter checking across dozens of existing copy files and introduces runtime string-replacement helpers (`replace('{years}', ...)`).
  2. *Keep `Pick<Copy, ...>` prop-picking per component*: Rejected because it fails to fix `DocumentExtractionReview` (which actually calls `copy.common.versionLabel(report.version)` on line 252) and leaves the boundary fragile to future edits.

---

## Decision 2: Centralized Server Locale Resolver (`src/lib/i18n/server-locale.ts`) & Config (`src/config/locale.ts`)

- **Decision**: Extract a single server helper `resolveAdminLocale()` (using `cookies()` from `next/headers`) backed by centralized constants in `src/config/locale.ts` (`cookieNames: ['NEXT_LOCALE', 'NS_LOCALE']`, `supportedLocales`, `defaultSupportedLocale`, `intlLocaleMap`), returning `{ locale: 'ar' | 'en', dir: 'rtl' | 'ltr', intlLocale: 'ar-EG' | 'en-US' }`.
- **Rationale**:
  - Currently, `NEXT_LOCALE` / `NS_LOCALE` cookie parsing is copy-pasted across 9 separate Server Components (`src/app/layout.tsx`, `src/app/admin/layout.tsx`, `clinic-care/*`, `online-care/*`), while all 9 patient profile & diagnostics routes ignore cookies completely and hardcode Arabic/RTL.
  - Centralizing resolution in `src/lib/i18n/server-locale.ts` follows SOLID Single Responsibility and Constitution Principle II (zero hardcoded cookie names or `'ar-EG'` strings inline).
  - Note: When no locale cookie has been set yet on a brand-new session, `LOCALE_CONFIG.defaultUiLocale` (`'ar'`) is an explicit product configuration default (not an error fallback), matching `AdminLayout`. If an unrecognized/corrupt cookie value is present, log a structured warning with the invalid value before applying the configured default.
- **Alternatives considered**:
  1. *Inline `cookies()` parsing in every patient profile page*: Rejected — duplicates logic across 10 routes and violates DRY / Principle II.
  2. *Read `LocaleContext` (`useSafeLocale()`) inside Client Components only*: Rejected — Server Components (`layout.tsx`, `PatientFullDossierCards`, `PatientOverviewKpiStrip`, `PatientDocumentsGrid`, `PatientVitalsTable`, `PatientInvoicesList`, `PatientAuditLogTable`) cannot call React hooks and require server-resolved `locale` for SSR HTML consistency with zero hydration mismatch.

---

## Decision 3: Single Authoritative Subscription Source (`CustomerSubscriptionPort` / Native ERPNext `Subscription`)

- **Decision**: Remove all reads of `profile.custom_subscription_tier` and `profile.custom_subscription_expires_at` from `AdminPatientDetailLayout`, `AdminPatientDataPage`, and `AdminPatientAppointmentsPage`. Hydrate subscription state strictly via `erpnextSubscriptionGateway.getActiveSubscriptionForCustomer(profile.customer)`. When a patient has no `customer` or no active `Subscription`, pass `PATIENT_PROFILE_CONFIG.subscription.freeTierKey` and `expiresAt = null` into `computeSubscriptionExpirySnapshot`.
- **Rationale**:
  - Directly enforces Architectural Error #007 (Rule 14: `Customer` owns native ERPNext `Subscription`; `Patient` is a clinical EHR record and never owns commercial subscription fields).
  - `custom_subscription_expires_at` does not exist on live ERPNext `Patient` (caused HTTP 417 in #007), yet Spec 078's newly added `page.tsx` and `appointments/page.tsx` accidentally re-introduced `profile.custom_subscription_tier` and `profile.custom_subscription_expires_at`!
  - Directly enforces Engineering Principle §4 (No Backward Compatibility Without Authorization) — requires explicit user sign-off on removing the legacy `Patient.custom_subscription_tier` fallback.
- **Alternatives considered**:
  1. *Keep `customerSubscription?.tier ?? profile.custom_subscription_tier` fallback*: Rejected — explicitly prohibited by Architectural Error #007 (Rule 14) and Principle §4.

---

## Decision 4: Fail-Loud Error Propagation & Honest Unrecorded Field Rendering

- **Decision**:
  1. In `src/app/admin/patients/[id]/assessments/page.tsx`, remove `.catch(() => null)` on `getPatientProfile(patientId)` and call `notFound()` if `!profile` (matching `layout.tsx`).
  2. In `src/app/admin/patients/[id]/appointments/page.tsx`, call `notFound()` if `!profile`, and remove the silent `try { ... } catch { console.warn(...) }` around `assessmentDispatchRepository.findSummariesByAppointmentIds(apptIds)` so DB failures surface loudly with structured context to the Next.js error boundary.
  3. In `layout.tsx` and `PatientFullDossierCards.tsx`, remove fabricated defaults:
     - `profile.country` empty → display `copy.header.contactBar.notRecorded` / `dossier.notRecorded` (never fabricate `'Egypt'` / `'مصر'`).
     - `profile.custom_family_role` empty → display `dossier.notRecorded` (never fabricate `'Primary Account Holder'`).
     - `profile.status` empty → render an explicit unrecorded/unknown badge (`copy.header.statusNotRecorded`) instead of assuming `'Active'`.
  4. In `PatientProfileHeaderActions.tsx`, `PatientOverviewKpiStrip.tsx`, `PatientFullDossierCards.tsx`, `PatientInBodyQuickCapture.tsx`, and `DocumentExtractionReview.tsx`, make `locale: AdminUiLocale` required (no silent `= 'ar'` or `= patientProfileCopyAr` fallback defaults).
  5. In `PatientInBodyQuickCapture.tsx`, require server actions returning `{ success: false }` to provide a non-empty `error` string, throwing/logging loudly if an action violates that contract instead of silently substituting a generic fallback.
- **Rationale**: Enforces Constitution Principle I (Fail Loud — Never Silent Fallbacks). Fabricating `'Egypt'` or `'Active'` in a clinical EHR header can mislead clinicians and hides ERPNext data-integrity issues.
- **Alternatives considered**:
  1. *Render inline warning banners inside `appointments/page.tsx` if assessment summaries fail*: Viable only if assessment summaries are explicitly defined as optional degraded enrichment in a typed `Result<T>` with visible UI error alert (never silent `{}`). However, failing loud to the route error boundary is simpler, consistent with all other ERPNext/DB queries in `patients/[id]/*`, and follows `engineering-principles.md §1`.

---

## Decision 5: Automated RSC Prop-Serializability Guard in Vitest

- **Decision**: Add a lightweight pure test utility `assertRscSerializable(value, path)` in `src/app/admin/patients/[id]/__tests__/patient-routes.test.ts` (and reuse in diagnostics route tests) that inspects the React element tree returned by async Server Components, identifies every rendered `'use client'` component (or mocked client module), and throws if any non-Server-Action prop recursively contains `typeof v === 'function'`, `typeof v === 'symbol'`, or non-plain class instances.
- **Rationale**: Vitest `renderToStaticMarkup` does not execute React Flight serialization. Walking the React element tree returned by Server Component functions catches RSC boundary regressions instantaneously in `pnpm test` before `pnpm build` or browser navigation.
- **Alternatives considered**:
  1. *Playwright E2E only*: Too slow and requires live ERPNext + PostgreSQL + Next dev server; unit-level element-tree validation runs in <50ms in `pnpm test`.

---

## Decision 6: Reconciliation with Active Spec 078 (`078-patient-profile-data-tab-instant-nav`)

- **Decision**: Align all file paths in Spec 079 with the current live workspace layout (which already includes `src/app/admin/patients/[id]/page.tsx` as `AdminPatientDataPage` and `src/app/admin/patients/[id]/appointments/page.tsx` as `AdminPatientAppointmentsPage`, plus `PatientProfileNav` with 8 nested routes).
- **Rationale**: Prevents merge conflicts with Spec 078 while immediately fixing the regressed `custom_subscription_tier` / `custom_subscription_expires_at` lookups that landed in `page.tsx` and `appointments/page.tsx`.
