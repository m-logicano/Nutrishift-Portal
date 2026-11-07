# Implementation Plan: Appointment Slot Parity (Confirmed vs Pending, Color Coding, Partial Gradient, Schedule Banners & Localized Copy)

**Branch**: `019-appointment-features-parity` | **Date**: 2026-11-05 | **Spec**: [specs/019-appointment-features-parity/spec.md](spec.md)

---

## Summary

This plan addresses all requested features and parity gaps from legacy `mdiprove-local` HMS:
1. **Confirmed vs Unconfirmed (Pending) Differentiation**:
   - Differentiating `status = 'confirmed'` (`custom_confirmation_status === 'Confirmed'` or `Checked In` / `In Examination` / `Closed` or `Paid`) from `status = 'pending'` (`Scheduled`/`Open` and unconfirmed).
   - In 100% occupied slots: Render `'reserved'` (Soft Red `#fce8e6`, border `#f6c2be`) for confirmed, and `'pending'` (Soft Yellow `#fef7e0`, border `#fdd663`) for unconfirmed.
2. **Visual Color Code & Partial Occupancy Parity**:
   - Unavailable slots must NOT all be rendered grey and disabled.
   - Partial slots (occupied 1% - 99%) MUST display two-tone linear gradient: `linear-gradient(to right, ${reservedColor} ${percentage}%, ${freeColor} ${percentage}%)`.
   - `reservedColor` is soft red `#fce8e6` if any conflict is confirmed; soft yellow `#fef7e0` if all conflicts are pending.
   - Even when `canAccommodate === false`, slots retain their partial color filling, occupied badge (e.g. `15m` / `د15`), and hover popover explaining why they cannot fit the appointment.
3. **Doctor Schedule Working Hours Banner & Capacity Counter**:
   - Working hours banner above the grid: `الدوام: الأحد 09:00 ص - 01:00 م` / `Schedule: Sun 09:00 AM - 01:00 PM`.
   - Capacity counter: `المتاح: 14 من 28 موعد` / `Available: 14 of 28 slots`.
4. **Explanatory Copy Localization**:
   - Full localization in `src/copy/appointments.ts` for all accommodation reasons, tooltips, popover headers, badges, and counters.
5. **UI Parity Across Both Portals**:
   - Unified behavior and styling in both `src/components/admin/ReceptionSlotGrid.tsx` and `src/components/portal/AppointmentBookingModal.tsx`.

---

## Technical Context

- **Framework**: Next.js 16 (App Router), React 19, TypeScript 5.x.
- **Styling**: Tailwind CSS, Radix UI Primitives (`@radix-ui/react-popover`, `@radix-ui/react-tooltip`).
- **Backend / Integration**: ERPNext Healthcare v15 (MariaDB), Redis 6379.
- **Timezone**: Africa/Cairo (`@/lib/timezone`).
- **Testing**: Vitest (`test/`).
- **Verification Gate**: `pnpm lint && pnpm type-check && pnpm test && pnpm build`.

---

## Constitution Check

| Principle | Check | Status | Rationale |
| :--- | :--- | :--- | :--- |
| **I. Fail Loud** | Pass | ✅ | Explicit error toasts on schedule fetch errors; no silent fallbacks. |
| **II. No Hardcoded Values** | Pass | ✅ | All copy in Arabic/English dictionaries in `src/copy/appointments.ts`; no magic strings. |
| **III. Plan Before Act** | Pass | ✅ | Full spec, research, data model, contracts, and plan generated before code editing. |
| **IV. Non-Destructive Integration** | Pass | ✅ | Reads standard `Patient Appointment` fields and existing custom fields; zero ERPNext core mutations. |
| **V. SOLID & View Separation** | Pass | ✅ | Reusable `SlotConflictPopover` and `DayCapacityTooltip` in components; views cleanly structured. |
| **VI. Strict Type Safety** | Pass | ✅ | Full Zod schema validation; `strict: true`; no `any`. |
| **VII. Test-Driven Verification** | Pass | ✅ | Unit test coverage for slot overlap math, conflict extraction, and confirmed/pending classification. |

---

## Project Structure & Affected Files

```text
specs/019-appointment-features-parity/
├── spec.md              # Feature specification & acceptance criteria
├── plan.md              # Implementation plan (this file)
├── research.md          # Architectural research & decisions
├── data-model.md        # Enriched domain types & Zod schemas
├── contracts/           # Server action interface contracts
│   └── appointment-features.contract.ts
└── quickstart.md        # Run & test validation guide
```

### Files to Modify / Create

1. **Domain Layer**:
   - `src/modules/appointments/domain/appointment.types.ts`:
     - Add `'pending'` to `SlotStatus`.
     - Add `isConfirmed: boolean` to `SlotConflictItem`.
     - Add `hasConfirmedConflict?: boolean` to `AvailableSlot`.
   - `src/modules/appointments/domain/slot-generator.ts`:
     - Update `BookedInterval` to include `isConfirmed?: boolean`.
     - In `generateAvailableSlots`:
       - Track `hasConfirmedInSlot` across overlapping bookings.
       - Set `status = 'pending'` when 100% occupied by unconfirmed bookings.
       - Set `status = 'reserved'` when 100% occupied with at least one confirmed booking.
       - Populate `isConfirmed` in `SlotConflictItem` and `hasConfirmedConflict` on slot.
       - Localize `canAccommodateReason` using `APPOINTMENTS_COPY`.

2. **Infrastructure Layer**:
   - `src/modules/appointments/infrastructure/appointment.repo.ts`:
     - In `BookedAppointmentSchema`, include `custom_confirmation_status` and `custom_payment_status`.
     - In `getBookedIntervals`, derive `isConfirmed` boolean:
       `rec.custom_confirmation_status === 'Confirmed' || ['Checked In', 'In Examination', 'Closed'].includes(rec.status) || rec.custom_payment_status === 'Paid'`.

3. **Application & Actions Layer**:
   - `src/modules/appointments/types.ts`:
     - Align `SlotStatus` and `Slot` schema with enriched domain types.
   - `src/actions/appointments.ts`:
     - Return enriched slots, `scheduleBanner`, `totalSlots`, and `availableSlotsCount` in `getAvailableSlotsAction`.

4. **Copy & Localization**:
   - `src/copy/appointments.ts`:
     - Ensure all strings for schedule banners, capacity counters, pending badges, conflict tooltips, and reasons are completely defined for `ar` and `en`.

5. **UI Components**:
   - `src/components/admin/SlotConflictPopover.tsx`:
     - Display status badge: `✓ مؤكد` (green badge) for confirmed, `⏳ قيد التأكيد` (yellow badge) for unconfirmed.
     - Show clear accommodation explanation using `APPOINTMENTS_COPY`.
   - `src/components/admin/ReceptionSlotGrid.tsx`:
     - Render working hours banner: `الدوام: الأحد 09:00 ص - 01:00 م`.
     - Render capacity counter: `المتاح: 14 من 28 موعد`.
     - Color code: Red `#fce8e6` for reserved (confirmed), Yellow `#fef7e0` for pending, Soft Blue `#e8f0fe` (or Emerald) for available.
     - Partial gradient: applied even when `!canAccommodate`, so slots are not rendered as dead generic grey buttons.
     - Ensure disabled slots retain hover popover.
   - `src/components/portal/AppointmentBookingModal.tsx`:
     - Remove dead grey line-through styling (`bg-slate-900/20 text-slate-600 line-through`).
     - Render identical color hierarchy (Red reserved, Yellow pending, Two-tone gradient for partial with minute badges).
     - Wrap slots with `SlotConflictPopover` so users see why slots are occupied/unavailable.
     - Add doctor working hours banner and capacity counter.

6. **Tests**:
   - `test/modules/appointments/slot-generator-conflicts.test.ts`:
     - Test confirmed vs pending classification.
     - Test partial slot linear gradient calculation.
     - Test accommodation reasons with localized copy.
