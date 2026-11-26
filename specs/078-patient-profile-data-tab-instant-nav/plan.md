# Implementation Plan: Patient Profile Data Tab Separation & Instant Navigation

**Branch**: `078-patient-profile-data-tab-instant-nav` | **Date**: 2026-11-18 | **Spec**: [specs/078-patient-profile-data-tab-instant-nav/spec.md](spec.md)

**Input**: Feature specification from `/specs/078-patient-profile-data-tab-instant-nav/spec.md`

---

## Summary

Separate **Patient Data (`البيانات`)** as the dedicated first tab (`/admin/patients/[id]`) from **Appointments (`المواعيد`)** as the dedicated second tab (`/admin/patients/[id]/appointments`), and eliminate tab-switching stalls across all 8 nested patient profile routes using Next.js 16's official instant-navigation triad:
1. Shared route-level `loading.tsx` clinical skeleton (`src/app/admin/patients/[id]/loading.tsx`)
2. Full RSC background prefetching (`prefetch={true}`) + scroll preservation (`scroll={false}`) on all 8 links in `PatientProfileNav.tsx`
3. Client Router Cache retention (`experimental.staleTimes: { dynamic: 30, static: 180 }`) in `next.config.ts`

---

## Technical Context

**Language/Version**: TypeScript 5.x (`strict: true`), Node.js 20+  
**Primary Dependencies**: Next.js 16.4.3 (App Router, Turbopack), React 19, Tailwind CSS 4, Lucide React  
**Storage**: ERPNext Healthcare v15 REST API (read-only; zero schema changes)  
**Testing**: Vitest + React DOM Server  
**Target Platform**: Web application (Desktop & Mobile responsive admin console, RTL primary with strict AR/EN copy parity)  
**Project Type**: Full-stack Next.js App Router web application  
**Performance Goals**: Zero appointment/assessment queries on `/admin/patients/[id]`; 0ms instant tab switches for prefetched/visited tabs; immediate non-blocking skeleton on cold transitions  
**Constraints**: Preserve App Router nested routes (Architectural Error #001), zero `?tab=` queries, zero hardcoded strings (Principle II), strict TypeScript (Principle VI)  
**Scale/Scope**: 2 new App Router files (`appointments/page.tsx`, `loading.tsx`), 7 targeted updates across config/copy/nav/dossier/tests/`next.config.ts`  

---

## Constitution Check

*GATE: Evaluated before Phase 0 research and re-verified after Phase 1 design.*

- [x] **Principle I (Fail Loud)**: `page.tsx` invokes `notFound()` loudly if `profile` is missing; assessment summary hydration logs warnings explicitly.
- [x] **Principle II (No Hardcoded Values)**: New route helper in `src/config/diagnostics.ts`; bilingual tab labels strictly typed in `src/copy/diagnostics.{ar,en}.ts`.
- [x] **Principle III (Plan Before Act)**: Spec, research, data model, contracts, quickstart, and plan completed before code edits.
- [x] **Principle IV (Non-Destructive External Integration)**: Zero ERPNext mutations; strictly read-only route decoupling.
- [x] **Principle V (SOLID Architecture & View-Component Separation)**: Cleanly decouples Patient Data entity (`page.tsx`) from Appointments ledger (`appointments/page.tsx`) via nested App Router routes instead of `?tab=` query monoliths.
- [x] **Principle VI (Strict Type Safety & Boundary Validation)**: Strict TypeScript, zero `any`, bilingual copy parity enforced by `DiagnosticsCopy`.
- [x] **Principle VII (Test-Driven Verification & Quality Gate)**: Updated `patient-routes.test.ts` verifying strict route isolation across all 8 routes + full lint/type-check/test/build gate.

**Post-Design Re-Check**: All 7 principles and Architectural Errors Log guardrails pass with zero violations.

---

## Project Structure

### Documentation (this feature)

```text
specs/078-patient-profile-data-tab-instant-nav/
├── spec.md                                      # Feature specification & acceptance criteria
├── plan.md                                      # This file (/speckit-plan output)
├── research.md                                  # Phase 0 Next.js 16 navigation & isolation decisions
├── data-model.md                                # Phase 1 8-route data isolation & caching matrix
├── quickstart.md                                # Phase 1 runnable validation guide
├── contracts/
│   └── patient-profile-routing.contract.ts      # Phase 1 route, copy & layout contracts
└── tasks.md                                     # Phase 2 output (/speckit-tasks — not created here)
```

### Source Code (repository root)

```text
next.config.ts                                                  # [MODIFY] Add experimental.staleTimes { dynamic: 30, static: 180 }
src/
├── config/
│   └── diagnostics.ts                                          # [MODIFY] Add routes.patientAppointments(patientId)
├── copy/
│   ├── diagnostics.en.ts                                       # [MODIFY] Rename overview → 'Patient Data', add appointments → 'Appointments'
│   └── diagnostics.ar.ts                                       # [MODIFY] Rename overview → 'البيانات', add appointments → 'المواعيد'
├── components/
│   └── admin/
│       └── patients/
│           ├── PatientFullDossierCards.tsx                     # [MODIFY] Add layout?: 'grid' | 'stack' (2-column grid for dedicated البيانات tab)
│           └── PatientProfileNav.tsx                           # [MODIFY] 8 nested tabs (البيانات first, المواعيد second) with prefetch={true} & scroll={false}
└── app/
    └── admin/
        └── patients/
            └── [id]/
                ├── loading.tsx                                 # [NEW] Instant clinical skeleton boundary for nested patient routes
                ├── page.tsx                                    # [MODIFY] Dedicated البيانات (Patient Data) view only — zero appointment queries
                ├── appointments/
                │   └── page.tsx                                # [NEW] Dedicated المواعيد (Appointments + Visit KPIs) nested route
                └── __tests__/
                    └── patient-routes.test.ts                  # [MODIFY] Verify 8 links, strict isolation on page.tsx vs appointments/page.tsx
```

**Structure Decision**: Standard Next.js App Router nested directory structure preserving `layout.tsx` across all 8 child segments with a shared `loading.tsx` boundary.

---

## Complexity Tracking

No Constitution violations or architectural exceptions exist.
