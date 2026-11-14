# Research: Service-Driven Schedule Decoupling & Legacy Duration Removal (Feature 040)

## Context & Objectives
In Features 028 and 029, the Nutrishift Portal architecture decoupled appointment booking and consultation durations from doctor working schedules. Consultation durations are now purely **Service-Driven**:
1. Service Catalog defines the baseline duration for each service (`duration_minutes`, e.g. 30m, 45m, 60m).
2. Clinic Defaults & Doctor Customizations allow doctors to override the duration for specific services (`service_overrides[service_id].custom_duration_minutes`).
3. The Roster Working Schedule solely defines:
   - Operating clinic attendance hours (`fromTime` to `toTime`).
   - In-shift break suppression windows (`breaks`).

This research resolves all technical details for removing the legacy `slotDurationMinutes` UI selector from the Roster editor, updating Roster view labels, and purging obsolete legacy files.

---

## Research Topics & Decisions

### Decision 1: Removal of `slotDurationMinutes` from `DefineScheduleModal.tsx`
- **What was chosen**: Completely remove the `{isDoctor && <div className="flex items-center gap-1.5 mr-2">...<select value={period.slotDurationMinutes || 30}>...</div>}` block and the `<Clock />` icon.
- **Rationale**:
  - The dropdown (`15 د`, `20 د`, `30 د`, `45 د`, `60 د`) caused genuine user confusion because clinic staff believed they were configuring appointment lengths per shift, when the booking engine actually calculates appointment lengths from the selected service catalog item.
  - Periods become simpler: `من [09:00 AM] إلى [05:00 PM]` with `[+ إضافة استراحة]`.
- **Alternatives considered**:
  - *Keep as disabled tooltip*: Rejected because it reinforces the false mental model that a shift period has a fixed appointment duration.
  - *Rename to "Default consultation step"*: Rejected because the service catalog already has default durations for every service and clinic-wide fallback is configured in `src/config/appointments.ts`.

### Decision 2: Roster UI Copy & Badge Modernization (`RosterCalendarView.tsx` & `ViewScheduleModal.tsx`)
- **What was chosen**:
  - In `ViewScheduleModal.tsx`: Remove `{isDoctor && p.slotDurationMinutes && <Badge>{p.slotDurationMinutes}د</Badge>}`.
  - In `RosterCalendarView.tsx`:
    - Mode 2 (Today Working Hours): Change `dutyLabel` from `جلسات كشف ${slotMinutes} د` to `دوام العيادة والكشف` (or the period's name e.g. `وردية صباحية`).
    - Mode 3 (Operating Schedules Directory): Change `detailLabel` from `جلسات كشف ${slotMinutes} د • ${scheduleSummary}` to `دوام العيادة والكشف • ${scheduleSummary}`.
    - Card day badges: Replace `جلسات كشف {dayConf?.slotDurationMinutes || 30} دقيقة` with clean working hours range `دوام كشف: ${formatTimeRange12h(...)}` or `دوام عمل`.
- **Rationale**:
  - Eliminates all remaining visual artifacts that suggest a fixed 15-minute or 30-minute appointment limit.
  - Accurately conveys that the doctor is on duty for clinical consultations during that shift.
- **Alternatives considered**:
  - *Display all service durations in the roster card*: Rejected because a doctor may provide 10+ services with different durations; the roster is an attendance view, not a pricing catalog.

### Decision 3: Purging Legacy Code in `src/modules/appointments/`
- **What was chosen**:
  - **`src/modules/appointments/booking.ts`**: Safely delete. It is 187 lines of unreferenced deprecated code whose functionality was entirely replaced by `book-appointment.action.ts` and `cancel-appointment.action.ts`.
  - **`src/modules/appointments/slots.ts`**: Safely delete. It is 190 lines of unreferenced deprecated code only imported by `test/appointment-slots.test.ts`.
  - **`test/appointment-slots.test.ts`**: Refactor test suite to test the active clean-architecture `src/modules/appointments/domain/slot-generator.ts` and `generateAvailableSlots` directly.
- **Rationale**:
  - Upholds Constitution Principle V (Clean Architecture) and prevents dead code accumulation.
  - Guarantees that there is only ONE slot generation engine and ONE booking engine in the repository.
- **Alternatives considered**:
  - *Leave deprecated files in place*: Rejected because keeping unmaintained legacy implementations alongside new domain modules leads to confusion during refactors and audits.

### Decision 4: Backward Compatibility for Existing Redis Cache Entries
- **What was chosen**:
  - In `src/modules/roster/domain/roster.types.ts`: Keep `slotDurationMinutes` in `WorkingPeriodSchema` and `DayWorkingConfigSchema` as `z.number().int().optional().default(30)`.
- **Rationale**:
  - Satisfies Constitution Principle VI (Boundary Validation) without requiring an invasive Redis key migration. Existing cached schedules in Redis can be deserialized without schema validation errors.
  - Newly saved schedules in `DefineScheduleModal` will cleanly populate `slotDurationMinutes: 30` automatically via default fallback without presenting any input to the user.

---

## Constitution Compliance Check

| Principle | Check | Status |
|---|---|---|
| **I. Fail Loud** | Any invalid time boundaries (e.g. `toTime <= fromTime`) continue to throw explicit validation errors and visual alerts. | ✅ PASS |
| **II. No Hardcoded Values** | All labels use centralized Arabic copy in `ROSTER_COPY_AR` or formatting helpers. | ✅ PASS |
| **III. Plan Before Act** | Design artifacts (`spec.md`, `research.md`, `plan.md`, `data-model.md`, `contracts/`, `quickstart.md`) created before code changes. | ✅ PASS |
| **IV. Non-Destructive External Integration** | ERPNext `Practitioner Schedule` `time_slots` remain completely compatible (they only store `day_of_week`, `from_time`, `to_time`). | ✅ PASS |
| **V. SOLID & Decoupling** | Pure separation between Roster attendance bounds and Service Catalog consultation durations. | ✅ PASS |
| **VI. Strict Type Safety** | Zero `any`. All schemas validated via Zod. | ✅ PASS |
| **VII. Quality Gate** | `pnpm lint && pnpm type-check && pnpm test && pnpm build` must pass with zero errors. | ✅ PASS |
