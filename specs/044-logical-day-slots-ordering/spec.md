# Feature Specification: Logical Day Chronological Ordering for Appointment Slots, Multi-Period Working Windows, and Roster Views

**Feature ID**: 044  
**Feature Branch**: `044-logical-day-slots-ordering`  
**Status**: In Planning  
**Target Surfaces**:
- `src/modules/appointments/domain/`:
  - `slot-generator.ts`: Chronological slot generation, sorting across multi-window schedules, and period affiliation tagging.
  - `schedule-formatter.ts`: Logical day-ordered working windows formatting with distinct period labels.
- `src/modules/appointments/infrastructure/`:
  - `schedule.repo.ts`: Chronological sorting and normalization of `workingWindows` (`getPractitionerDaySchedule`).
- `src/components/admin/`:
  - `ReceptionSlotGrid.tsx`: Chronological day sectioning (Night/Dawn <07:00, Morning 07:00–13:00, Evening ≥13:00) and elimination of midday-to-dawn time jumps.
- `src/app/admin/staff/roster/views/`:
  - `RosterCalendarView.tsx`: Multi-period chronological rendering in Today Timeline (Mode 2), Day View, Month View, and Operating Directory (Mode 3).
- `src/components/admin/roster/`:
  - `DefineScheduleModal.tsx`: Proper primary shift bound resolution and midnight `00:00`/`24:00` normalization.
- `src/modules/roster/domain/`:
  - `schedule-validator.ts`: Handling midnight `00:00` as end-of-day (1440 min) without false negative errors.

---

## 1. Overview & Problem Statement

### 1.1 Root Cause Analysis
During clinic operation, practitioners frequently work split shifts spanning early morning/dawn hours and standard daytime/evening hours. For example:
- **Period A (Day & Evening)**: `09:00 AM - 11:59 PM` (with prayer/lunch break `02:00 PM - 02:30 PM`)
- **Period B (Early Morning / Night Duty)**: `01:00 AM - 05:00 AM`

When viewing available appointment slots for a selected day (e.g. `09/11/2026`), users encountered a critical visual and logical disorder in `ReceptionSlotGrid.tsx`:
1. **Midday-to-Dawn Jump**:
   - `generateAvailableSlots` generated slots for Window 1 (`09:00 - 23:59`) followed by Window 2 (`01:00 - 05:00`).
   - `ReceptionSlotGrid.tsx` partitioned all slots using a blunt condition: `morningSlots = slots.filter(s => s.startTime < '13:00')`.
   - Because `01:00 AM` through `04:45 AM` are numerically `< '13:00'`, they were appended to the end of `morningSlots` immediately after `12:45 PM`!
   - Staff saw: `9:00 ص -> 12:45 م -> 1:00 ص -> 4:45 ص` in the morning section!
2. **Calendar Day Chronological Reality**:
   - On any given calendar date (00:00:00 to 23:59:59), the dawn/night hours (`01:00 AM - 05:00 AM`) occur chronologically **at the start of the date**, followed by daytime hours (`09:00 AM - 11:59 PM`).
   - Grouping dawn slots under "Morning Slots (Before 1:00 PM)" alongside 9:00 AM without chronological ordering or distinct period sectioning created deep confusion for receptionists and patients booking appointments.
3. **Roster Views 24-Hour Collapse**:
   - In `DefineScheduleModal.tsx`, overall day `fromTime` and `toTime` were computed by taking `min(periods.fromTime)` and `max(periods.toTime)`. Because `"01:00" < "09:00"`, the day bounds became `01:00 ص - 11:59 م` (a 23-hour continuous bar).
   - In `RosterCalendarView.tsx` (Mode 2 Today Timeline and Day View), this distorted the doctor's schedule into a single continuous full-day bar instead of distinct shifts.

---

## 2. User Scenarios & Acceptance Criteria

### User Story 1 — Strict Chronological Day Ordering in Appointment Grid (Priority: P1)
As a receptionist booking an appointment, when I select a date for a practitioner with split or overnight shifts (e.g., `01:00 - 05:00` and `09:00 - 23:59`), all slots must be presented in strict logical chronological order from morning to night without any sudden backwards time jumps.

**Acceptance Criteria**:
- `slots` returned by `getAvailableSlotsAction` are ordered strictly ascending by chronological day time (`01:00 ص, 01:15 ص, ..., 04:45 ص, 09:00 ص, 09:15 ص, ..., 11:45 م`).
- Slots never jump backwards in time (e.g. `12:45 م` followed by `01:00 ص` is strictly impossible).
- Dawn/Night hours (`< 07:00`) have their own clearly labeled section:
  - **فترة الدوام الليلي / الفجر (قبل 7:00 ص)**: containing slots from `01:00 AM` to `05:00 AM`.
  - **الفترة الصباحية (7:00 ص - 1:00 م)**: containing daytime morning slots (`09:00 AM - 12:45 PM`).
  - **الفترة المسائية (بعد 1:00 م)**: containing afternoon/evening slots (`01:00 PM - 11:45 PM`).
- If no dawn slots exist for a doctor (standard daytime schedule), the night/dawn section is automatically hidden.

### User Story 2 — Logical Day-Ordered Schedule Summary (Priority: P1)
As a receptionist or patient, when I view the practitioner's working schedule badge at the top of the booking grid, it must show the shifts in logical chronological sequence for the day.

**Acceptance Criteria**:
- Schedule summary displays: `01:00 ص - 05:00 ص | 09:00 ص - 11:59 م` (dawn shift first, followed by daytime/evening shift).
- Working periods with names display: `وردية ليلية: 01:00 ص - 05:00 ص | دوام العيادة: 09:00 ص - 11:59 م`.

### User Story 3 — Clear Multi-Shift Timeline & Day Cards in Roster (Priority: P1)
As a clinic administrator reviewing the staff roster, when viewing a doctor with split shifts, each period must be rendered as a distinct shift pill with its breaks, rather than collapsing into a misleading 23-hour continuous bar.

**Acceptance Criteria**:
- Mode 2 (Today Timeline) renders each period distinctly:
  - `فترة 1 (أو ليلية): 01:00 ص - 05:00 ص`
  - `فترة 2 (أو رئيسية): 09:00 ص - 11:59 م (استراحة: 02:00 م - 02:30 م)`
- Day View renders each period in chronological sequence with breaks clearly associated with their respective period.
- Month View shows chronological hour ranges (e.g., `01-05 | 09-23`).

---

## 3. Boundary & Non-Functional Requirements
- **No Breaking Changes**: Standard single-period schedules (e.g., 09:00–17:00) must render seamlessly with zero regressions.
- **Strict Typing**: Zero `any`. All period indexes and time strings strictly validated.
- **Fail Loud**: Errors in time parsing or invalid intervals must throw immediately and visibly.
