# Quickstart: Dynamic Slot Rastering & Duration Accommodation Validation

## Scenario 1: Consecutive 10-Minute Appointment Booking (No Dead 15-Minute Gaps)
1. Open Quick Appointment Modal or Public Booking Page.
2. Select a 10-minute follow-up consultation (`duration = 10`).
3. Verify slots are generated at 10-minute intervals: `03:30`, `03:40`, `03:50`, `04:00`.
4. Book `03:30`.
5. Refresh slots: verify `03:40` remains available and can be booked immediately.

## Scenario 2: Slot Duration Deficit Classification (No Misleading Partial Green)
1. In a doctor's schedule, ensure a 15-minute appointment exists from `09:15` to `09:30`.
2. Select a 30-minute consultation (`duration = 30`).
3. Check slot `09:00` (which requires `09:00 – 09:30`):
   - Status must be `disabled` (unclickable).
   - Must NOT have a green two-tone gradient.
   - Must NOT display a `15د` badge suggesting partial availability.
   - Hover popover states: *"لا يتسع لحجز 30 دقيقة: 15 دقيقة مشغولة بالفعل بين 9:15 ص و 9:30 ص"*.

## Automated Test Command
```bash
pnpm vitest run test/modules/appointments/slot-generator-status.test.ts
```
All assertions for dynamic rastering and accommodation must pass.
