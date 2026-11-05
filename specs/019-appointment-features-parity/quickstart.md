# Quickstart & Verification Guide: Appointment Parity Features

**Feature**: `019-appointment-features-parity`
**Status**: Ready

---

## 1. Scenario Verification Scenarios

### Scenario 1: Slot Conflict Detection & Popover Hover
1. Navigate to `/admin/appointments?tab=booking`.
2. Select practitioner `dr-mahmoud-mostafa` and date `2026-11-05` (or a test date).
3. Ensure an appointment is booked for 30 minutes at `09:15` (`09:15 - 09:45`).
4. Select a 30-minute consultation service.
5. Inspect the slot grid:
   - Verify the `09:00` slot is rendered with warning / disabled styling.
   - Hover over `09:00`: A floating popover must appear showing:
     - Conflicting Range: `09:15 - 09:45`
     - Conflicting Patient name and code
     - Service name
     - Clear reason in Arabic: `"لا يتسع لحجز 30 دقيقة: 15 دقيقة مشغولة بالفعل (09:15 - 09:30)"`.
6. Inspect `09:15`:
   - Rendered as `reserved` (fully booked).
   - Hover shows full booking conflict details.

### Scenario 2: Partial Reservation Gradient & Accommodating Slot
1. On the same schedule, change the selected service to a **15-minute quick follow-up** (`durationMinutes = 15`).
2. Inspect the `09:00` slot:
   - Since `09:00 - 09:15` is 15 minutes and the 09:15 appointment has not yet started, verify that `canAccommodate` is now `true`.
   - The slot is now **clickable**!
   - Hover popover states: `"متاح لهذا الحجز: يتوفر 15 دقيقة قبل موعد 09:15"`.

### Scenario 3: Day Status Capacity Badges
1. Call `getPractitionerDayStatusAction('dr-mahmoud-mostafa', '2026-11-01', '2026-11-30')`.
2. Verify returned days contain `freeMinutes`, `reservedMinutes`, and capacity status (`available`, `partially_reserved`, `fully_reserved`).
3. Verify date picker displays colored dot indicators and hover breakdown.

### Scenario 4: Calendar View
1. In `/admin/appointments`, click the view toggle to switch to `التقويم الشهري / الأسبوعي` (Calendar View).
2. Verify all appointments for the month are rendered in day slots with doctor color coding.
3. Clicking an appointment block opens the quick detail drawer.

---

## 2. Automated Test Commands

```bash
# Run unit tests for slot generator conflict math and day status
pnpm test test/modules/appointments/slot-generator-conflicts.test.ts

# Run type check and lint
pnpm type-check
pnpm lint

# Run full build check
pnpm build
```
