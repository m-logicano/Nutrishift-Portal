# Implementation Plan: Patient Profile & Diagnostics RSC Serialization, Dynamic Locale, and Fail-Loud Hardening

**Branch**: `079-patient-profile-rsc-locale-hardening` | **Date**: 2026-11-18 | **Spec**: [spec.md](./spec.md)

**Input**: Feature specification from `specs/079-patient-profile-rsc-locale-hardening/spec.md`

---

## Summary

Eliminate the root cause of the Next.js 16 RSC function-prop serialization crash (`ageYears`, `versionLabel`) and remediate all prohibited silent/legacy fallbacks and hardcoded locale/magic-literal anti-patterns across Admin Patient Profile (`/admin/patients/[id]/*`) and Service Report Review (`/admin/services/reports/[reportId]/review`).

Key technical approach (detailed in [research.md](./research.md)):
1. Introduce centralized server locale resolution (`src/lib/i18n/server-locale.ts` + `src/config/locale.ts`) and pure bilingual copy selectors (`getPatientProfileCopy(locale)`, `getDiagnosticsCopy(locale)`).
2. Replace every non-serializable `copy` object prop crossing a Server → Client boundary with the primitive `locale: AdminUiLocale` (`'ar' | 'en'`), removing silent `copy = ...Ar` default fallbacks and fixing both remaining live RSC crashes (`inbody/page.tsx` and `review/page.tsx`).
3. Enforce Rule 14 (Architectural Error #007) by resolving subscriptions exclusively via `erpnextSubscriptionGateway.getActiveSubscriptionForCustomer(profile.customer)` across `layout.tsx`, `page.tsx`, and `appointments/page.tsx` (removing all `Patient.custom_subscription_tier` / `Patient.custom_subscription_expires_at` reads).
4. Enforce Principle I (Fail Loud) by removing `.catch(() => null)`, silent `try/catch` error swallowing, silent `!profile` degradation, and fabricated defaults (`'Egypt'`, `'Primary Account Holder'`, `'Active'`).
5. Centralize all remaining inline magic literals into `src/config/patient-profile.ts` and add an automated Vitest RSC prop-serializability guard.

---

## Technical Context

**Language/Version**: TypeScript 5.x (`strict: true`), React 19, Next.js 16.4.6 (App Router + Turbopack)  
**Primary Dependencies**: Next.js `cookies()` (`next/headers`), `lucide-react`, Vitest, React Testing Library, `react-dom/server`, existing `erpnextSubscriptionGateway` (`CustomerSubscriptionPort`), `src/copy/*`, `src/config/*`  
**Storage**: N/A (zero database migrations; reads existing ERPNext `Patient` / `Subscription` and PostgreSQL assessment dispatch tables via existing repositories)  
**Testing**: Vitest (`pnpm test`), plus automated React element-tree RSC serializability assertions in route tests  
**Target Platform**: Web (Next.js App Router SSR/RSC + Client hydration in desktop/mobile browsers)  
**Project Type**: Next.js full-stack web application (`src/app`, `src/components`, `src/config`, `src/copy`, `src/lib`, `src/modules`)  
**Performance Goals**: Zero additional ERPNext/DB queries beyond existing route boundaries; preserve Spec 078 instant nested-route navigation and per-route query isolation  
**Constraints**: Zero plain JS functions crossing Server → Client boundaries; full AR (`rtl`) & EN (`ltr`) support; zero ESLint warnings, zero TS strict errors, 100% test pass  
**Scale/Scope**: 10 App Router Server Component route/layout files, 12 presentation/client components, 2 config files, 4 copy files, 1 shared server locale helper, 1 metrics helper, and co-located test suites

---

## Constitution Check

*GATE: Evaluated before Phase 0 research and re-checked after Phase 1 design.*

| Principle / Rule | Pre-Design Status | Post-Design Status | Compliance Evidence |
|---|---|---|---|
| **I. Fail Loud (Never Silent Fallbacks)** | VIOLATED in current code (`.catch(() => null)`, silent `try/catch`, fabricated `'Egypt'`/`'Active'`/`'Primary Account Holder'`, silent `copy = ...Ar` defaults) | **PASS** | All silent catches removed; `!profile` triggers `notFound()`; unrecorded fields show `notRecorded`; `locale: AdminUiLocale` required on all components. |
| **II. No Hardcoded Values** | VIOLATED in current code (hardcoded AR/RTL, `'ar-EG'`, `'free'`, `6`, `'23:59:59'`, `30`, inline `STATUS_STYLE` & badge fallbacks) | **PASS** | Dynamic cookie-driven `resolveAdminLocale()`; all constants/styles/limits centralized in `src/config/locale.ts` and `src/config/patient-profile.ts`. |
| **III. Plan Before Act** | PASS | **PASS** | Full SpecKit design artifacts (`spec.md`, `research.md`, `data-model.md`, `contracts/`, `quickstart.md`, `plan.md`) generated prior to implementation. |
| **IV. Non-Destructive External Integration & Rule 14 (#007)** | VIOLATED in current code (`page.tsx`, `appointments/page.tsx`, `layout.tsx` read flat `Patient.custom_subscription_tier` / `custom_subscription_expires_at`) | **PASS** | Subscription hydration routed exclusively through `erpnextSubscriptionGateway.getActiveSubscriptionForCustomer(profile.customer)` (native ERPNext `Subscription`). |
| **V. SOLID Architecture & View-Component Separation** | PASS | **PASS** | Preserves nested App Router sub-routes (Rule 1), keeps `src/components/` purely presentational (Rule 2), isolates locale resolution into single-responsibility `server-locale.ts`. |
| **VI. Strict Type Safety & Boundary Validation** | PASS | **PASS** | Zero `any`; strict `AdminUiLocale` discriminated union; explicit typed contracts in `contracts/rsc-locale-hardening.contract.ts`. |
| **VII. Test-Driven Verification & Quality Gate** | PARTIAL (unit tests lacked RSC boundary verification) | **PASS** | Adds `assertRscSerializable` element-tree guard, AR/EN rendering tests, and loud-failure assertions; full `pnpm lint && pnpm type-check && pnpm test && pnpm build` gate required. |
| **Engineering Principle §4 (Breaking Change Authorization)** | **REQUIRES USER APPROVAL** | **PENDING USER SIGN-OFF** | Removing legacy `Patient.custom_subscription_tier` fallback and changing `DocumentExtractionReview` / `PatientInBodyQuickCapture` prop signature (`copy` → `locale`) are breaking contract changes; explicitly flagged below for sign-off before `/speckit-implement`. |

---

## Project Structure

### Documentation (this feature)

```text
specs/079-patient-profile-rsc-locale-hardening/
├── spec.md                                   # Requirements & user scenarios
├── plan.md                                   # This implementation plan
├── research.md                               # Phase 0 architectural decisions
├── data-model.md                             # Locale, config, and Rule 14 entity rules
├── quickstart.md                             # Runnable validation scenarios
├── contracts/
│   └── rsc-locale-hardening.contract.ts      # Strict RSC-safe component & helper contracts
└── tasks.md                                  # Phase 2 output (/speckit-tasks — not created by /speckit-plan)
```

### Source Code (repository root)

```text
src/
├── config/
│   ├── locale.ts                             # NEW: cookie names, supported locales, dir & Intl maps
│   └── patient-profile.ts                    # UPDATE: auditLogLimit, minTelDigits, missingTimeSortSentinel, assessmentStatusStyles, defaultBadgeStyle
├── lib/
│   ├── i18n/
│   │   └── server-locale.ts                  # NEW: resolveAdminLocale() reading cookies() via LOCALE_CONFIG
│   └── patients/
│       └── patient-profile-metrics.ts        # UPDATE: use PATIENT_PROFILE_CONFIG.missingTimeSortSentinel
├── copy/
│   ├── patient-profile.en.ts                 # UPDATE: add header.statusNotRecorded, remove fabricated defaultCountry/defaultFamilyRole, export getPatientProfileCopy()
│   ├── patient-profile.ar.ts                 # UPDATE: mirror header.statusNotRecorded, remove defaultCountry/defaultFamilyRole
│   ├── diagnostics.en.ts                     # UPDATE: export getDiagnosticsCopy()
│   └── diagnostics.ar.ts                     # UPDATE: keep strict mirror of DiagnosticsCopy
├── app/
│   └── admin/
│       ├── patients/[id]/
│       │   ├── layout.tsx                    # UPDATE: resolveAdminLocale, Rule 14 subscription only, honest status/country, pass serializable locale only
│       │   ├── page.tsx                      # UPDATE: resolveAdminLocale, Rule 14 subscription via erpnextSubscriptionGateway, dynamic dir
│       │   ├── appointments/page.tsx         # UPDATE: resolveAdminLocale, Rule 14 subscription, notFound() on !profile, fail-loud dispatch summaries
│       │   ├── assessments/page.tsx          # UPDATE: resolveAdminLocale, remove .catch(() => null), use PATIENT_PROFILE_CONFIG.assessmentStatusStyles
│       │   ├── documents/page.tsx            # UPDATE: resolveAdminLocale, pass locale
│       │   ├── vitals/page.tsx               # UPDATE: resolveAdminLocale, pass locale
│       │   ├── inbody/page.tsx               # UPDATE: resolveAdminLocale, pass locale (NOT diagnosticsCopyAr) to PatientInBodyQuickCapture
│       │   ├── invoices/page.tsx             # UPDATE: resolveAdminLocale, pass locale
│       │   ├── audit/page.tsx                # UPDATE: resolveAdminLocale, PATIENT_PROFILE_CONFIG.auditLogLimit, pass locale
│       │   └── __tests__/
│       │       └── patient-routes.test.ts    # UPDATE: add assertRscSerializable guard, AR/EN locale tests, Rule 14 & fail-loud tests
│       └── services/reports/[reportId]/review/
│           └── page.tsx                      # UPDATE: resolveAdminLocale, pass locale (NOT diagnosticsCopyAr) to DocumentExtractionReview
└── components/
    ├── admin/patients/
    │   ├── PatientProfileHeaderActions.tsx   # UPDATE: require locale, remove copy prop & silent Ar defaults, use PATIENT_PROFILE_CONFIG.minTelDigits
    │   ├── PatientProfileNav.tsx             # UPDATE: require locale, dynamic dir & AR/EN tab labels
    │   ├── PatientOverviewKpiStrip.tsx       # UPDATE: require locale, remove copy default & hardcoded locale="ar"
    │   ├── PatientFullDossierCards.tsx       # UPDATE: require locale, remove fabricated country/family defaults & hardcoded locale="ar"
    │   ├── PatientAppointmentsList.tsx       # UPDATE: require locale, dynamic locale for time & assessment modals, config defaultBadgeStyle
    │   ├── PatientDocumentsGrid.tsx          # UPDATE: require locale
    │   ├── PatientVitalsTable.tsx            # UPDATE: require locale, logical text-start alignment
    │   ├── PatientInvoicesList.tsx           # UPDATE: require locale, config defaultBadgeStyle
    │   ├── PatientAuditLogTable.tsx          # UPDATE: require locale, dynamic intlLocale, logical text-start alignment, stable row key
    │   ├── PatientInBodyQuickCapture.tsx     # UPDATE: require locale, remove copy prop & silent Ar fallback, fail loud on missing action error
    │   ├── PatientInBodyTrendsCard.tsx       # UPDATE: accept locale or server-resolved copy cleanly without hardcoded AR
    │   ├── PatientInBodyHistoryTable.tsx     # UPDATE: accept locale or server-resolved copy cleanly without hardcoded AR
    │   └── __tests__/
    │       └── PatientFullDossierCards.test.tsx # UPDATE: pass explicit locale, assert no fabricated defaults
    └── diagnostics/
        ├── DocumentExtractionReview.tsx      # UPDATE: require locale, resolve copy internally via getDiagnosticsCopy(locale), remove copy prop
        └── __tests__/
            └── DocumentExtractionReview.test.tsx # UPDATE: remove copy prop, pass locale, verify EN/AR rendering
```

**Structure Decision**: Single Next.js App Router repository (`src/`), placing shared server locale resolution in `src/lib/i18n/server-locale.ts`, constants in `src/config/`, bilingual copy selectors in `src/copy/`, routes in `src/app/admin/`, and presentational widgets in `src/components/` — strictly matching existing repository conventions and Constitution Principle V.

---

## Breaking Changes & Authorization Gate (§4)

Before implementation begins, explicit authorization is required for these breaking contract changes (no backward-compat shims will be kept):

1. **Remove legacy `Patient.custom_subscription_tier` / `Patient.custom_subscription_expires_at` reads** in `layout.tsx`, `page.tsx`, and `appointments/page.tsx`: patients without a native ERPNext `Subscription` linked to their `Customer` will resolve as `'free'`.
2. **Remove `copy` prop from Client Components** (`PatientIdCopyChip`, `PatientProfileHeaderActions`, `PatientInBodyQuickCapture`, `DocumentExtractionReview`) and require explicit `locale: AdminUiLocale` on all patient profile / diagnostics components (updating all callers and unit tests in the same change).

---

## Complexity Tracking

No Constitution violations are introduced. Every change strictly reduces architectural complexity and eliminates existing Constitution violations (Principles I, II, IV, and Rule 14).
