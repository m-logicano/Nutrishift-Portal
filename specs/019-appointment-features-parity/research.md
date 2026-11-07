# Phase 0: Research & Technical Architecture Decisions

**Feature**: `019-appointment-features-parity`
**Status**: Completed (Aligned with `mdiprove-local` Parity)

---

## 1. Differentiating Confirmed vs Unconfirmed Appointments

### Context
In `mdiprove-local`, appointments are strictly divided into Confirmed (Status 1) and Pending (Status 0). This determines:
1. Slot coloring: Confirmed = Red (`#fce8e6` / `#c5221f`), Pending = Yellow (`#fef7e0` / `#ea8600`).
2. Slot status: If a slot is 100% occupied by pending appointments, its status is `'pending'`, allowing receptionists to see that the slot might open up if the pending booking is cancelled.
3. Conflict Popovers: Confirmed appointments display `✓ مؤكد` while unconfirmed bookings display `⏳ قيد التأكيد`.

### Decision
In `Nutrishift-Portal`, we map ERPNext `Patient Appointment` as follows:
- An appointment is considered **confirmed** if:
  - `custom_confirmation_status === 'Confirmed'` OR
  - Standard status is in `['Checked In', 'In Examination', 'Closed']` OR
  - `custom_payment_status === 'Paid'`.
- An appointment is considered **pending / unconfirmed** if:
  - `status === 'Scheduled'` or `'Open'` AND `custom_confirmation_status !== 'Confirmed'`.
- In `BookedInterval` and `SlotConflictItem`, include `isConfirmed: boolean`.
- In `generateAvailableSlots`:
  - When a slot is 100% occupied:
    - If all overlapping bookings are unconfirmed $\rightarrow$ `status = 'pending'`.
    - If at least one booking is confirmed $\rightarrow$ `status = 'reserved'`.
  - When partially occupied:
    - If any conflict is confirmed $\rightarrow$ `reservedColor = '#fce8e6'` (or `#fee2e2`).
    - If all conflicts are pending $\rightarrow$ `reservedColor = '#fef7e0'` (or `#fef3c7`).

---

## 2. Color Coding of Slots: Available, Reserved, Pending, Partially Reserved, and Disabled

### Context
The user observed that in `AppointmentBookingModal.tsx`, unavailable slots were all rendered in uniform grey (`bg-slate-900/20 text-slate-600 line-through`), and disabled slots were not visually differentiated between "fully booked", "pending hold", and "cannot fit appointment period".

### Decision
Adopt the exact 4-tier visual hierarchy from `time-slot-grid.css`:
1. **Available Slot**:
   - Light theme: `background: #e8f0fe; color: #1967d2; border: 1.5px solid #c2dbff;`
   - Dark theme: `bg-slate-900/60 text-slate-200 border-slate-800 hover:border-emerald-500/40 hover:text-emerald-300`
2. **Reserved Slot (Fully Booked Confirmed)**:
   - Light theme: `background: #fce8e6; color: #c5221f; border: 1.5px solid #f6c2be;`
   - Dark theme: `bg-rose-950/40 text-rose-400 border-rose-800/60`
   - Disabled for clicks, but interactive on hover with `SlotConflictPopover`.
3. **Pending Slot (Fully Booked Unconfirmed)**:
   - Light theme: `background: #fef7e0; color: #ea8600; border: 1.5px solid #fdd663;`
   - Dark theme: `bg-amber-950/40 text-amber-400 border-amber-800/60`
   - Interactive on hover with `SlotConflictPopover` explaining pending status.
4. **Partially Reserved Slot**:
   - `background: linear-gradient(to right, ${reservedColor} ${percentage}%, ${freeColor} ${percentage}%)`
   - Badge: `${reservedMinutes}m`.
   - If `canAccommodate === true`: Clickable with hover elevation.
   - If `canAccommodate === false`: `cursor: not-allowed; opacity: 0.7;`, BUT retains the split gradient and hover popover explaining why it cannot fit! It is NEVER rendered as a plain grey line-through button.

---

## 3. Explanatory Copy & Full Localization

### Context
Explanatory strings in conflict popovers, accommodation notices, and schedule banners must be centrally managed in `src/copy/appointments.ts` adhering to Constitution Principle II (No Hardcoded Strings).

### Decision
Structure `APPOINTMENTS_COPY` with:
- `slots.conflictsTitle`: "المواعيد المتعارضة في هذه الفترة:" / "Overlapping bookings in this slot range:"
- `slots.cannotAccommodateReason`: Formatted string with duration, occupied minutes, and conflict time range.
- `slots.canAccommodateReason`: Formatted string with available minutes.
- `slots.pendingNotice`: "هذا الوقت يحتوي على حجز قيد التأكيد ولم يكتمل بعد"
- `slots.scheduleInfo`: Day name, shift hours, and consultation duration.
- `slots.capacityCount`: Available slots count out of total slots.

---

## 4. Unifying Portal Modal (`AppointmentBookingModal.tsx`) & Reception Desk (`ReceptionSlotGrid.tsx`)

### Context
Previously, `ReceptionSlotGrid.tsx` and `AppointmentBookingModal.tsx` had diverged implementations. `AppointmentBookingModal.tsx` lacked the popover, gradient, minute badge, and schedule banner.

### Decision
Both components must share:
1. `SlotConflictPopover` wrapping each slot button.
2. The same CSS classes and linear gradient calculation.
3. The schedule banner and capacity counter header.
