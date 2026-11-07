# Tasks: Appointment Slot Parity (Confirmed vs Pending, Color Coding, Partial Gradient, Schedule Banners & Localized Copy)

**Feature**: `019-appointment-features-parity`
**Input**: Design documents from `specs/019-appointment-features-parity/` (`spec.md`, `plan.md`, `research.md`, `data-model.md`, `contracts/appointment-features.contract.ts`, `quickstart.md`)
**Status**: Ready for Implementation

---

## Format: `[ID] [P?] [Story] Description`
- **[P]**: Can run in parallel (different files, no dependencies)
- **[Story]**: Associated User Story (US1, US2, US3, US4)

---

## Phase 1: Setup

- [x] T001 Verify feature branch `019-appointment-features-parity` and repo cleanliness
- [x] T002 Inspect `mdiprove-local` legacy assets (`public/assets/css/appointments/time-slot-grid.css`, `time-slot-grid.js`) for exact color tokens and popover markup

---

## Phase 2: Foundational (Domain Types & Centralized Copy)

**Purpose**: Update domain types, schemas, and centralized copy that all stories rely upon.

- [x] T003 Update `src/modules/appointments/domain/appointment.types.ts` to include `'pending'` in `SlotStatus`, `isConfirmed: boolean` in `SlotConflictItem`, and `hasConfirmedConflict?: boolean` in `AvailableSlot`
- [x] T004 Update `src/modules/appointments/types.ts` to reflect updated `SlotStatus`, `SlotConflictItem`, and `Slot` schemas with strict Zod types
- [x] T005 [P] Update `src/copy/appointments.ts` to add all localization keys for schedule banner (`الدوام: {day} {from} - {to}`), capacity counter (`المتاح: {available} من {total} موعد`), pending status, and accommodation explanation reasons in both Arabic (`ar`) and English (`en`)

---

## Phase 3: User Story 1 — Confirmed vs Unconfirmed (Pending) Classification & Popovers (Priority: P1) 🎯 MVP

**Goal**: Accurately differentiate confirmed appointments from unconfirmed/pending ones, setting slot status to `'pending'` (Yellow `#fef7e0`) when 100% occupied by unconfirmed bookings, and showing status badges (`✓ مؤكد` vs `⏳ قيد التأكيد`) in conflict popovers.

### Tests for User Story 1
- [x] T006 [US1] Create unit tests in `test/modules/appointments/slot-generator-conflicts.test.ts` testing confirmed vs pending classification, 100% pending slots, mixed conflicts, and conflict item fields

### Implementation for User Story 1
- [x] T007 [US1] Update `getBookedIntervals` in `src/modules/appointments/infrastructure/appointment.repo.ts` to fetch `custom_confirmation_status` and `custom_payment_status` and derive `isConfirmed: boolean`
- [x] T008 [US1] Update `generateAvailableSlots` in `src/modules/appointments/domain/slot-generator.ts` to evaluate `isConfirmed` for all overlapping bookings, classify 100% occupied slots as `'pending'` or `'reserved'`, and attach `isConfirmed` to `SlotConflictItem`
- [x] T009 [US1] Update `src/components/admin/SlotConflictPopover.tsx` to render the `✓ مؤكد` badge (green/emerald) for confirmed conflicts and `⏳ قيد التأكيد` badge (amber/yellow) for unconfirmed conflicts, with complete localized strings from `src/copy/appointments.ts`

**Checkpoint**: Slots with unconfirmed bookings show as pending (yellow) and popovers display confirmed/pending badges.

---

## Phase 4: User Story 2 — Rich Slot Color Coding, Partial Filling & Duration Accommodation (Priority: P1)

**Goal**: Slots in both `ReceptionSlotGrid.tsx` and `AppointmentBookingModal.tsx` follow the exact legacy HMS color coding: available (soft blue/green), confirmed (soft red), pending (soft yellow), and partial two-tone linear gradient with minute badges. Disabled slots (cannot fit duration) retain partial gradient and hover popovers rather than plain grey dead buttons.

### Implementation for User Story 2
- [x] T010 [US2] Update `src/components/admin/ReceptionSlotGrid.tsx`:
  - Calculate `reservedColor` (`#fce8e6` for confirmed, `#fef7e0` for pending) and apply two-tone split linear gradient `linear-gradient(to right, ${reservedColor} ${reservedPercentage}%, ...)` for ALL partial slots, even when `!canAccommodate`
  - Style slots by status: `reserved` (Soft Red `#fce8e6`, text `#c5221f`, border `#f6c2be`), `pending` (Soft Yellow `#fef7e0`, text `#ea8600`, border `#fdd663`), `available` (Soft Blue/Emerald)
  - Ensure slots where `!canAccommodate` are non-clickable for selection but remain interactive on hover to show `SlotConflictPopover` with the exact accommodation reason
  - Render minute badge (`${reservedMinutes}m` / `د${reservedMinutes}`) on partial slots
- [x] T011 [US2] Update `src/components/portal/AppointmentBookingModal.tsx`:
  - Replace uniform grey line-through styling (`bg-slate-900/20 text-slate-600 line-through`) with rich color coding matching reception desk
  - Apply two-tone split linear gradient for partial slots with minute badges
  - Wrap slots with `SlotConflictPopover` and ensure popover triggers on hover/focus even for non-accommodating slots
  - Align dark mode styles with theme tokens

**Checkpoint**: Both Reception and Patient Portal grids display partial linear gradients, proper colors for confirmed and pending slots, and informative hover popovers on non-accommodating slots.

---

## Phase 5: User Story 3 — Doctor Schedule Hours Banner & Capacity Counter Header (Priority: P1)

**Goal**: Display doctor shift working hours (e.g. `الدوام: الأحد 09:00 ص - 01:00 م`) and available capacity pill (e.g. `المتاح: 14 من 28 موعد`) above both slot grids using localized copy.

### Implementation for User Story 3
- [x] T012 [US3] Update `getAvailableSlotsAction` in `src/actions/appointments.ts` to compute and return `totalSlots` and `availableSlotsCount`, along with localized `scheduleBanner`
- [x] T013 [US3] Update `ReceptionSlotGrid.tsx` to render the working hours banner and capacity counter pill (`المتاح: X من Y موعد`) above the slot grid using `APPOINTMENTS_COPY`
- [x] T014 [US3] Update `AppointmentBookingModal.tsx` to render the working hours banner and capacity counter pill above the slot grid in Step 2

**Checkpoint**: Both booking views display doctor working hours and available capacity pills.

---

## Phase 6: User Story 4 — Doctor Day Status, Calendar Overview & Directory Operations (Priority: P2)

**Goal**: Support day capacity overview in date pickers and calendar view, plus directory operational enhancements (`slot_after_delay`, `updated_slot`, patient details, instant "بدء الكشف").

### Implementation for User Story 4
- [x] T015 [US4] Verify and ensure `getPractitionerDayStatusAction` in `src/actions/appointments.ts` and `src/modules/appointments/domain/day-status-calculator.ts` support full status breakdown and day capacity badges
- [x] T016 [US4] Verify and connect `src/components/admin/AppointmentsCalendarView.tsx` and `src/components/admin/DayCapacityTooltip.tsx` within the Appointments Desk tabs
- [x] T017 [US4] Verify `src/components/admin/AppointmentsDirectory.tsx` displays `slot_after_delay`, `updated_slot`, patient avatar, patient phone, and "بدء الكشف" CTA

**Checkpoint**: Calendar view and directory table provide full operational parity with legacy HMS.

---

## Phase 7: Polish & Cross-Cutting Concerns

- [x] T018 Run all appointment unit tests: `pnpm test test/modules/appointments/`
- [x] T019 Run full repository verification gate: `pnpm lint && pnpm type-check && pnpm test && pnpm build`
- [x] T020 Review all modified files against Constitution principles: Fail Loud, No Hardcoded Values, SOLID, Clean Code

---

## Dependencies & Execution Order

```mermaid
flowchart TD
  Phase1[Phase 1: Setup] --> Phase2[Phase 2: Types & Copy]
  Phase2 --> Phase3[Phase 3: US1 Confirmed vs Pending]
  Phase3 --> Phase4[Phase 4: US2 Visual Colors & Partial Gradient]
  Phase4 --> Phase5[Phase 5: US3 Schedule Banner & Capacity]
  Phase5 --> Phase6[Phase 6: US4 Calendar & Directory]
  Phase6 --> Phase7[Phase 7: Verification Gate]
```
