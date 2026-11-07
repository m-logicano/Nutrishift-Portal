# Implementation Plan: Reception Desk & Quick Booking UI Refinement

**Branch**: `027-reception-booking-ui-refinement` | **Date**: 2026-11-06 | **Spec**: [specs/027-reception-booking-ui-refinement/spec.md](specs/027-reception-booking-ui-refinement/spec.md)

**Input**: Feature specification from `/specs/027-reception-booking-ui-refinement/spec.md`

## Summary

Refine the clinical reception desk view and the quick booking workflow to eliminate redundant visual copy, convert flat multi-service add-ons into a default-closed accordion with a dedicated 2-column discovery/selection panel, expand payment preset options to include 25% and 75% alongside unified horizontal row alignment before the amount stepper, and audit title padding/spacing with live DevTools visual verification.

## Technical Context

**Language/Version**: TypeScript 5.x / ECMAScript 2022  
**Primary Dependencies**: Next.js 16 (App Router), React 19, Lucide React, Tailwind CSS, Zod 3.x  
**Storage**: ERPNext Healthcare v15 (MariaDB), Redis 6379  
**Testing**: Vitest (`pnpm test`), TypeScript compiler (`pnpm type-check`), ESLint (`pnpm lint`)  
**Target Platform**: Responsive Web (Admin Portal, RTL primary, Cairo Clinic timezone `Africa/Cairo`)  
**Project Type**: Next.js Web Application / Clinical Reception Operations  
**Performance Goals**: Instant accordion toggle (<16ms, 60fps), real-time add-on search (<50ms), responsive row alignment across mobile, tablet, and desktop  
**Constraints**: Zero hardcoded strings outside config/copy (Constitution II), strict type safety without `any` (Constitution VI), zero test regressions (Constitution VII)  
**Scale/Scope**: 3 components (`AppointmentsDeskManager.tsx`, `QuickBookingForm.tsx`, `FinancialPaymentControl.tsx`), 1 new contract, 1 new unit test suite  

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

- [x] **I. Fail Loud (Never Silent Fallbacks)**: Component props and state changes throw or emit visible errors; no silent swallowing of catalog or financial updates.
- [x] **II. No Hardcoded Values**: All newly added copy (filter labels, search placeholder, preset titles) placed in `src/copy/` or centralized dictionaries.
- [x] **III. Plan Before Act**: Fully planned in `spec.md`, `research.md`, `data-model.md`, `contracts/`, and `plan.md`.
- [x] **IV. Non-Destructive External Integration**: No alterations to ERPNext doctypes or external schemas.
- [x] **V. SOLID Architecture & View-Component Separation**: Reusable controls stay in `src/components/admin/`, preserving presentation vs state boundaries.
- [x] **VI. Strict Type Safety & Boundary Validation**: Zod contracts created in `contracts/booking-refinement.contract.ts`; 100% strict TypeScript.
- [x] **VII. Test-Driven Verification & Quality Gate**: New test suite co-located for payment presets and add-on calculations; `pnpm type-check` and `pnpm test` must pass cleanly.

## Project Structure

### Documentation (this feature)

```text
specs/027-reception-booking-ui-refinement/
├── plan.md              # This file (/speckit-plan command output)
├── research.md          # Phase 0 output
├── data-model.md        # Phase 1 output
├── quickstart.md        # Phase 1 output
└── contracts/           # Phase 1 output
    └── booking-refinement.contract.ts
```

### Source Code (repository root)

```text
src/
├── components/admin/
│   ├── AppointmentsDeskManager.tsx      # Remove redundant header description
│   ├── QuickBookingForm.tsx             # Remove card description, add Add-ons accordion (2-col)
│   └── FinancialPaymentControl.tsx      # Add .25/.75 presets, align horizontally with amount
├── copy/
│   └── appointments.ts                  # Centralize Arabic labels for add-ons accordion & presets
test/
└── components/admin/
    └── financial-payment-presets.test.ts # Unit tests for payment preset calculations and boundaries
```

---

## Planned Implementation Phases

### Phase 1: Header De-cluttering & Title Spacing
1. `src/components/admin/AppointmentsDeskManager.tsx`:
   - Delete the `<p>` description `"متابعة حضور ومواعيد اليوم، الفلترة المتقدمة، وحجز المواعيد الفورية لفرع NutriShift Main Clinic"`.
   - Maintain vertical alignment of `h1` and icon container.
2. `src/components/admin/QuickBookingForm.tsx`:
   - Delete the `<CardDescription>` subtitle `"تسجيل حضور فوري، كشوفات أولى، أو متابعات لفرع NutriShift Main Clinic"`.
   - Balance `CardHeader` spacing with title and duration badge.

### Phase 2: Add-ons Accordion & 2-Column Discovery
1. In `src/components/admin/QuickBookingForm.tsx`:
   - Add state: `isAddonAccordionOpen` (default `false`), `addonSearchQuery`, `addonCategoryFilter`.
   - Wrap the Add-ons section in a prominent accordion header with `ChevronDown` rotation, title `"إضافة خدمات إضافية أو مساعدة (Add-ons)"`, counter badge, duration preview, and fee preview.
   - Inside the accordion content:
     - 2-Column responsive grid:
       - Column 1 (~40% / 5 cols): Search bar (`Input`), category filter pills, scrollable checkable catalog list.
       - Column 2 (~60% / 7 cols): Selected add-ons card, item badges with direct `✕` remove button, empty state, and aggregate summary.

### Phase 3: Financial Payment Quick Presets & Row Alignment
1. In `src/components/admin/FinancialPaymentControl.tsx`:
   - Add presets for 75% (`Math.round(netAmount * 0.75)`) and 25% (`Math.round(netAmount * 0.25)`).
   - Reorganize the payment collection controls so the 5 preset buttons (`كامل المبلغ`, `75%`, `النصف`, `25%`, `تصفير`) sit horizontally in the same row before/with the stepper amount input.
2. In `test/components/admin/financial-payment-presets.test.ts`:
   - Add unit tests verifying all 5 preset calculations against edge case amounts (e.g., 0, 100, 200, 300, 333, 500).

### Phase 4: DevTools Verification & Screenshot Review
1. Navigate to `http://localhost:3001/admin/appointments?tab=booking`.
2. Inspect the live UI via Chrome DevTools MCP.
3. Capture full-page / element screenshots to verify:
   - Header is clean without redundant descriptions.
   - Accordion is closed by default.
   - Expanded accordion shows neat 2 columns with search and selected items.
   - Preset buttons and stepper input are aligned in the same row.
   - Spacing and padding around titles are balanced.
4. Run verification gate: `pnpm type-check && pnpm test`.
