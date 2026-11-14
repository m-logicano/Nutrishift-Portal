# Implementation Plan: Appointments Booking Tab Localization

**Branch**: `045-booking-tab-localization` | **Date**: 2026-11-10 | **Spec**: [spec.md](./spec.md)

**Input**: Feature specification from `specs/045-booking-tab-localization/spec.md`

---

## Summary

Resolve comprehensive localization failures on `http://localhost:3001/admin/appointments?tab=booking` by eliminating all inline hardcoded Arabic strings, centralizing missing copy dictionaries in `src/copy/appointments.ts` and `src/lib/i18n/dictionaries.ts`, and connecting `QuickBookingForm`, `AppointmentsDeskManager`, `FinancialPaymentControl`, and `PatientSearchCombobox` to dynamic multi-locale state (`en` and regional Arabic variants `ar`, `eg`, `sa`, `ae`).

---

## Technical Context

**Language/Version**: TypeScript 5.x, React 19, Next.js 16 (App Router)
**Primary Dependencies**: `@/lib/i18n/LocaleContext`, `lucide-react`, `@/copy/appointments`, `@/lib/formatters/time`
**Storage**: N/A (Client-side presentation & localization layer)
**Testing**: Vitest (`pnpm test`), TypeScript Compiler (`pnpm type-check`)
**Target Platform**: Web browsers (desktop & mobile responsive)
**Project Type**: Next.js Clinical Management Web Application
**Performance Goals**: Instant client-side locale toggle without layout jumps or network roundtrips for static copy
**Constraints**: Zero hardcoded strings inline in code (Constitution Principle II); non-destructive to existing financial calculations or server actions
**Scale/Scope**: 5 components/dictionaries modified across the reception booking workflow

---

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

- [x] **Principle I: Fail Loud**: Dictionaries are strictly typed via TypeScript interfaces; missing dictionary fields produce compile-time type errors rather than runtime undefined fallbacks.
- [x] **Principle II: No Hardcoded Values**: All UI labels, helper texts, currencies, button titles, and aria attributes are moved to `src/copy/appointments.ts` or `src/lib/i18n/dictionaries.ts`.
- [x] **Principle III: Plan Before Act**: Implementation plan and design artifacts documented and reviewed prior to source code modification.
- [x] **Principle IV: Non-Destructive External Integration**: No backend schemas or ERPNext DocTypes altered.
- [x] **Principle V: SOLID Architecture**: Component presentation concerns separated from translation stores; zero business logic coupled to visual presentation names.
- [x] **Principle VI: Strict Type Safety**: No `any` used; all dictionary keys strongly typed with compile-time checking.
- [x] **Principle VII: Test-Driven Verification**: Quality gate command `pnpm lint && pnpm type-check && pnpm test && pnpm build` mandatory.

---

## Project Structure

### Documentation (this feature)

```text
specs/045-booking-tab-localization/
├── spec.md              # Feature specification
├── plan.md              # This file (/speckit-plan output)
├── research.md          # Phase 0 decisions & alternatives
├── data-model.md        # Phase 1 dictionary schemas
├── contracts/           # Phase 1 interface contracts
│   └── booking-localization.contract.ts
├── quickstart.md        # Phase 1 verification and testing guide
└── tasks.md             # Phase 2 task execution breakdown (/speckit-tasks)
```

### Source Code Changes

```text
src/
├── copy/
│   └── appointments.ts                        # Add desk, quickBooking, paymentControl dictionaries (ar + en)
├── lib/
│   └── i18n/
│       └── dictionaries.ts                    # Add tabCalendar, quickAppointmentBtn, noPatientsYet to reception
└── components/
    └── admin/
        ├── AppointmentsDeskManager.tsx        # Localize desk header buttons & tabs
        ├── QuickBookingForm.tsx               # Localize duration badge, package banner, add-ons, summary, submit
        ├── FinancialPaymentControl.tsx        # Connect useSafeLocale & localize payment modes, timing, presets, stepper
        └── PatientSearchCombobox.tsx          # Localize empty patient state fallback
```

---

## Implementation Phases

### Phase 0: Outline & Research
- Identified all untranslated strings, hardcoded Arabic labels, and missing dictionary keys across the booking tab.
- Documented in `research.md`.

### Phase 1: Design & Contracts
- Defined extended dictionary interfaces and schemas in `data-model.md`.
- Authored contract in `contracts/booking-localization.contract.ts`.
- Created verification scenarios in `quickstart.md`.

### Phase 2: Implementation (Handled via tasks.md)
1. Update `src/copy/appointments.ts` with `desk`, `quickBooking`, and `paymentControl` entries for both `ar` and `en`.
2. Update `src/lib/i18n/dictionaries.ts` to include missing keys in `reception`.
3. Update `AppointmentsDeskManager.tsx` with localized header buttons and tabs.
4. Update `QuickBookingForm.tsx` to use localized copy across all sections.
5. Update `FinancialPaymentControl.tsx` with `useSafeLocale()` and localized options.
6. Update `PatientSearchCombobox.tsx` empty state.
7. Run complete verification gate: `pnpm type-check && pnpm test`.
