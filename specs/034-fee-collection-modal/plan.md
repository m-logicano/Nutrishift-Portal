# Implementation Plan: 034 - Reception Fee Collection Modal Redesign

**Branch**: `034-fee-collection-modal` | **Date**: 2026-11-07 | **Spec**: [specs/034-fee-collection-modal/spec.md](specs/034-fee-collection-modal/spec.md)

**Input**: Feature specification from `specs/034-fee-collection-modal/spec.md`

## Summary

Redesign the reception fee collection modal triggered by "تحصيل الرسوم الآن" in `AppointmentsDirectory.tsx` into a modern clinical billing dialog. The new design introduces a dedicated patient context header with dismiss button, a 3-tier financial ledger card breakdown (Total Cost, Already Paid, Remaining Due), tactile payment method pills with brand accents, rapid one-click amount preset chips (`كامل المتبقي`, `النصف`, `25%`, `مخصص`), a context-sensitive transaction reference field, and an elevated primary action button with instant feedback.

## Technical Context

**Language/Version**: TypeScript 5.x, React 19, Next.js 16 (App Router)  
**Primary Dependencies**: Tailwind CSS, Lucide React, Radix UI Dialog (`@radix-ui/react-dialog`)  
**Storage**: MariaDB (ERPNext Healthcare v15), Server Actions (`collectAppointmentPaymentAction`)  
**Testing**: Vitest (`pnpm test`), ESLint (`pnpm lint`), TypeScript (`pnpm type-check`)  
**Target Platform**: Desktop & Tablet Reception Desk terminals (Chrome/Edge), Mobile responsive  
**Project Type**: Healthcare Clinic SaaS Management Web App  
**Performance Goals**: Instant dialog popover (<50ms), zero lag during amount stepper/chip adjustments  
**Constraints**: Zero breaking changes to `mode="creation"` used in `QuickBookingForm.tsx`, strict compliance with Nutrishift Clinic Constitution.

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

- [x] **Principle I: Fail Loud**: Server action failures and input validation errors are exposed through visible, prominent error alerts.
- [x] **Principle II: No Hardcoded Values**: All copy, labels, and placeholders reside in `src/copy/appointments.ts` or exported constants.
- [x] **Principle III: Plan Before Act**: Plan documented and aligned with spec, data-model, and quickstart artifacts.
- [x] **Principle IV: Non-Destructive External Integration**: Relies on existing ERPNext financial server actions (`collectAppointmentPaymentAction`) without modifying schema.
- [x] **Principle V: SOLID Architecture**: `FinancialPaymentControl` handles billing inputs and presentation; `AppointmentsDirectory` acts as the host route view.
- [x] **Principle VI: Strict Type Safety**: No `any`, strongly-typed snapshots and interfaces.
- [x] **Principle VII: Test-Driven Verification**: Co-located unit/integration tests verified against quality gates.

## Project Structure

### Documentation (this feature)

```text
specs/034-fee-collection-modal/
├── plan.md              # This file
├── research.md          # Architectural decisions & research
├── data-model.md        # State models & data interfaces
├── quickstart.md        # Manual & automated validation scenarios
└── contracts/
    └── fee-collection.contract.ts  # Component & action contracts
```

### Source Code

```text
src/
├── components/
│   └── admin/
│       ├── AppointmentsDirectory.tsx     # Hosts Dialog wrapper & collection trigger
│       └── FinancialPaymentControl.tsx    # Enhanced modern billing & collection component
├── copy/
│   └── appointments.ts                   # Centralized Arabic copy for billing & presets
└── modules/
    └── billing/
        └── types.ts                      # Financial snapshot & payment status types
```

## Implementation Phases

### Phase 1: Copy & Centralized Constants
- Add new localized Arabic copy in `src/copy/appointments.ts` under a dedicated `feeCollectionModal` namespace (header titles, ledger labels, preset labels, contextual reference placeholders, action buttons).

### Phase 2: Dialog Shell & Framing in `AppointmentsDirectory.tsx`
- Refactor `Dialog.Content` in `AppointmentsDirectory.tsx` to provide a modern, spacious shell (`max-w-xl`, `rounded-3xl`, clean backdrop blur, overflow management).

### Phase 3: Modern Collection Layout in `FinancialPaymentControl.tsx`
- Implement dedicated header with patient name, ID, payment status badge, and close button (`onCancel`).
- Implement 3-tier financial overview cards (Total Fee, Already Paid, Remaining Due).
- Implement modern payment method cards with visual brand accents.
- Implement rapid amount preset chips (`كامل المتبقي`, `النصف`, `25%`, `مخصص`).
- Enhance numeric stepper input and context-sensitive reference input.
- Elevate action footer with primary confirmation button.
- Ensure creation mode continues working smoothly.

### Phase 4: Verification & Quality Gates
- Execute `pnpm lint`, `pnpm type-check`, `pnpm test`.
