# Implementation Plan: Quick Medical Card Redesign ("الملف الطبي السريع")

**Branch**: `015-quick-medical-card-redesign` | **Date**: 2026-11-04 | **Spec**: [specs/015-quick-medical-card-redesign/spec.md](specs/015-quick-medical-card-redesign/spec.md)

**Input**: Feature specification from `specs/015-quick-medical-card-redesign/spec.md`

---

## Summary

Deliver a modern, elegant, well-spaced, executive clinical workstation redesign for "الملف الطبي السريع" (`PatientQuickCardModal.tsx`). The modal geometry is enlarged from a cramped `max-w-2xl` (672px) to an expansive `max-w-4xl lg:max-w-5xl` (896px–1024px) with frosted glass aesthetic, high-contrast typography, and generous breathing room. The Overview tab transitions to a responsive 2-column Bento Grid separating Clinical Operations / Audit Trail (left column) from Financial Balances / Therapeutic Packages (right column). All UI labels, copy, and layout constants are centralized in `src/config/patient-quick-card.ts` in strict compliance with Constitution Principle II (No Hardcoded Values).

---

## Technical Context

**Language/Version**: TypeScript 5.x, Node.js 24.x  
**Primary Dependencies**: Next.js 16 (App Router), React 19, `@radix-ui/react-dialog`, Tailwind CSS v4, Lucide React, Zod  
**Storage**: MariaDB (ERPNext v15 backend via Server Actions), Redis 6379  
**Testing**: Vitest (`pnpm test`), ESLint, TypeScript compiler  
**Target Platform**: Desktop Web & Tablet (`/admin/queue`, `/admin/appointments`)  
**Project Type**: Healthcare Clinical SaaS Web Application  
**Performance Goals**: Modal open render < 100ms, smooth 60fps fade/zoom animation, zero hydration mismatch  
**Constraints**:
- Responsive geometry: `w-[95vw] max-w-4xl lg:max-w-5xl max-h-[90vh]`
- RTL ergonomics: natural right-to-left layout direction, accessible keyboard navigation, focus trap
- Constitution Principle I: Fail Loud (all errors surfaced visibly in modal alert banner)
- Constitution Principle II: No Hardcoded Values (all copy centralized in `src/config/patient-quick-card.ts`)
- Constitution Principle V: SOLID architecture with clean separation of concerns
- Constitution Principle VII: Full verification gate `pnpm lint && pnpm type-check && pnpm test && pnpm build` passes with zero errors

**Scale/Scope**: 1 primary modal component (`PatientQuickCardModal.tsx`), 1 centralized configuration module (`src/config/patient-quick-card.ts`), and verification across all queue layouts.

---

## Constitution Check

*GATE: Passed before Phase 0 research. Re-checked post Phase 1 design.*

| Principle | Status | Compliance Verification |
|---|---|---|
| **I. Fail Loud** | ✅ PASS | Status transition errors and network failures display immediately in a prominent alert banner; zero silent rollbacks. |
| **II. No Hardcoded Values** | ✅ PASS | All Arabic copy, button labels, badge texts, and layout tokens reside in `src/config/patient-quick-card.ts`. |
| **III. Plan Before Act** | ✅ PASS | Explicit plan and design artifacts (`spec.md`, `research.md`, `data-model.md`, `contracts/`, `quickstart.md`) prepared and verified. |
| **IV. Non-Destructive External Integration** | ✅ PASS | Consumes existing server actions (`updateAppointmentStatusAction`, `getPatientQuickCardDataAction`, `getPatientPackageEntitlementsAction`) without modifying ERPNext core schemas. |
| **V. SOLID Architecture** | ✅ PASS | Separation between configuration (`src/config/`), presentation cards (`PatientQuickCardModal`), and external payment controls (`FinancialPaymentControl`, `IssuePackageModal`). |
| **VI. Strict Type Safety** | ✅ PASS | TypeScript `strict: true`, no `any`, Zod boundary validation in contract schemas. |
| **VII. Quality Gate** | ✅ PASS | Full verification suite `pnpm lint && pnpm type-check && pnpm test && pnpm build` required before completion. |

---

## Project Structure

### Documentation (this feature)

```text
specs/015-quick-medical-card-redesign/
├── spec.md              # Feature specification
├── plan.md              # This implementation plan
├── research.md          # Phase 0 technical decisions & architecture
├── data-model.md        # Phase 1 entities, state machine & schemas
├── quickstart.md        # Phase 1 verification scenarios & commands
└── contracts/           # Phase 1 interface contracts
    └── patient-quick-card.contract.ts
```

### Source Code

```text
src/
├── config/
│   └── patient-quick-card.ts             # [NEW] Centralized configuration, copy & status dictionary
└── components/
    └── admin/
        ├── PatientQuickCardModal.tsx     # [UPDATED] Redesigned spacious, modern executive modal
        ├── LiveQueueBoard.tsx            # [VERIFIED] Caller invocation from queue cards
        └── FinancialPaymentControl.tsx   # [REUSED] Self-contained payment collection widget
```

---

## Implementation Phases & Strategy

### Phase 1: Centralized Configuration & Design Tokens (`src/config/patient-quick-card.ts`)
- Define `PATIENT_QUICK_CARD_COPY` covering all Arabic labels (header, quick actions, queue actions, audit trail, financial metrics, package quotas).
- Define `PATIENT_QUICK_CARD_STATUS_CONFIG` for status badge styles, labels, and transition tooltips.
- Define layout dimensions (`w-[95vw] max-w-4xl lg:max-w-5xl max-h-[90vh]`).

### Phase 2: Executive Modal Shell & Redesigned Header
- Enlarge Radix `Dialog.Content` with modern rounded corners (`rounded-3xl`), deep shadow (`shadow-2xl`), and subtle border.
- Build the executive header banner:
  - Deep emerald-teal luxury gradient with frosted glass backdrop.
  - Large monogram avatar (`w-14 h-14 rounded-2xl`) with status ring.
  - Crisp typography for patient name (`text-2xl font-black`), ERP ID chip with 1-click copy feedback, age, and gender.
  - WhatsApp action button with direct API link and full medical file link (`/admin/patients/[id]`).
  - Close button with accessible focus trap and hover transition.

### Phase 3: Bento Grid Layout for Clinical Overview Tab
- Implement responsive dual-column grid (`grid grid-cols-1 lg:grid-cols-12 gap-6 p-6 sm:p-8`):
  - **Column 1 (`lg:col-span-7` - Clinical Station)**:
    - Active Appointment Card with doctor, service, and queue turn badge.
    - Tactile Queue Progression Stepper (`h-11` buttons with distinctive active/disabled states and micro-animations).
    - Booking Audit Trail Card with scheduled date/time, token sequence, actual arrival time, and variance calculation.
  - **Column 2 (`lg:col-span-5` - Financial & Entitlement Station)**:
    - Debt Alert Banner (if outstanding debt > 0).
    - Lifetime Metrics Triad (Total appointments, total spend EGP, outstanding balance EGP).
    - Active Therapeutic Packages Card with remaining quota chips and "إصدار باقة" dialog trigger.

### Phase 4: Modern Financial & Ledger Tab
- Polish the "المعاملات المالية والتحصيل" tab with generous spacing and clear invoice breakdown.
- Ensure seamless integration with `FinancialPaymentControl` and recent ERPNext invoices list.

### Phase 5: Verification & Quality Gate
- Run `pnpm lint`, `pnpm type-check`, `pnpm test`, and `pnpm build`.
- Verify zero regressions in all queue views (`QueuePatientCard`, `QueueRowStripCard`, `QueueSplitTicketCard`).

---

## Complexity Tracking

*No constitution violations. All patterns follow established repository standards.*
