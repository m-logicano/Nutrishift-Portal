# Quickstart Validation Guide: Unified Staff & Doctor Scheduling, Breaks, Leaves, Delay Permissions & Holidays

**Feature ID**: 028  
**Feature Branch**: `028-staff-doctor-schedule-leaves-holidays`  
**Date**: 2026-11-06  

---

## Prerequisites
1. Redis service active on `localhost:6379`.
2. ERPNext REST API credentials configured in `.env` (`ERPNEXT_URL`, `ERPNEXT_API_KEY`, `ERPNEXT_API_SECRET`).
3. Running test environment: `pnpm test`.

---

## Validation Scenario 1: Auto-Seeding Official Egyptian Holidays 2026
**Goal**: Verify that the system seeds official Egyptian national and religious holidays for 2026 into ERPNext with zero manual entry.

### Execution Command
```bash
pnpm vitest run test/modules/roster/holiday-seeder.test.ts
```

### Expected Outcome
1. `seedDefaultOfficialHolidays(2026, 'Friday')` creates or updates ERPNext `Holiday List` with 14+ official holidays (Eid al-Fitr, Eid al-Adha, 6th of October, Coptic Christmas, Sham El-Nessim, etc.).
2. Calling `isHolidayForStaff('EMP-0001', '2026-01-07')` returns `{ isHoliday: true, holidayName: 'عيد الميلاد المجيد' }`.
3. Generating slots on `2026-01-07` returns 0 available slots and flags day status as `holiday`.

---

## Validation Scenario 2: Doctor Dedicated Break Time Suppression
**Goal**: Verify that a doctor break (e.g., 14:00–15:00 daily lunch & prayer) suppresses overlapping slots while keeping 13:30–14:00 and 15:00–15:30 slots available.

### Execution Command
```bash
pnpm vitest run test/modules/roster/doctor-break-suppression.test.ts
```

### Expected Outcome
1. Add break: `saveDoctorBreak('HPRAC-0001', { breakFrom: '14:00', breakTo: '15:00', everyDay: true, reason: 'غداء وصلاة' })`.
2. Call `generateAvailableSlots`:
   - Slot `13:30–14:00`: `isAvailable: true`, `status: 'free'`.
   - Slot `14:00–14:30`: `isAvailable: false`, `status: 'break'`, `canAccommodateReason: 'فترة استراحة الطبيب'`.
   - Slot `14:30–15:00`: `isAvailable: false`, `status: 'break'`, `canAccommodateReason: 'فترة استراحة الطبيب'`.
   - Slot `15:00–15:30`: `isAvailable: true`, `status: 'free'`.

---

## Validation Scenario 3: Leave Application Approval & Booking Collision Detection
**Goal**: Verify that requesting leave on a day with existing booked appointments triggers collision detection, and approving the leave blocks the entire day's booking slots.

### Execution Command
```bash
pnpm vitest run test/modules/roster/leave-collision-blocker.test.ts
```

### Expected Outcome
1. Pre-condition: Doctor has 2 appointments on `2026-11-18`.
2. `checkLeaveCollisions('HPRAC-0001', '2026-11-18', '2026-11-18')` returns `{ hasCollisions: true, collisionCount: 2 }`.
3. Leave request is submitted with `collisionCount: 2`.
4. Admin approves the leave application via `reviewLeaveApplication(id, 'approve', adminId)`.
5. `calculateDayStatusSummaries` for `2026-11-18` returns `status: 'on_leave'`.
6. Subsequent `getAvailableSlots` returns empty array and blocks public booking with explanation "الطبيب في إجازة معتمدة".

---

## Validation Scenario 4: Permission of Delay (إذن تأخير) & Queue Pacing
**Goal**: Verify that an approved delay permission (10:00 scheduled start ➔ 11:15 arrival) delays slot availability and adjusts queue telemetry.

### Execution Command
```bash
pnpm vitest run test/modules/roster/delay-permission-telemetry.test.ts
```

### Expected Outcome
1. Submit delay permission: `date: '2026-11-10'`, `type: 'late_entry'`, `expectedTime: '11:15'`, `delayMinutes: 75`.
2. Admin approves permission.
3. For slots on `2026-11-10`:
   - Slots between `10:00` and `11:15` are marked `status: 'delayed_start'`.
   - Slots starting at `11:15` onwards remain bookable.
4. `DoctorDutyTelemetryCard` displays an amber badge: `"إذن تأخير معتمد حتى 11:15 ص"` without triggering unexcused absence alerts.

---

## Validation Scenario 5: Bulk Holiday List Assignment
**Goal**: Verify that an administrator can bulk-assign a customized Holiday List to an entire department or role cohort.

### Execution Command
```bash
pnpm vitest run test/modules/roster/bulk-holiday-assignment.test.ts
```

### Expected Outcome
1. Admin calls `bulkApplyHolidays({ holidayListId: 'Holiday-Doctors-2026', targetType: 'role', targetValue: 'dietitian' })`.
2. All employees with role `dietitian` receive `holiday_list = 'Holiday-Doctors-2026'` in ERPNext.
3. Affected employee cache entries are invalidated immediately.

---

## Validation Scenario 6: Defining & Viewing Working Schedules
**Goal**: Verify that an admin or practitioner can define weekly working days, start/end hours, and consultation slot duration, and inspect the complete weekly timetable.

### Execution Command
```bash
pnpm vitest run test/modules/roster/staff-schedule-config.test.ts
```

### Expected Outcome
1. Admin opens `DefineScheduleModal` for a doctor and saves:
   - Saturday through Thursday: 09:00 to 17:00, slot duration: 30 minutes.
   - Friday: Marked as Day Off (عطلة أسبوعية).
2. Server action `saveStaffScheduleAction` updates Redis cache and practitioner schedule records.
3. Opening `ViewScheduleModal` displays all 7 days with active emerald badges for Sat–Thu (09:00–17:00) and muted badge for Friday.

---

## Validation Scenario 7: Interactive Multi-User Calendar & Holistic Running Instance
**Goal**: Verify that the clinic roster calendar displays daily working schedules, off days, official holidays, leaves, and live today status across all staff.

### Expected Outcome
1. Navigate to `/admin/staff/roster` in browser.
2. The Top Tab Navigation is strictly right-aligned with `dir="rtl"`.
3. "التقويم العام وجدول الدوام" displays the interactive calendar with month navigation and staff filters.
4. Toggling to "مواعيد العمل" shows the live operational running instance for today with KPI badges (On Duty Now, In Break, Delayed Start, On Leave, Day Off).

---

## Validation Scenario 8: Multi-Period Working Days with In-Period Breaks & ERPNext Mapping
**Goal**: Verify that adding multiple working periods per day (split shifts e.g. 09:00-13:00 and 17:00-21:00) with in-period breaks saves properly and maps to multiple rows in ERPNext `Practitioner Schedule` `time_slots`.

### Execution Command
```bash
pnpm vitest run test/modules/roster/staff-schedule-config.test.ts
```

### Expected Outcome
1. Open `DefineScheduleModal`.
2. Add Period 1: 09:00 - 13:00, with break 11:30 - 12:00.
3. Click "+ إضافة فترة دوام أخرى" and add Period 2: 17:00 - 21:00.
4. Save schedule: ERPNext adapter generates 2 `time_slots` child rows for that day.
5. In `slot-generator.ts`, slots between 09:00-11:30 and 12:00-13:00, and 17:00-21:00 are available; slots between 11:30-12:00 are tagged `status: 'break'`.

---

## Validation Scenario 9: Multi-Scale Calendar (Month, Week, Day) & Day Details Click
**Goal**: Verify switching between Month, Week, and Day views in "مخطط التقويم", filtering by role, and clicking any day card opens `RosterDayDetailsModal`.

### Expected Outcome
1. In "مخطط التقويم", switch view mode between "شهري", "أسبوعي", and "يومي".
2. In Week view: All 7 days show expanded columns with readable staff names (e.g. "د. محمود مصطفى" not truncated to "د").
3. Filter by role "الأطباء وأخصائيو التغذية": Only doctor cards appear in the calendar.
4. Click on any day cell (e.g. 7 نوفمبر): `RosterDayDetailsModal` opens displaying full roster breakdown and periods for that day.
5. In "مواعيد العمل" or "جداول التشغيل", typing in the search bar instantly filters staff by name or email.

---

## Validation Scenario 10: Shift & Break Consistency Validation & Containment
**Goal**: Verify that inverted shifts (`toTime <= fromTime`), overlapping periods, and out-of-bounds breaks are caught and rejected both in the UI and server action.

### Execution Command
```bash
pnpm vitest run test/modules/roster/schedule-consistency.test.ts
```

### Expected Outcome
1. Attempt to configure Period 1: `09:00` to `00:00` (or `12:00` to `05:00`).
   - UI highlights period with an inline warning badge: *"وقت الانتهاء يجب أن يكون بعد وقت البدء (تأكد من اختيار م/ص بشكل صحيح)"*.
   - Save button is disabled or triggers validation error.
2. Attempt to add a break `14:00 - 14:30` inside Period 1 (`09:00 - 13:00`):
   - UI highlights break with warning badge: *"تنبيه: وقت الاستراحة يقع خارج نطاق فترة العمل المحددة"*.
3. Adding a break automatically defaults to the period midpoint (e.g. `11:00 - 11:30` for `09:00 - 13:00`, or `19:00 - 19:30` for `17:00 - 21:00`).

---

## Validation Scenario 11: Universal 12-Hour Time Formatting Across Roster Surfaces
**Goal**: Verify that all time intervals across `ViewScheduleModal`, `DefineScheduleModal` input previews, `RosterCalendarView`, `RosterDayDetailsModal`, and `BreakTimeModal` display in 12-hour format with Arabic `ص` / `م` indicators.

### Expected Outcome
1. In `ViewScheduleModal`, periods display as `09:00 ص – 01:00 م` and `05:00 م – 09:00 م` (no raw `00:00` or `17:00`).
2. In `ViewScheduleModal`, breaks display as `01:00 م – 01:30 م`.
3. In `DefineScheduleModal`, each time input shows a live preview badge: `09:00 ص`, `01:00 م`.
4. In `RosterCalendarView`, Week and Day views show 12-hour formatted working blocks, and the timeline header displays `08:00 ص – 08:00 م`.
5. In `RosterDayDetailsModal`, staff working periods display in 12-hour format.
