# Implementation Plan: Admin Full Patient Profile Redesign

**Branch**: `077-admin-patient-profile-redesign` | **Date**: 2026-11-18 | **Spec**: [specs/077-admin-patient-profile-redesign/spec.md](spec.md)

**Input**: Feature specification from `/specs/077-admin-patient-profile-redesign/spec.md`

---

## Summary

Redesign the Admin Patient Profile (`/admin/patients/[id]`) so that clicking any patient's name in `/admin/patients` (or opening the full medical record from `PatientQuickCardModal`) immediately displays the patient's **complete ERPNext profile data** within a cohesive, high-hierarchy clinical layout:

1. **Executive Nutrishift Clinical Hero Header (`layout.tsx` + `PatientProfileHeaderActions.tsx`)** featuring forest-green brand authority (`#1C3B2B`), monogram avatar, canonical `SubscriptionStatusBadge`, 1-click Copy Patient ID, WhatsApp & Call quick actions, compact contact bar, and a persistent **Clinical Allergy Alert Banner** across all 7 nested routes — while calling **only** `getPatientProfile(patientId)` (zero overfetching).
2. **Full Patient Data Dossier + 4-Card Clinical KPI Summary Strip (`page.tsx` + `PatientOverviewKpiStrip.tsx` + `PatientFullDossierCards.tsx`)** surfacing all 22+ ERPNext `PatientDoc` fields (Demographics, DOB/Age, Occupation/Employer, Referral Source, Medical History, Allergies, Primary Practitioner, 5 Insurance fields, Subscription Expiry, Customer Billing ID, and Family Role / Primary Patient link) alongside an upgraded Appointments Timeline (`PatientAppointmentsList.tsx`).
3. **Refined Nested App Router Navigation (`PatientProfileNav.tsx`) & Cohesive Sub-Route Cards** across Documents, Assessments, Vitals, Invoices, and Audit Log with centralized `src/config/patient-profile.ts` and bilingual `src/copy/patient-profile.{ar,en}.ts`.

---

## Technical Context

**Language/Version**: TypeScript 5.x (`strict: true`), Node.js 20+  
**Primary Dependencies**: Next.js 16 (App Router, RSC), React 19, Tailwind CSS 4, shadcn/ui, Lucide React, Zod  
**Storage**: ERPNext Healthcare v15 REST API (read-only projection of `PatientDoc` & `AppointmentDoc`; zero schema mutations)  
**Testing**: Vitest + React DOM Server / Testing Library  
**Target Platform**: Web application (Desktop & Mobile responsive admin console, RTL primary with strict AR/EN copy parity)  
**Project Type**: Full-stack Next.js App Router web application  
**Performance Goals**: Zero extra cross-ledger network queries on `layout.tsx` or `page.tsx`; reuse Next.js cached `getPatientProfile` (`tags: ['patient-${id}']`, `revalidate: 300`); minimal client bundle limited to interactive header actions and existing modal triggers  
**Constraints**: Zero hardcoded strings or thresholds (Principle II); zero `any` (Principle VI); functions ≤ 20 lines and nesting depth ≤ 3; zero `?tab=` navigation regressions (Architectural Error #001); no dark-slate cards in light admin UI (Architectural Error #006)  
**Scale/Scope**: 1 shared layout, 2 route pages (`page.tsx`, `assessments/page.tsx`), 1 config module, 2 bilingual copy modules, 1 pure domain metrics module + unit test, 3 new reusable widgets + unit test, and 6 harmonized existing widgets  

---

## Constitution Check

*GATE: Evaluated before Phase 0 research and re-verified after Phase 1 design.*

- [x] **Principle I (Fail Loud)**: Invalid/missing patient IDs call `notFound()` loudly in `layout.tsx`; optional ERPNext fields render explicit localized "Not recorded" / "Self-Pay" states; invalid/future DOB returns explicit `null` instead of `NaN`.
- [x] **Principle II (No Hardcoded Values)**: All thresholds (`expiringSoonThresholdDays`, `clipboardFeedbackMs`, `ageBounds`), route paths, and status buckets live in `src/config/patient-profile.ts`; all UI strings live in `src/copy/patient-profile.{ar,en}.ts`.
- [x] **Principle III (Plan Before Act)**: Full spec, research, data model, interface contracts, quickstart validation guide, and plan produced before any code edits.
- [x] **Principle IV (Non-Destructive External Integration)**: Zero ERPNext schema modifications; consumes existing `PatientDocSchema` and `AppointmentDocSchema` read-only.
- [x] **Principle V (SOLID Architecture & View-Component Separation)**: Pure metrics extracted into `src/lib/patients/patient-profile-metrics.ts`; reusable widgets placed under `src/components/admin/patients/`; App Router nested sub-routes preserved without `?tab=` query tabs or client waterfalls.
- [x] **Principle VI (Strict Type Safety & Boundary Validation)**: Strict TypeScript, zero `any`, bilingual copy structurally verified via `PatientProfileCopy`, and all data validated at ERPNext boundary via existing Zod schemas.
- [x] **Principle VII (Test-Driven Verification & Quality Gate)**: Dedicated unit tests for `patient-profile-metrics.ts` and `PatientFullDossierCards.tsx`, preservation of `patient-routes.test.ts`, and mandatory gate `pnpm lint && pnpm type-check && pnpm test && pnpm build`.

**Post-Design Re-Check**: All 7 principles and Architectural Errors Log Rules 1–13 pass with zero violations.

---

## Project Structure

### Documentation (this feature)

```text
specs/077-admin-patient-profile-redesign/
├── spec.md                                 # Feature specification & acceptance scenarios
├── plan.md                                 # This file (/speckit-plan output)
├── research.md                             # Phase 0 architectural & design decisions
├── data-model.md                           # Phase 1 source entities & derived view models
├── quickstart.md                           # Phase 1 runnable verification guide
├── contracts/
│   └── patient-profile.contract.ts         # Phase 1 TypeScript interfaces & prop contracts
└── tasks.md                                # Phase 2 output (/speckit-tasks — not created here)
```

### Source Code (repository root)

```text
src/
├── config/
│   └── patient-profile.ts                                      # [NEW] Thresholds, status buckets, routes, UI timing constants
├── copy/
│   ├── patient-profile.en.ts                                   # [NEW] Canonical English copy & PatientProfileCopy type
│   └── patient-profile.ar.ts                                   # [NEW] Strict Arabic copy matching PatientProfileCopy
├── lib/
│   └── patients/
│       ├── patient-profile-metrics.ts                          # [NEW] Pure helpers: age, subscription expiry, visit KPIs, clinical flags
│       └── patient-profile-metrics.test.ts                     # [NEW] Unit tests covering edge cases
├── components/
│   └── admin/
│       └── patients/
│           ├── PatientProfileHeaderActions.tsx                 # [NEW] Client widget: Copy Patient ID, WhatsApp, Call, Quick Links + TierOverrideDialog slot
│           ├── PatientOverviewKpiStrip.tsx                     # [NEW] 4-card Clinical KPI Summary Strip
│           ├── PatientFullDossierCards.tsx                     # [NEW] 4 structured dossier cards (Demographics, Clinical, Insurance, Billing & Family)
│           ├── __tests__/
│           │   └── PatientFullDossierCards.test.tsx            # [NEW] Unit tests for populated, self-pay, and family-linked profiles
│           ├── PatientProfileNav.tsx                           # [MODIFY] Elevated visual styling & active contrast (preserves 7 nested routes)
│           ├── PatientAppointmentsList.tsx                     # [MODIFY] Upgraded visit timeline card hierarchy & empty state
│           ├── PatientDocumentsGrid.tsx                        # [MODIFY] Cohesive card framing, metadata badges & empty state
│           ├── PatientVitalsTable.tsx                          # [MODIFY] Cohesive card framing, table contrast & empty state
│           ├── PatientInvoicesList.tsx                         # [MODIFY] Cohesive card framing, currency/status badges & empty state
│           └── PatientAuditLogTable.tsx                        # [MODIFY] Cohesive card framing, table contrast & empty state
└── app/
    └── admin/
        └── patients/
            └── [id]/
                ├── layout.tsx                                  # [MODIFY] Executive Nutrishift hero header, SubscriptionStatusBadge, Allergy Alert Banner
                ├── page.tsx                                    # [MODIFY] 4-card KPI strip + 12-column Bento layout (Appointments + Full Dossier)
                ├── assessments/
                │   └── page.tsx                                # [MODIFY] Harmonize card framing & empty states
                └── __tests__/
                    └── patient-routes.test.ts                  # [VERIFY/EXTEND] Assert zero overfetching + allergy banner + full dossier rendering
```

**Structure Decision**: Single Next.js App Router repository layout following `AGENTS.md` and `project-context.md`: pure domain computation in `src/lib/patients/`, centralized config in `src/config/`, strict bilingual copy in `src/copy/`, reusable widgets in `src/components/admin/patients/`, and RSC route shells in `src/app/admin/patients/[id]/`.

---

## Complexity Tracking

No Constitution violations or architectural exceptions exist. All design choices follow standard Nutrishift patterns with zero new dependencies or schema changes.
