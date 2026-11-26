# Implementation Plan: Dynamic Stepping + Accommodation Fix

**Feature Branch**: `072-slot-duration-raster`  
**Date**: 2026-11-15  
**Spec**: [specs/072-slot-duration-raster/spec.md](spec.md)  
**Status**: Ready for Implementation  

---

## 1. Executive Summary

This plan executes the **Dynamic Stepping + Accommodation Fix** across the appointment booking pipeline in `Nutrishift-Portal`.

### Two Core Fixes
1. **Dynamic Slot Stepping (`rasterMinutes = serviceDuration`)**:
   - Replaces the hardcoded `15`-minute raster in `get-available-slots.action.ts` with `durationMinutes` (the requested service duration).
   - Allows consecutive appointments for non-15m durations (e.g., 10-minute follow-ups at `3:30, 3:40, 3:50` instead of skipping directly to `3:45`), matching the reference architecture in `mdiprove-local` (`TimeSlotService.php`).
2. **Accurate Duration Accommodation Classification (`canAccommodate ? 'partially_reserved' : 'disabled'`)**:
   - Updates `slot-generator.ts` to assign status `'disabled'` (instead of `'partially_reserved'`) when a slot has partial overlap but cannot accommodate the requested duration (`canAccommodate === false`).
   - Suppresses the misleading green split gradient and minute badge in `ReceptionSlotGrid.tsx` and `AppointmentBookingModal.tsx`.
   - Displays clear disabled styling (`غير متاح`) while preserving the detailed hover conflict popover explaining the exact overlap conflict (`لا يتسع لحجز 30 دقيقة: 15 دقيقة مشغولة بالفعل بين 9:15 ص و 9:30 ص`).

---

## 2. Technical Context & Constraints

- **Language / Framework**: TypeScript 5.x / Next.js 16 (App Router) / React 19
- **Strict Guidelines**:
  - `strict: true`, no `any`, functions $\le 20$ lines, max nesting depth 3.
  - Zero hardcoded strings (Constitution Principle II) — all labels sourced from `src/copy/appointments.ts`.
  - Fail Loud (Principle I) — throw if `durationMinutes <= 0` or invalid inputs.
  - Reference codebase `c:\wamp64\www\mdiprove-local` is **read-only**. Never edit it.
- **Verification Gate**:
  - `pnpm lint && pnpm type-check && pnpm test && pnpm build` must pass with 0 errors.

---

## 3. Detailed File Changes & Implementation Steps

### Phase 1: Application Layer — Dynamic Raster Derivation
**Target File**: `src/modules/appointments/application/get-available-slots.action.ts` (line 132)

- **Change**:
  ```typescript
  // Before:
  rasterMinutes: 15,

  // After:
  rasterMinutes: durationMinutes,
  ```
- **Fail Loud Validation**: Ensure `durationMinutes > 0` validation throws descriptive error if invalid duration passed.
- **Blast Radius**: `getAvailableSlots` is called by reception quick booking and `getPublicAvailableSlotsAction` (public portal). Both immediately benefit from dynamic stepping.

---

### Phase 2: Domain Layer — Accurate Slot Accommodation Status
**Target File**: `src/modules/appointments/domain/slot-generator.ts` (lines 227–235)

- **Change**:
  ```typescript
  // Before:
  } else if (reservedPercentage >= 100) {
    status = hasConfirmedInSlot ? 'reserved' : 'pending';
  } else if (reservedPercentage > 0) {
    status = 'partially_reserved';
  } else if (hasBookingConflict) {
    status = hasConfirmedInSlot ? 'reserved' : 'pending';
  }

  // After:
  } else if (reservedPercentage >= 100) {
    status = hasConfirmedInSlot ? 'reserved' : 'pending';
  } else if (reservedPercentage > 0) {
    status = canAccommodate ? 'partially_reserved' : 'disabled';
  } else if (hasBookingConflict) {
    status = hasConfirmedInSlot ? 'reserved' : 'pending';
  }
  ```
- **Logic**:
  - If a slot has partial overlap ($0 < \text{reservedPercentage} < 100$), but cannot fit the requested service (`canAccommodate === false`), it is classified as `'disabled'`.
  - Only when a slot has partial overlap AND can genuinely accommodate the booking (`canAccommodate === true`) does it receive `'partially_reserved'`.

---

### Phase 3: Presentation Layer — Suppress Misleading Green & Render Disabled State

#### A. Admin Reception Grid
**Target File**: `src/components/admin/ReceptionSlotGrid.tsx`

1. **State Identification**:
   ```typescript
   const isDisabled = slot.status === 'disabled';
   const isPartial = slot.status === 'partially_reserved';
   const isClickable = slot.isAvailable || (isPartial && slot.canAccommodate);
   ```
2. **Gradient Suppression**:
   - Only apply `gradientStyle` when `isPartial && slot.canAccommodate`.
   - For `isDisabled`, gradient is `undefined` (plain solid neutral/subdued background).
3. **Button Styling (`cn(...)`)**:
   - Add explicit styling branch for `isDisabled`:
     ```typescript
     isDisabled
       ? 'bg-slate-100/90 text-slate-500 border-rose-200/80 cursor-not-allowed opacity-80 hover:border-rose-300'
     ```
4. **Subtext & Label**:
   - For `isDisabled`, render `dict.disabled` (`غير متاح` / `Unavailable`) instead of `15د` badge.
5. **Legend**:
   - Add `disabled` to legend if appropriate or keep existing 5-item legend.

#### B. Public Portal Booking Modal
**Target File**: `src/components/portal/AppointmentBookingModal.tsx`

1. **State Identification**:
   ```typescript
   const isDisabled = s.status === 'disabled';
   const isPartial = s.status === 'partially_reserved';
   const isClickable = s.isAvailable || (isPartial && s.canAccommodate);
   ```
2. **Gradient Suppression**:
   - `gradientStyle` only when `isPartial && s.canAccommodate`.
3. **Button Styling**:
   - Add explicit `isDisabled` styling branch (dark theme portal styling):
     ```typescript
     } else if (isDisabled) {
       btnClasses = 'bg-slate-900/50 text-slate-400 border-rose-900/50 cursor-not-allowed opacity-80';
       subText = <span className="text-[9px] block text-slate-400 font-semibold">{dict.disabled}</span>;
     ```

#### C. Conflict Hover Popover
**Target File**: `src/components/admin/SlotConflictPopover.tsx`

1. **State Identification**:
   ```typescript
   const isDisabled = slot.status === 'disabled';
   ```
2. **Header Badge**:
   - In header badge styling and label:
     ```typescript
     : isDisabled
     ? 'bg-rose-50 text-rose-700 border border-rose-200'
     ```
     Label: `isDisabled ? dict.disabled : ...`
3. **Verdict Banner**:
   - Already shows `cannotAccommodateReason` (`bg-rose-50 border-rose-200 text-rose-800`), perfectly aligned.

---

### Phase 4: Localization & Copy
**Target File**: `src/copy/appointments.ts`

- Verify `slots.disabled` exists:
  - `ar`: `'غير متاح'` (already exists on line 15)
  - `en`: `'Unavailable'` (already exists on line 514)
- Add `legend.disabled` in both `ar` and `en`:
  - `ar`: `'غير متاح'`
  - `en`: `'Unavailable'`

---

### Phase 5: Automated Testing & Verification

**Target File**: `test/modules/appointments/slot-generator-status.test.ts`

1. **Update Existing Test (Line 31)**:
   - When 30m appointment candidate overlaps with 15m existing booking:
   - Assert `slot.status === 'disabled'` (was previously `partially_reserved`).
   - Assert `slot.canAccommodate === false`.
   - Assert `slot.reservedMinutes === 15` and `slot.reservedPercentage === 50`.
2. **Add New Test: Truly Accommodating Partial Slot**:
   - When a slot has partial occupation (e.g. 10m occupied out of 30m candidate window) and requested duration is 15m:
   - If free contiguous interval $\ge 15$, assert `slot.status === 'partially_reserved'` and `slot.canAccommodate === true`.
3. **Add New Test: Dynamic Stepping (10m Service)**:
   - For a 10m consultation in window `09:00 - 10:00` with `rasterMinutes = 10`:
   - Assert slot start times are `09:00, 09:10, 09:20, 09:30, 09:40, 09:50`.
   - Verify consecutive 10-minute bookings can be placed back-to-back.
4. **Run Full Verification Gate**:
   ```bash
   pnpm lint && pnpm type-check && pnpm test && pnpm build
   ```

---

## 4. Rollout & Risk Analysis

| Risk | Mitigation |
|---|---|
| Non-standard service durations (e.g. 20m, 25m) producing uneven grid columns | Slot grid uses flexible CSS grid (`grid-cols-4 sm:grid-cols-6 lg:grid-cols-8`) that naturally wraps any number of slots. |
| Performance with 10m slots (increased slot count per day) | 8-hour shift at 10m = 48 slots (well under `MAX_SLOTS = 150` safety ceiling). Generation takes $< 2$ms. |
| Existing tests expecting 15m raster | Action-level tests mock or pass explicit options; domain tests explicitly specify `rasterMinutes`. Only test line 31 needs updating to match the corrected accommodation status. |
