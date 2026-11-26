# Implementation Plan: Centralized Patient Profile Link Component

**Branch**: `088-patient-profile-link` | **Date**: 2026-11-22 | **Spec**: [Feature Spec](spec.md)

**Input**: User request: "want check places where patient name appears like viewing appointments and so on to make patient name a URL to his profile opening in a new tab, make it a centralized reusable DRY component"

---

## Summary

Build and integrate a centralized, reusable `PatientProfileLink` component across all admin views where patient names are displayed. The component encapsulates URL generation via `PATIENT_PROFILE_CONFIG.routes.profile(patientId)`, automatically sets `target="_blank"` and `rel="noopener noreferrer"`, handles event propagation (`e.stopPropagation()`) to isolate link clicks from clickable parent table rows or cards, and supports custom children, icons, and fallback text.

---

## Technical Context

**Language/Version**: TypeScript 5.x, React 19, Next.js 16 (App Router)  
**Primary Dependencies**: Next.js (`next/link`), Lucide React (`ExternalLink`), Tailwind CSS (`cn()`)  
**Storage**: N/A (Frontend component integration, consumes existing `/admin/patients/[id]` route)  
**Testing**: Vitest (`@testing-library/react`, `@testing-library/jest-dom`)  
**Target Platform**: Web browser (Desktop/Tablet, Arabic RTL + English LTR)  
**Project Type**: Reusable UI Component & Multi-View Integration  
**Performance Goals**: Zero overhead, instant render, no revalidation ping-pong  
**Constraints**: Must never break table row clicks; strict `target="_blank" rel="noopener noreferrer"`; no hardcoded paths inline; 100% compliance with Nutrishift Constitution  
**Scale/Scope**: 1 reusable component + 1 unit test suite + integration into ~15 admin views  

---

## Constitution Check

*GATE: All checks PASSED before Phase 0 & post Phase 1 design.*

- [x] **Principle I: Fail Loud**: If `patientId` is empty or missing, component does not link silently to `#` or an undefined route; it logs a loud warning and renders inert text.
- [x] **Principle II: No Hardcoded Values**: Route path `/admin/patients/[encodedId]` is defined strictly in `PATIENT_PROFILE_CONFIG.routes.profile(patientId)` in `src/config/patient-profile.ts`.
- [x] **Principle III: Plan Before Act**: Complete `spec.md`, `research.md`, `data-model.md`, `contracts/`, and `quickstart.md` artifacts established.
- [x] **Principle IV: Non-Destructive External Integration**: Zero ERPNext schema alterations or backend doc mutations; strictly frontend.
- [x] **Principle V: SOLID Architecture & View-Component Separation**: `PatientProfileLink` is placed in `src/components/admin/` as a pure presentational widget; full views and route components remain decoupled.
- [x] **Principle VI: Strict Type Safety**: Full TypeScript interface `PatientProfileLinkProps` with zero `any`.
- [x] **Principle VII: Test-Driven Verification**: Dedicated unit test suite `PatientProfileLink.test.tsx` verifying href, target, rel, event propagation, and fallback behavior.

---

## Project Structure

### Documentation (this feature)

```text
specs/088-patient-profile-link/
├── spec.md              # Feature specification & user stories
├── plan.md              # This implementation plan
├── research.md          # Phase 0: Research findings & technical decisions
├── data-model.md        # Phase 1: Component interface & props
├── quickstart.md        # Phase 1: Usage guide & validation commands
└── contracts/
    └── patient-profile-link.contract.ts  # Contract definitions & validation schema
```

### Source Code Changes

```text
src/
├── config/
│   └── patient-profile.ts                        # Centralized route helper `routes.profile`
├── components/
│   └── admin/
│       ├── PatientProfileLink.tsx                # Centralized reusable component
│       ├── AppointmentsDirectory.tsx             # Table row patient link
│       ├── AppointmentsCalendarView.tsx          # Calendar popover patient link
│       ├── appointments/
│       │   └── PaymentProofReviewDialog.tsx      # Payment review patient link
│       ├── care/
│       │   ├── ClinicPlansTable.tsx              # Clinic care plans patient link
│       │   ├── AssessmentsQueueView.tsx          # Assessments queue patient link
│       │   ├── CareSessionCard.tsx               # Care session card patient link
│       │   └── VitalsMetricsCard.tsx             # Vitals ledger card patient link
│       ├── online-care/
│       │   └── CareTaskCard.tsx                  # Online care task card patient link
│       ├── financial/
│       │   └── SalesInvoicesTable.tsx            # Invoices table patient link
│       ├── subscriptions/
│       │   ├── ActiveSubscriptionsLedgerView.tsx # Subscriptions ledger patient link
│       │   └── PendingPaymentsQueueView.tsx      # Pending payments patient link
│       ├── PatientDirectoryTable.tsx             # Patient directory table patient link
│       └── __tests__/
│           └── PatientProfileLink.test.tsx       # Co-located unit tests
├── app/
│   └── admin/
│       └── dashboard/
│           └── page.tsx                          # Dashboard upcoming appointments patient link
└── views/
    └── admin/
        └── care/
            └── AssessmentDetailView.tsx          # Assessment review header patient link
```

---

## Phase 0: Research Findings

1. **Event Bubbling Isolation**: Defaulting `stopRowPropagation: true` handles `e.stopPropagation()` automatically so table row selection, modal triggers, and card expansions are not fired when clicking patient names.
2. **Centralized Route Generator**: Added `PATIENT_PROFILE_CONFIG.routes.profile(patientId)` ensuring all paths are generated centrally with standard URI encoding.
3. **Display Fallbacks**: Hierarchy `children ?? patientName ?? patientId` guarantees clean display regardless of whether calling view passes custom JSX or simple strings.

---

## Phase 1: Design & Contracts

- **Props Schema & Types**: Defined in `contracts/patient-profile-link.contract.ts` and `data-model.md`.
- **Validation Guide**: Step-by-step test commands and manual verification flows in `quickstart.md`.
