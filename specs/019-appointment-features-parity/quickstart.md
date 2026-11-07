# Quickstart & Verification Guide: Appointment Parity Features

**Feature**: `019-appointment-features-parity`
**Status**: Ready

---

## 1. Scenario Verification Scenarios

### Scenario 1: Confirmed vs Unconfirmed (Pending) Differentiation
1. Book an appointment at `09:15 - 09:45` with standard status `Scheduled` and unconfirmed status (`custom_confirmation_status = 'Unconfirmed'`).
2. Query slots for practitioner:
   - Verify `09:15` slot status is `'pending'` (Soft Yellow `#fef7e0`, border `#fdd663`).
   - Overlapping conflicts reflect `isConfirmed: false` with badge `⏳ قيد التأكيد`.
3. Confirm the appointment (`custom_confirmation_status = 'Confirmed'` or `Checked In`):
   - Verify `09:15` slot status is now `'reserved'` (Soft Red `#fce8e6`, border `#f6c2be`).
   - Overlapping conflicts reflect `isConfirmed: true` with badge `✓ مؤكد`.

### Scenario 2: Slot Collision Explanation & Partial Two-Tone Gradient
1. In Reception Desk or Patient Portal, select a 30-minute consultation with an existing booking at `09:15 - 09:45`.
2. Inspect the `09:00` slot (`09:00 - 09:30`):
   - Occupied minutes = 15 (`09:15 - 09:30`), reservedPercentage = 50%.
   - `canAccommodate` = false (cannot accommodate 30 minutes).
   - **Crucial Parity Check**: The slot is NOT turned into a plain dead grey button!
   - It displays a two-tone gradient: 50% reserved color (Red `#fce8e6` or Yellow `#fef7e0` based on booking confirmation) and 50% free color.
   - Hover popover appears, explaining clearly:
     `"لا يتسع لحجز 30 دقيقة: 15 دقيقة مشغولة بالفعل بين 09:15 ص و 09:45 ص"`.
   - Displays badge `15m` (occupied minutes).

### Scenario 3: Accommodating Partial Slot
1. Change selected service duration to a 15-minute quick consultation (`durationMinutes = 15`).
2. Inspect the `09:00` slot (`09:00 - 09:15`):
   - `canAccommodate` is now `true`.
   - The slot is clickable and green/emerald bordered.
   - Hover popover states: `"متاح لهذا الحجز: يتوفر 15 دقيقة قبل موعد 09:15"`.

### Scenario 4: Schedule Working Hours Banner & Capacity Counter
1. Inspect the top of the slot grid:
   - Banner displays doctor hours: e.g. `الدوام: الأحد 09:00 ص - 01:00 م` / `Schedule: Sun 09:00 AM - 01:00 PM`.
   - Capacity counter displays: `المتاح: 14 من 28 موعد` / `Available: 14 of 28 slots`.
2. All strings come directly from `src/copy/appointments.ts` without hardcoding.

### Scenario 5: Receptionist & Portal Modal Parity
1. Open Patient Portal `AppointmentBookingModal.tsx`.
2. Verify slots show identical rich styling:
   - Confirmed 100% occupied slots: Red `#fce8e6`.
   - Pending 100% occupied slots: Yellow `#fef7e0`.
   - Partial slots: Two-tone gradient with occupied minute badge.
   - SlotConflictPopover renders on hover/focus instead of dead line-through grey buttons.

---

## 2. Automated Test Commands

```bash
# Run unit tests for slot generator conflict math and confirmed/pending status
pnpm test test/modules/appointments/slot-generator-conflicts.test.ts

# Run type check and lint
pnpm type-check
pnpm lint

# Run full build check
pnpm build
```
