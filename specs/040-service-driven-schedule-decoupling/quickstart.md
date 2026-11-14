# Quickstart: Service-Driven Schedule Decoupling & Legacy Cleanup (Feature 040)

## Overview
This quickstart documents manual and automated verification scenarios to confirm:
1. The legacy `slotDurationMinutes` dropdown (`15 د`, `30 د`) is completely removed from the Roster shift editor.
2. Misleading `جلسات كشف X د` labels and badges are eliminated from Roster views.
3. Dead legacy files (`src/modules/appointments/booking.ts`, `src/modules/appointments/slots.ts`) are purged.
4. Slot generation strictly conforms to the selected service duration without interference.

---

## Runnable Verification Scenarios

### Scenario 1: Verify `DefineScheduleModal` UI in Browser
1. Open the Nutrishift Portal at `http://localhost:3001/admin/staff/roster`.
2. Locate Dr. Mahmoud Mostafa (admin/doctor) or any clinical practitioner.
3. Click "تعديل جدول الدوام" (Edit Schedule).
4. **Expected Outcome**:
   - For every working period, only `من [09:00 AM] إلى [05:00 PM]` and `+ إضافة استراحة` are rendered.
   - **No Clock icon** and **no `15 د / 30 د` dropdown** appear.

---

### Scenario 2: Verify `ViewScheduleModal` Badges in Browser
1. In the Roster Operating Directory, click on Dr. Mahmoud Mostafa's card to view schedule details.
2. **Expected Outcome**:
   - Each shift period displays the period title and time range.
   - **No purple duration badge** (e.g. `15د` or `30د`) appears next to the period title.

---

### Scenario 3: Verify Roster Operating Directory & Today Duty Labels
1. In `http://localhost:3001/admin/staff/roster`:
   - Switch to "مواعيد اليوم" (Today mode):
     - Doctor duty label must read `دوام العيادة والكشف` (not `جلسات كشف 15 د`).
   - Switch to "دليل الجداول التشغيلية" (Directory mode):
     - Doctor card summary must read `دوام العيادة والكشف • [الساعات]` (not `جلسات كشف 15 د • ...`).
     - Day preview badges must read clean working hours (not `جلسات كشف 15 دقيقة`).

---

### Scenario 4: Automated Test & Quality Gate
Run the standard verification gate from the terminal:

```bash
pnpm lint && pnpm type-check && pnpm test && pnpm build
```

**Expected Outcome**:
- `pnpm lint`: Zero errors, zero warnings.
- `pnpm type-check`: TypeScript compilation succeeds with exit code 0.
- `pnpm test`: All test suites pass (including updated `test/appointment-slots.test.ts`).
- `pnpm build`: Next.js production build succeeds for all 62 routes.
