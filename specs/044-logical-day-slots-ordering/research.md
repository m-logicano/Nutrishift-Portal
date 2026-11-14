# Phase 0: Technical Research & Architectural Decisions

## Feature 044: Logical Day Chronological Ordering for Appointment Slots & Schedules

### Research Question 1: How should split / overnight shifts on a single calendar date be sorted and generated?
- **Context**: A doctor's daily schedule can encompass multiple working windows on a calendar day (e.g. `09:00 - 23:59` and `01:00 - 05:00`).
- **Findings**:
  - In a standard 24-hour calendar date (`00:00:00` to `23:59:59`), hours between `01:00` and `05:00` represent the early morning / dawn portion of that day.
  - Generating slots for `09:00 - 23:59` first and then `01:00 - 05:00` resulted in an unsorted slot array where `01:00` appeared after `23:45`.
  - Partitioning slots into `< '13:00'` caused `01:00 AM` to be appended immediately after `12:45 PM` in the morning section.
- **Decision**:
  1. `schedule.repo.ts` (`getPractitionerDaySchedule`) will sort all `WorkingWindow` items chronologically by `fromTime` before returning:
     ```typescript
     windows.sort((a, b) => a.fromTime.localeCompare(b.fromTime));
     ```
  2. `slot-generator.ts` will ensure that all returned slots are sorted strictly ascending by `startTime`.
  3. Every `AvailableSlot` carries an optional `periodIndex` and `periodName` for diagnostics and optional grouping.

### Research Question 2: How should `ReceptionSlotGrid.tsx` categorize slots across the 24-hour day?
- **Context**: The existing two-bucket split (`morningSlots < '13:00'` and `eveningSlots >= '13:00'`) failed to account for overnight/dawn shifts between `00:00` and `07:00`.
- **Findings**:
  - Medical appointment systems categorize slots into three standard clinical time-bands:
    - **Night / Dawn Shift (الفترة الليلية / المبكرة)**: `startTime < '07:00'`
    - **Morning Shift (الفترة الصباحية)**: `'07:00' <= startTime < '13:00'`
    - **Evening / Afternoon Shift (الفترة المسائية)**: `startTime >= '13:00'`
- **Decision**:
  - `ReceptionSlotGrid.tsx` will partition slots into `nightSlots`, `morningSlots`, and `eveningSlots`.
  - If a practitioner has no slots before `07:00`, `nightSlots` is empty and the night section is completely omitted (100% backward compatible for standard daytime schedules).
  - If a practitioner has night/dawn duty (e.g. `01:00 ص - 05:00 ص`), it renders at the top with clear Arabic copy:
    `الفترة الليلية / المبكرة (قبل 7:00 ص)`
    followed by the morning slots starting at `09:00 ص`, followed by evening slots starting at `01:00 م`.
  - This eliminates all backwards jumps, prevents slot confusion, and matches real-world medical reception practices.

### Research Question 3: How should Roster Views handle multi-period display?
- **Context**: In `RosterCalendarView.tsx`, the timeline for Mode 2 used a fake full-width bar stretching 100% of the row whenever `periods.length <= 1`, displaying `01:00 ص - 11:59 م` (23 hours straight).
- **Decision**:
  - When a day has defined periods, Mode 2 (Today Timeline) and Day View will iterate through all periods in chronological order and render distinct, clean pill cards showing exact hours (`01:00 ص - 05:00 ص`, `09:00 ص - 11:59 م`) and associated breaks.
  - The static 24-hour stretching bar is replaced with clean, truthful period badges.
