# Tasks: Patient Profile & Diagnostics RSC Serialization, Dynamic Locale, and Fail-Loud Hardening

**Feature**: `079-patient-profile-rsc-locale-hardening`  
**Plan**: [plan.md](./plan.md) | **Spec**: [spec.md](./spec.md) | **Contracts**: [rsc-locale-hardening.contract.ts](./contracts/rsc-locale-hardening.contract.ts)

---

## Phase 1: Foundational Config, Locale Resolution, & Bilingual Copy Selectors

- [X] **T001** Create `src/config/locale.ts` defining `LOCALE_CONFIG` (`cookieNames`, `supportedLocales`, `defaultUiLocale`, `dirByUiLocale`, `intlByUiLocale`) and `AdminUiLocale` / `AdminLocaleResolution` types.
- [X] **T002** Create `src/lib/i18n/server-locale.ts` implementing `resolveAdminLocale()` (reads `cookies()` via `LOCALE_CONFIG`, logs structured warning on unrecognized cookie values, returns `{ locale, dir, intlLocale }`) and pure `resolveLocaleFromRawValue(raw)`.
- [X] **T003** Update `src/config/patient-profile.ts` to add `auditLogLimit`, `minTelDigits`, `missingTimeSortSentinel`, `defaultBadgeStyle`, and `assessmentStatusStyles`.
- [X] **T004** Update `src/lib/patients/patient-profile-metrics.ts` to replace the inline `'23:59:59'` sentinel with `PATIENT_PROFILE_CONFIG.missingTimeSortSentinel`.
- [X] **T005** Update `src/copy/patient-profile.en.ts` and `src/copy/patient-profile.ar.ts`: add `header.statusNotRecorded` and `subRoutes.assessments.emptyDispatchesDescription`, remove fabricated `header.contactBar.defaultCountry` and `dossier.billingAndFamily.defaultFamilyRole`, and export `getPatientProfileCopy(locale)` selector in `src/copy/patient-profile.ts`.
- [X] **T006** Export `getDiagnosticsCopy(locale)` selector cleanly without circular imports in `src/copy/diagnostics.ts`.

---

## Phase 2: RSC-Safe Client & Presentation Components (Zero `copy` Object Props, Explicit `locale`, No Fabricated Defaults)

- [X] **T007** [P] Update `src/components/admin/patients/PatientProfileHeaderActions.tsx`: replace `copy` props with required `locale: AdminUiLocale`, remove silent `patientProfileCopyAr` defaults, use `PATIENT_PROFILE_CONFIG.minTelDigits`.
- [X] **T008** [P] Update `src/components/admin/patients/PatientProfileNav.tsx`: require `locale: AdminUiLocale`, resolve labels dynamically from `getDiagnosticsCopy(locale)` & `getPatientProfileCopy(locale)`, set dynamic `dir` while preserving Spec 078 `prefetch={true}`, `scroll={false}`, and 8-tab order.
- [X] **T009** [P] Update `src/components/admin/patients/PatientOverviewKpiStrip.tsx`: replace `copy?` with required `locale: AdminUiLocale`, remove hardcoded `locale="ar"` and `locale: 'ar'`.
- [X] **T010** [P] Update `src/components/admin/patients/PatientFullDossierCards.tsx`: replace `copy?` with required `locale: AdminUiLocale`, remove hardcoded `locale="ar"`, remove fabricated `defaultCountry` and `defaultFamilyRole` fallbacks (render `notRecorded`), preserve `layout?: 'grid' | 'stack'`.
- [X] **T011** [P] Update `src/components/admin/patients/PatientAppointmentsList.tsx`: require `locale: AdminUiLocale`, remove hardcoded `patientProfileCopyAr` and `locale="ar"` / `locale: 'ar'`, use `PATIENT_PROFILE_CONFIG.defaultBadgeStyle`.
- [X] **T012** [P] Update `src/components/admin/patients/PatientDocumentsGrid.tsx`, `PatientVitalsTable.tsx`, `PatientInvoicesList.tsx`, and `PatientAuditLogTable.tsx`: require `locale: AdminUiLocale`, replace hardcoded `patientProfileCopyAr`, `'ar-EG'`, `text-right`, and inline badge fallbacks with dynamic locale, logical `text-start`, `LOCALE_CONFIG.intlByUiLocale[locale]`, and `PATIENT_PROFILE_CONFIG.defaultBadgeStyle`.
- [X] **T013** [P] Update `src/components/admin/patients/PatientInBodyQuickCapture.tsx`, `PatientInBodyTrendsCard.tsx`, and `PatientInBodyHistoryTable.tsx`: replace `copy?` props with required `locale: AdminUiLocale`, resolve copy internally via `getDiagnosticsCopy(locale)`, use logical `text-start` in history table, and fail loud when server action returns `{ success: false }` without an error message.
- [X] **T014** [P] Update `src/components/diagnostics/DocumentExtractionReview.tsx`: remove `copy` prop, resolve copy internally via `getDiagnosticsCopy(locale)` so zero functions (`common.versionLabel`) ever cross the RSC boundary, and ensure `dir` follows `LOCALE_CONFIG.dirByUiLocale[locale]`.

---

## Phase 3: Server Component Routes (Dynamic Locale, Rule 14 Native Subscriptions, Fail Loud)

- [X] **T015** Update `src/app/admin/patients/[id]/layout.tsx`: resolve locale via `resolveAdminLocale()`, remove legacy `profile.custom_subscription_tier` fallback (Rule 14: native `erpnextSubscriptionGateway` only), remove `(profile.status || 'Active')` and `defaultCountry` fabrication, pass only serializable `locale` to Client Components, set dynamic `dir`.
- [X] **T016** Update `src/app/admin/patients/[id]/page.tsx`: resolve locale via `resolveAdminLocale()`, hydrate subscription exclusively via `erpnextSubscriptionGateway.getActiveSubscriptionForCustomer(profile.customer)` (removing `custom_subscription_tier` / `custom_subscription_expires_at`), pass `locale`, set dynamic `dir`.
- [X] **T017** Update `src/app/admin/patients/[id]/appointments/page.tsx`: resolve locale via `resolveAdminLocale()`, call `notFound()` when `!profile`, hydrate subscription exclusively via `erpnextSubscriptionGateway`, remove silent `try/catch` around `findSummariesByAppointmentIds`, pass `locale`, set dynamic `dir`.
- [X] **T018** Update `src/app/admin/patients/[id]/assessments/page.tsx`: resolve locale via `resolveAdminLocale()`, remove `.catch(() => null)` on `getPatientProfile`, call `notFound()` when `!profile`, use `PATIENT_PROFILE_CONFIG.assessmentStatusStyles` & `defaultBadgeStyle`, use bilingual `copy.emptyDispatchesDescription`, set dynamic `dir`.
- [X] **T019** [P] Update `src/app/admin/patients/[id]/documents/page.tsx`, `vitals/page.tsx`, `invoices/page.tsx`, `audit/page.tsx`, and `inbody/page.tsx`: resolve locale via `resolveAdminLocale()`, pass `locale` (never `diagnosticsCopyAr` to `PatientInBodyQuickCapture`), use `PATIENT_PROFILE_CONFIG.auditLogLimit` in `audit/page.tsx`, set dynamic `dir`.
- [X] **T020** [P] Update `src/app/admin/services/reports/[reportId]/review/page.tsx`: resolve locale via `resolveAdminLocale()`, pass `locale` (NOT `copy={diagnosticsCopyAr}`) to `DocumentExtractionReview`.

---

## Phase 4: Regression Tests & Full Verification Gate

- [X] **T021** Update `src/app/admin/patients/[id]/__tests__/patient-routes.test.ts`: add `assertRscSerializable` recursive prop guard verifying `layout.tsx`, `page.tsx`, `appointments/page.tsx`, `inbody/page.tsx`, and `review/page.tsx` pass zero non-Server-Action functions to Client Components; add bilingual AR/EN assertions, Rule 14 native-subscription assertions, and fail-loud assertions.
- [X] **T022** [P] Update `src/components/admin/patients/__tests__/PatientFullDossierCards.test.tsx`, `PatientInBodyTrendsCard.test.tsx`, `src/components/diagnostics/__tests__/DocumentExtractionReview.test.tsx`, `src/modules/service-reports/templates/__tests__/extensibility.test.ts`, `src/app/admin/services/reports/__tests__/reports-views.test.ts`, and add `src/lib/i18n/__tests__/server-locale.test.ts`.
- [X] **T023** Run static anti-pattern check and full verification gate (`pnpm lint && pnpm type-check && pnpm test && pnpm build`) and verify zero warnings, zero errors, and 100% test pass.
