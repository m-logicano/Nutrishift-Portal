# Implementation Plan: Appointment Slot Collision Explanation, Hover Conflict Tooltips, Color Coding, and Calendar Parity

**Branch**: `019-appointment-features-parity` | **Date**: 2026-11-05 | **Spec**: [specs/019-appointment-features-parity/spec.md](spec.md)

---

## Summary

This plan addresses:
1. **The 09:15 collision math**: Full explanation and programmatic collision diagnostics for why the preceding 09:00 slot is disabled for 30-minute services on a 15-minute raster grid.
2. **Missing Feature Parity from `mdiprove-local`**:
   - **Interactive Slot Hover Popovers**: Displaying exact overlapping intervals, patient name/code, service name, status (`confirmed ✓` vs `pending ⏳`), duration, and accommodation reasons.
   - **Dynamic Color Coding & Partial Occupancy**: Multi-state slots (`available`, `partially_reserved`, `reserved`, `held`), linear gradient visual percentage, and occupied minute badges (`15m`).
   - **Doctor Day Status Service (`getPractitionerDayStatus`)**: Range-based day capacity calculation (`free_minutes`, `reserved_minutes`, `fully_reserved`, `partially_reserved`) with date-picker badges and hover stats.
   - **Month/Week Interactive Calendar View**: Embedded within the receptionist appointments desk with practitioner filtering and appointment detail modal.
   - **Reception Directory Table Enhancements**: `slot_after_delay` column, `updated_slot` indicator, visit subtype colored borders, patient thumbnail avatar + phone, and instant "Start Visit" CTA.
   - **Fixing the `isHeld === isBooked` bug** in `ReceptionSlotGrid.tsx`.

---

## Technical Context

- **Framework**: Next.js 16 (App Router), React 19, TypeScript 5.x.
- **Styling**: Tailwind CSS, Radix UI Primitives (`@radix-ui/react-popover`, `@radix-ui/react-tooltip`).
- **Backend / Integration**: ERPNext Healthcare v15 (MariaDB), Redis 6379 (slot holds & queue sequence).
- **Timezone**: Africa/Cairo (`@/lib/timezone`).
- **Testing**: Vitest (`test/`).
- **Verification Gate**: `pnpm lint && pnpm type-check && pnpm test && pnpm build`.

---

## Constitution Check

| Principle | Check | Status | Rationale |
| :--- | :--- | :--- | :--- |
| **I. Fail Loud** | Pass | ✅ | Explicit error toasts on schedule fetch errors; no silent fallbacks. |
| **II. No Hardcoded Values** | Pass | ✅ | All copy in Arabic/English dictionaries or `src/copy/`; styling classes mapped from typed domain status. |
| **III. Plan Before Act** | Pass | ✅ | Full spec, research, data model, contracts, and plan generated before code editing. |
| **IV. Non-Destructive Integration** | Pass | ✅ | Reads standard `Patient Appointment` fields and existing custom fields; zero ERPNext core mutations. |
| **V. SOLID & View Separation** | Pass | ✅ | Reusable `SlotConflictPopover` and `DayCapacityBadge` in components; views cleanly structured. |
| **VI. Strict Type Safety** | Pass | ✅ | Full Zod schema validation; `strict: true`; no `any`. |
| **VII. Test-Driven Verification** | Pass | ✅ | Unit test coverage for slot overlap math, conflict extraction, and day status calculation. |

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
   - `src/modules/appointments/domain/slot-generator.ts`:
     - Extend `BookedInterval` with appointment metadata (`id`, `patientName`, `patientId`, `serviceName`, `status`).
     - Update `generateAvailableSlots` to calculate conflicts per slot, `reservedMinutes`, `reservedPercentage`, `canAccommodate`, and `canAccommodateReason`.
   - `src/modules/appointments/domain/day-status-calculator.ts` *(new)*:
     - Pure domain service calculating day capacity (`freeMinutes`, `reservedMinutes`, status, status counts) from practitioner schedule windows and booked appointments.

2. **Infrastructure Layer**:
   - `src/modules/appointments/infrastructure/appointment.repo.ts`:
     - Include `name`, `patient`, `patient_name`, `billing_item`, `appointment_type` in `getBookedIntervals`.
     - Implement `getRangeBookedAppointments(practitionerId, startDate, endDate)`.

3. **Application & Actions Layer**:
   - `src/modules/appointments/application/get-available-slots.action.ts`:
     - Return enriched `AvailableSlot[]` with conflicts and partial occupancy metadata.
   - `src/actions/appointments.ts`:
     - Update `getAvailableSlotsAction` to transmit enriched slot objects.
     - Add `getPractitionerDayStatusAction(practitionerId, startDate, endDate)`.

4. **UI Components**:
   - `src/components/admin/SlotConflictPopover.tsx` *(new)*:
     - Radix Popover/Tooltip showing conflict time range, patient name/code, service, status, and accommodation reason.
   - `src/components/admin/ReceptionSlotGrid.tsx`:
     - Fix `isHeld` vs `isBooked` bug (lines 204-205).
     - Render multi-state color coding, gradient for partial reservations, minute badges, and attach `SlotConflictPopover`.
     - Update legend to include `partially_reserved` and `pending`.
   - `src/components/portal/AppointmentBookingModal.tsx`:
     - Integrate conflict hover hints and partial reservation indicators.
   - `src/components/admin/AppointmentsDirectory.tsx`:
     - Add `slot_after_delay` column displaying doctor delay adjusted time.
     - Add patient phone and avatar thumbnail in patient column.
     - Add direct "بدء الكشف / تم الحضور" quick action button.
   - `src/components/admin/AppointmentsCalendarView.tsx` *(new)*:
     - Month/Week visual grid for `/admin/appointments` with doctor filter and day occupancy badges.

5. **Tests**:
   - `test/modules/appointments/slot-generator-conflicts.test.ts` *(new)*:
     - Comprehensive unit tests covering 09:15 booking with 30-min duration, checking 09:00 conflict collision, 08:45 buffer checks, and 15-min accommodation scenarios.
   - `test/modules/appointments/day-status.test.ts` *(new)*.
