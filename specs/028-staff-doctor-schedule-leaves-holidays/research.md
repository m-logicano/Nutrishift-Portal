# Phase 0 Research: Unified Staff & Doctor Scheduling, Break Times, Leaves, Delay Permissions, and Seeded Holidays Roster

**Feature ID**: 028  
**Date**: 2026-11-06  
**Status**: Completed  

---

## Decision 1: Dual-Core Roster with Unified Bridge Service

### Decision
Implement a single domain service `RosterAvailabilityService` that orchestrates both HR staff presence and Clinical Doctor availability.

### Rationale
In healthcare, administrative staff (receptionists, nurses, accountants) follow continuous shifts (e.g. 8 hours) focused on attendance, delay tracking, and payroll. In contrast, clinical doctors (dietitians, consultants) operate on slot-based appointment schedules, working windows, and break intervals. However, both share holidays, leaves, and delay permissions.
A single orchestrator guarantees that when a doctor has an approved Leave Application or Holiday in ERPNext HR, the Clinical Appointment Slot Generator (`slot-generator.ts`) and Day Capacity Calculator (`day-status-calculator.ts`) immediately block those dates and slots without requiring double-entry.

### Alternatives Considered
1. *Two separate unrelated modules (HR Shifts vs Doctor Schedules)*: Evaluated and rejected because it leads to data desynchronization (e.g., HR approves a vacation, but reception books 12 patients because the clinic calendar was not updated).
2. *Overriding ERPNext core `Practitioner Schedule` to delete records on holidays*: Evaluated and rejected as a violation of Constitution Principle IV (Non-destructive external integration). Modifying static weekly templates for temporary leaves breaks recurring schedules.

---

## Decision 2: ERPNext HRMS DocType Mapping Strategy

### Decision
Map all HR and attendance primitives directly to ERPNext standard DocTypes via REST API:
- **Staff Shifts**: ERPNext `Shift Type` and `Shift Assignment`.
- **Holidays**: ERPNext `Holiday List` (with child table `holidays`).
- **Leaves**: ERPNext `Leave Type`, `Leave Allocation`, and `Leave Application`.
- **Delay Permissions**: ERPNext `Attendance Request` (reason: `Late Entry`, `Early Exit`, or `Permission of Delay`) + `Shift Type.late_entry_grace_period`.
- **Staff Identity Link**: `tabEmployee` field `user_id` / `email` linked to `tabHealthcare Practitioner.employee`.

### Rationale
ERPNext already possesses robust, audit-compliant HRMS logic for leave balance deductions, accruals, payroll slip generation, and attendance marking. By mapping to native ERPNext DocTypes, we preserve full compatibility with ERPNext payroll and reporting without reinventing HR accounting.

### Alternatives Considered
1. *Storing leaves and holidays only in local Redis/PostgreSQL*: Evaluated and rejected because ERPNext HR and Payroll would be completely blind to employee attendance, causing incorrect salary deductions.

---

## Decision 3: Doctor Break Modeling (Parity with mdiprove-local)

### Decision
Model Doctor Breaks using the proven domain schema from `mdiprove-local` (`DoctorBreak`):
- `breakFrom`: 'HH:mm'
- `breakTo`: 'HH:mm'
- `everyDay`: boolean (recurring daily break)
- `weeklyDays`: number[] (e.g. `[0, 1, 2, 3, 4]` for Sun-Thu)
- `date`: string | null (specific date override, e.g., '2026-11-15')
- `reason`: string (e.g., "غداء وصلاة", "جولة إكلينيكية", "استراحة إدارية")

### Rationale
In `mdiprove-local`, `DoctorBreak` gave doctors and clinic managers the flexibility to set recurring breaks (like daily lunch/prayer) as well as one-off breaks (e.g., doctor attending a 2-hour clinical seminar on a specific Wednesday) without altering the master `Practitioner Schedule`.
In Nutrishift-Portal, we integrate this cleanly into `generateAvailableSlots`: any slot intersecting `[breakFrom, breakTo]` is tagged as `status: 'break'` with Arabic label `فترة استراحة الطبيب`.

### Alternatives Considered
1. *Hacking `Practitioner Schedule` child `time_slots`*: Works for static recurring breaks, but fails completely for one-off/date-specific breaks (e.g. break only next Tuesday).

---

## Decision 4: Official Egyptian Public Holidays Pre-Seeder

### Decision
Embed a centralized configuration `EGYPT_OFFICIAL_HOLIDAYS_2026` in `src/config/roster.ts` with official Egyptian national and religious holidays. Provide an idempotent server action `seedDefaultOfficialHolidaysAction` that generates or updates the ERPNext `Holiday List` named `"الإجازات الرسمية - مصر 2026"`.

### Rationale
Clinic administrators should not have to manually research and type in all 14+ national Egyptian holidays (Coptic Christmas, Eid al-Fitr, Eid al-Adha, 6th of October, Sinai Liberation, Sham El-Nessim, Revolution Days, Islamic New Year, Prophet's Birthday). One-click seeding saves administrative time and eliminates human error.

### Alternatives Considered
1. *Calling a public third-party holiday API at runtime*: Evaluated and rejected due to network dependency, API rate limits, language/translation mismatch, and inability to adjust for Egyptian cabinet date-shifting decrees (e.g. moving midweek holidays to Thursday).

---

## Decision 5: Bulk Holiday Applicability Engine

### Decision
Support 3 tiers of holiday assignment:
1. **Tier 1: Global Clinic Default** (`Company.default_holiday_list` in ERPNext).
2. **Tier 2: Role / Department Group Template** (e.g., "طاقم الاستقبال", "الأطباء وأخصائيو التغذية", "طاقم التمريض").
3. **Tier 3: Individual Staff Overrides** (`Employee.holiday_list`).

The Portal admin view provides a Bulk Apply Drawer allowing the administrator to select a Holiday List and apply it to an entire role, department, or custom staff selection in one transactional operation.

### Rationale
Nutrishift staff have differing operational duties. Receptionists and nurses may rotate weekend coverage and operate on certain public holidays with compensatory time off, whereas outpatient nutritionists strictly observe national holidays. Tiered applicability supports these real-world healthcare operational dynamics.

---

## Decision 6: High-Performance Caching & Invalidation

### Decision
Cache resolved monthly staff and doctor roster calendars in Redis (`roster:${targetId}:${yearMonth}`) with TTL of 1 hour, protected by server action cache tags (`roster-leaves`, `roster-holidays`, `roster-breaks`, `roster-schedule`). Invalidate tags instantly upon create, update, or delete actions.

### Rationale
Checking availability for public booking and reception queue boards requires calculating schedules in sub-10ms. Calling ERPNext REST API for every calendar month or slot query would add 200–500ms latency. Redis caching combined with Next.js tag invalidation gives instant UI responsiveness with zero stale data risk.

---

## Decision 7: Interactive Multi-User Roster Calendar & Running Instance View

### Decision
Enhance `RosterCalendarView.tsx` from static profile cards into a multi-mode interactive scheduling workspace:
1. **Interactive Calendar Grid (Month & Week views)**:
   - Filter by All Staff, Specific Staff, or Role cohort (Doctors, Reception, Nursing).
   - Day cells render scheduled shifts/hours, weekly off days, official national holidays, approved leaves, and delay badges.
2. **Holistic Running Instance (Today's Live Operational Clinic Board)**:
   - Real-time operational presence gauge: On Duty Now, On Break, Delayed Arrival, On Leave, Day Off.
   - Live Gantt/timeline strip (08:00 to 22:00) mapping everyone on shift today with break intervals and delay adjustments.
3. **Staff Schedule Cards Directory**:
   - Quick triggers to View Schedule, Define/Edit Working Hours, or Configure Breaks.

### Rationale
Clinic management needs to understand both the forward-looking calendar (who is working next week or on a specific holiday) and the running instance of today (who is currently on duty, who is taking lunch, who was excused for late arrival).

---

## Decision 8: Working Schedule Definition & Inspection Modals

### Decision
Implement two dedicated modals:
1. `DefineScheduleModal.tsx`: Allows configuring weekly working days (Sun-Sat), shift start and end times, and doctor appointment slot raster (15m, 20m, 30m, 45m, 60m).
2. `ViewScheduleModal.tsx`: Visual read-only inspection of a staff member's 7-day schedule, working hours, break windows, and assigned holiday list.

### Rationale
Staff and doctors currently have no mechanism in the portal UI to adjust or inspect their weekly work schedule. Providing these modals bridges the administrative user experience directly with ERPNext `Practitioner Schedule` and `Shift Assignment`.

---

## Decision 9: Strict RTL (Right-to-Left) Arabic Flow & Layout Alignment

### Decision
Ensure that all navigation tabs, headers, toolbar controls, action buttons, and modal dialogs strictly conform to RTL layout standards:
- Tabs list aligned to the right (`justify-start` in RTL flex) with appropriate icon ordering (icon to the right of Arabic text or leading in RTL flow).
- Date navigation arrows reversed for RTL (`ChevronRight` navigates forward in Arabic calendar flow, `ChevronLeft` backward).
- Proper flex-row order so tools appear aligned with clinic design language without awkward left-side clustering.

---

## Decision 10: ERPNext Multi-Period Time Slot Mapping (Split Shifts)

### Decision
Map multi-period daily schedules (e.g., Morning 09:00–13:00 and Evening 17:00–21:00) directly to multiple rows in ERPNext's `Practitioner Schedule` child table `time_slots`.
Each period translates to:
- `day_of_week`: e.g. `'Monday'`
- `from_time`: `period.fromTime` (e.g. `'09:00:00'`)
- `to_time`: `period.toTime` (e.g. `'13:00:00'`)
- `duration`: `period.slotDurationMinutes || 30`
- `maximum_appointments`: `1`

### Rationale
Healthcare clinics throughout the MENA region frequently operate on split-shift models (morning outpatient clinic and evening specialist clinic). ERPNext's `Practitioner Schedule` child table natively supports multiple rows with the same `day_of_week`. This avoids creating synthetic doctor profiles or hacking shift hours.

---

## Decision 11: In-Period Dedicated Breaks

### Decision
Allow breaks to be attached directly within a specific working period (e.g. 11:30–12:00 inside a 09:00–13:00 shift), rather than treating breaks as external downtime.
In-period breaks are persisted in the period configuration and checked during slot generation to suppress bookable slots while keeping the doctor's nominal shift intact for attendance and queue duty tracking.

### Rationale
A doctor taking a 30-minute prayer or lunch break is still on duty and in the clinic; treating the break as an interruption within the shift prevents corrupting the doctor's overall punctuality score or shift start/finish metrics.

---

## Decision 12: Multi-Scale Calendar Resolution (Month, Week, Day)

### Decision
Support 3 distinct time scales within `مخطط التقويم`:
1. **عرض شهري (Month view)**: High-level overview of the entire month showing day badges and aggregated staffing.
2. **عرض أسبوعي (Week view)**: 7 expanded columns displaying all scheduled staff with full names, period timings, and break icons.
3. **عرض يومي (Day view)**: Granular timeline from 08:00 to 22:00 displaying each staff member's exact working blocks and coverage gaps.
Clicking on any day card in Month or Week view opens `RosterDayDetailsModal` with full staff roster breakdown.

---

## Decision 13: Strict Interval Validation & In-Period Break Containment Engine

### Decision
Implement domain-level and UI-level validation preventing chronological inconsistencies:
1. **Period Validity**: `period.toTime` must be strictly after `period.fromTime`. Inverted intervals like `09:00 - 00:00` or `12:00 - 05:00` (which arise when users misselect AM instead of PM in browser time spinners) are rejected with clear user-facing alerts.
2. **Break Containment**: Every in-period break must satisfy `period.fromTime <= break.fromTime < break.toTime <= period.toTime`. Breaks scheduled outside their period (e.g. `14:00 - 14:30` inside `09:00 - 12:00`) are flagged with inline warnings and blocked from saving.
3. **Period Non-Overlap**: Successive periods on the same day cannot overlap.
4. **Smart Break Defaulting**: Clicking `+ إضافة استراحة` computes the default break window dynamically as the midpoint of that specific period, rather than a fixed hour.

### Rationale
A clinic's operating schedule directly powers patient booking slot availability and doctor queue telemetry. If inverted or out-of-bounds hours are saved, slot generation breaks or produces zero available appointments, leading to clinic disruption.

---

## Decision 14: Universal 12-Hour Time Presentation Standard (ص/م)

### Decision
Enforce 12-hour format with localized Arabic period indicators (`ص` and `م`) across all user-facing roster views (`ViewScheduleModal`, `DefineScheduleModal` input previews, `RosterCalendarView`, `RosterDayDetailsModal`, and `BreakTimeModal`) utilizing `src/lib/formatters/time.ts` (`formatTime12h`, `formatTimeRange12h`).

### Rationale
Healthcare staff and patients in Egypt and the MENA region expect intuitive 12-hour time notation with Arabic morning/evening markers (e.g., `09:00 ص – 01:00 م` and `05:00 م – 09:00 م`). Raw 24-hour times (especially `00:00` for midnight) create acute operational ambiguity and data-entry errors.
