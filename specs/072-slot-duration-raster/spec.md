# Feature Specification: Dynamic Slot Rastering & Duration-Aware Accommodation Fix

**Feature Branch**: `072-slot-duration-raster`  
**Created**: 2026-11-15  
**Status**: Ready for Implementation  
**Input**: User feedback & issue: "If selecting 10 min appointment, slots should not be locked to fixed 15 min raster (which blocks booking 3:30 and 3:40 and only allows 3:45). Clarify truly partially reserved slots vs slots that cannot accommodate the requested duration."

---

## 1. User Scenarios & Problem Statement

### The Problems
1. **Fixed 15-Minute Raster Flaw**:
   - `getAvailableSlots` in `get-available-slots.action.ts` hardcoded `rasterMinutes: 15`.
   - When a patient or receptionist selects a 10-minute service, slots only appear at `:00`, `:15`, `:30`, `:45`.
   - Booking `3:30` (ends at `3:40`) leaves the next slot at `3:45`, preventing consecutive booking of `3:40` or `3:50` and wasting clinic capacity.
2. **Misleading Partial Reservation UI**:
   - When an appointment occupies part of a candidate time block (e.g., 15 minutes booked between `09:15` and `09:30`):
   - For a 30-minute consultation request, candidate `09:00 – 09:30` only has 15 minutes free. It cannot fit the 30-minute consultation (`canAccommodate === false`).
   - However, the UI painted a green/rose two-tone split gradient and `15د` badge, misleading users into believing it was partially available.

### The Solution: Dynamic Stepping + Accommodation Fix
1. **Dynamic Stepping**:
   - Derive slot stepping dynamically from the selected service duration (`rasterMinutes = durationMinutes`), matching the reference pattern in `mdiprove-local` (`TimeSlotService.php`).
   - A 10-minute service generates slots at `3:30, 3:40, 3:50, 4:00...`, enabling 100% back-to-back booking.
2. **Accommodation Fix**:
   - If a candidate slot has an overlap conflict such that the remaining time cannot fit the requested duration (`canAccommodate === false`), it is classified as `disabled`.
   - Disabled slots suppress the green split gradient and minute badge, rendering with subdued disabled styling (`غير متاح`).
   - Hovering displays the explicit conflict reason (`لا يتسع لحجز 30 دقيقة: 15 دقيقة مشغولة بالفعل...`).
   - Only genuinely accommodating slots receive `partially_reserved` and the split gradient.

---

## 2. Requirements & Acceptance Criteria

### Functional Requirements
- **FR-001**: `getAvailableSlots` MUST derive `rasterMinutes = durationMinutes` so candidate slots step by the exact duration of the selected service.
- **FR-002**: `slot-generator.ts` MUST classify slots with partial occupation as:
  - `'partially_reserved'` when `canAccommodate === true`.
  - `'disabled'` when `canAccommodate === false`.
- **FR-003**: `ReceptionSlotGrid.tsx` and `AppointmentBookingModal.tsx` MUST suppress two-tone gradients on `disabled` slots, rendering solid disabled styles with `غير متاح` copy.
- **FR-004**: Hover popover (`SlotConflictPopover.tsx`) MUST display the `غير متاح` status badge when `slot.status === 'disabled'`.

### Acceptance Criteria
- **AC-001**: Selecting a 10-minute service generates candidate slots at 10-minute increments (`09:00, 09:10, 09:20...`).
- **AC-002**: An existing booking from `09:15 to 09:45` causes the `09:00` slot for a 30-minute service to be marked `disabled`, with zero green visual indicators.
- **AC-003**: All 1,305+ existing tests pass, plus new tests covering dynamic rastering and disabled accommodation classification.
