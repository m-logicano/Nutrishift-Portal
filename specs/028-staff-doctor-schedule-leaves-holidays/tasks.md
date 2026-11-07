# Tasks: Unified Staff & Doctor Scheduling, Break Times, Leaves, Delay Permissions, and Seeded Holidays Roster

**Input**: Design documents from `/specs/028-staff-doctor-schedule-leaves-holidays/`  
**Prerequisites**: [plan.md](file:///c:/wamp64/www/Nutrishift-Portal/specs/028-staff-doctor-schedule-leaves-holidays/plan.md), [spec.md](file:///c:/wamp64/www/Nutrishift-Portal/specs/028-staff-doctor-schedule-leaves-holidays/spec.md), [research.md](file:///c:/wamp64/www/Nutrishift-Portal/specs/028-staff-doctor-schedule-leaves-holidays/research.md), [data-model.md](file:///c:/wamp64/www/Nutrishift-Portal/specs/028-staff-doctor-schedule-leaves-holidays/data-model.md), [contracts/](file:///c:/wamp64/www/Nutrishift-Portal/specs/028-staff-doctor-schedule-leaves-holidays/contracts/)  

## Format: `- [ ] [ID] [P?] [Story?] Description with file path`
- **[P]**: Can run in parallel (independent files, no incomplete dependencies)
- **[Story]**: User story identifier ([US1], [US2], [US3], [US4], [US5])
- All paths are exact file paths within the workspace

---

## Phase 1: Setup (Shared Infrastructure & Configuration)

**Purpose**: Centralize domain constants, Egyptian official holidays catalog, and bilingual localization dictionaries.

- [x] T001 [P] Create roster configuration in `src/config/roster.ts` with `EGYPT_OFFICIAL_HOLIDAYS_2026` (14+ national dates), `DEFAULT_LATE_GRACE_MINUTES: 15`, `DEFAULT_BREAK_DURATION_MINUTES: 30`, and `LEAVE_POLICY_LIMITS`
- [x] T002 [P] Create Arabic localization dictionary in `src/copy/roster.ar.ts` with labels for breaks, leave types, delay permission statuses, holiday seeder toasts, and collision warnings
- [x] T003 [P] Create English localization dictionary in `src/copy/roster.en.ts` mirroring Arabic dictionary keys
- [x] T004 Define domain TypeScript interfaces and Zod schemas in `src/modules/roster/domain/roster.types.ts` for `DoctorBreak`, `HolidayList`, `HolidayItem`, `LeaveApplication`, `LeaveType`, and `DelayPermission`

---

## Phase 2: Foundational (Blocking Prerequisites)

**Purpose**: Core infrastructure, ERPNext REST client extensions, and Redis caching repository that all user stories depend on.

- [x] T005 Implement ERPNext REST adapter methods for HRMS DocTypes (`Holiday List`, `Leave Type`, `Leave Application`, `Shift Type`, `Shift Assignment`, `Attendance Request`) in `src/modules/roster/infrastructure/erpnext-roster.adapter.ts`
- [x] T006 Implement Redis roster cache repository with cache key pattern `roster:practitioner:${id}:${yearMonth}` and TTL 3600s in `src/modules/roster/infrastructure/roster-cache.repo.ts`
- [x] T007 Implement unified availability orchestrator `RosterAvailabilityService` in `src/modules/roster/application/roster-availability.service.ts` fulfilling contract `specs/028-staff-doctor-schedule-leaves-holidays/contracts/roster-service.contract.ts`

**Checkpoint**: Foundation ready - user stories can now be implemented independently.

---

## Phase 3: User Story 1 - Doctor Break Times & Slot Suppression (Priority: P1) 🎯 MVP

**Goal**: Enable doctors and clinic managers to define recurring or date-specific break intervals (lunch, prayer, rounds) and ensure the appointment slot generator (`slot-generator.ts`) automatically clips and suppresses overlapping slots.

**Independent Test**: Add a break `14:00-15:00` for a practitioner; verify `generateAvailableSlots` marks `14:00-14:30` and `14:30-15:00` as `status: 'break'` while `13:30` and `15:00` remain open.

### Tests for User Story 1
- [x] T008 [P] [US1] Create unit test in `test/modules/roster/doctor-break-suppression.test.ts` verifying break interval overlap math, recurring daily breaks, and slot status tagging

### Implementation for User Story 1
- [x] T009 [P] [US1] Implement pure break overlap calculator in `src/modules/roster/domain/break-calculator.ts` with `hasBreakCollision(slotStart, slotEnd, breaks: DoctorBreak[]): { hasBreak: boolean; reason?: string }`
- [x] T010 [US1] Integrate `DoctorBreak[]` checking into `generateAvailableSlots` in `src/modules/appointments/domain/slot-generator.ts`, tagging matching slots with `status: 'break'` and `canAccommodateReason: 'فترة استراحة الطبيب'`
- [x] T011 [US1] Implement server actions in `src/modules/roster/application/doctor-break.action.ts` (`saveDoctorBreakAction`, `deleteDoctorBreakAction`, `getDoctorBreaksAction`) with cache invalidation
- [x] T012 [US1] Build doctor break management modal in `src/components/admin/roster/BreakTimeModal.tsx` allowing doctors and admins to select time range, recurring days, and break reason

**Checkpoint**: User Story 1 functional and independently testable.

---

## Phase 4: User Story 2 - Seeded Official Holidays & Holiday Lists (Priority: P1) 🎯 MVP

**Goal**: Provide 1-click seeding of Egyptian official holidays for 2026/2027 into ERPNext `Holiday List`, support custom clinic holidays, and block appointment slots and day capacity on holidays.

**Independent Test**: Run seeder action; verify `isHolidayForStaff` returns true on `2026-01-07` (Coptic Christmas) and `day-status-calculator.ts` outputs `status: 'holiday'`.

### Tests for User Story 2
- [x] T013 [P] [US2] Create integration test in `test/modules/roster/holiday-seeder.test.ts` verifying idempotent seeding of 2026 Egyptian national holidays and slot generator day closure

### Implementation for User Story 2
- [x] T014 [P] [US2] Implement holiday resolver in `src/modules/roster/domain/holiday-resolver.ts` to check if a given date is an official holiday or weekly off for an employee
- [x] T015 [US2] Implement server actions in `src/modules/roster/application/holiday.action.ts` (`seedDefaultOfficialHolidaysAction`, `getHolidayListsAction`, `addCustomHolidayAction`) fulfilling `specs/028-staff-doctor-schedule-leaves-holidays/contracts/holiday-service.contract.ts`
- [x] T016 [US2] Enhance `day-status-calculator.ts` in `src/modules/appointments/domain/day-status-calculator.ts` to check `isHolidayForDate` and return `status: 'holiday'` with zero clinic capacity
- [x] T017 [US2] Build Holiday Lists manager view in `src/app/admin/settings/holidays/page.tsx` and `src/components/admin/roster/HolidayListsView.tsx` with "استيراد الإجازات الرسمية (مصر 2026)" button

**Checkpoint**: User Stories 1 and 2 functional and independently testable.

---

## Phase 5: User Story 3 - Leaves Management & Booking Collision Triage (Priority: P2)

**Goal**: Full lifecycle for Leave Types and Leave Applications (Annual, Sick, Casual, Unpaid) with pre-submission collision checking against booked appointments and automated triage queue.

**Independent Test**: Attempt leave on a date with 2 booked appointments; verify collision alert shows patient details, and approving leave marks day as `on_leave` and adds appointments to triage.

### Tests for User Story 3
- [x] T018 [P] [US3] Create integration test in `test/modules/roster/leave-collision-blocker.test.ts` verifying collision count detection, leave approval workflow, and day status transition to `on_leave`

### Implementation for User Story 3
- [x] T019 [P] [US3] Implement leave collision detector in `src/modules/roster/domain/leave-collision.ts` querying booked appointments in range `[fromDate, toDate]`
- [x] T020 [US3] Implement server actions in `src/modules/roster/application/leave.action.ts` (`checkLeaveCollisionsAction`, `submitLeaveRequestAction`, `reviewLeaveApplicationAction`, `listLeaveApplicationsAction`) fulfilling `specs/028-staff-doctor-schedule-leaves-holidays/contracts/leave-service.contract.ts`
- [x] T021 [US3] Update `calculateDayStatusSummaries` in `src/modules/appointments/domain/day-status-calculator.ts` to flag days covered by approved leaves as `status: 'on_leave'`
- [x] T022 [US3] Build leave request submission modal with collision warning in `src/components/admin/roster/LeaveRequestModal.tsx`
- [x] T023 [US3] Build leaves review and approval ledger in `src/app/admin/staff/roster/views/LeavesApprovalView.tsx`

**Checkpoint**: User Stories 1, 2, and 3 functional and integrated.

---

## Phase 6: User Story 4 - Permission of Delay (إذن تأخير) & Queue Pacing (Priority: P2)

**Goal**: Provide formal delay permission requests (إذن تأخير وانصراف مبكر) with automatic 15-minute grace period, admin approval, and live queue telemetry adjustment (`016`).

**Independent Test**: Submit delay permission for 11:15 arrival (shift starts 10:00); verify approval shifts queue telemetry start to 11:15 and tags earlier slots as `delayed_start`.

### Tests for User Story 4
- [x] T024 [P] [US4] Create integration test in `test/modules/roster/delay-permission-telemetry.test.ts` verifying delay permission submission, approval, slot status `delayed_start`, and telemetry offset

### Implementation for User Story 4
- [x] T025 [P] [US4] Implement delay permission server actions in `src/modules/roster/application/delay-permission.action.ts` (`requestDelayPermissionAction`, `reviewDelayPermissionAction`, `getStaffDelayPermissionAction`) fulfilling `specs/028-staff-doctor-schedule-leaves-holidays/contracts/delay-permission.contract.ts`
- [x] T026 [US4] Update `DoctorShiftTelemetry` in `src/modules/appointments/domain/doctor-shift-telemetry.ts` and `doctor-duty-calculator.ts` to consume approved delay permission and display badge `"إذن تأخير معتمد حتى ${time}"`
- [x] T027 [US4] Build delay permission request modal in `src/components/admin/roster/DelayPermissionModal.tsx`
- [x] T028 [US4] Build delay permissions review ledger in `src/app/admin/staff/roster/views/DelayPermissionsView.tsx`

**Checkpoint**: User Stories 1, 2, 3, and 4 functional.

---

## Phase 7: User Story 5 - Staff Work Shifts & Bulk Holiday Applicability (Priority: P3)

**Goal**: Manage continuous work shifts for non-doctor staff (receptionists, nurses, cashiers) and enable administrators to bulk assign Holiday Lists to employee roles or departments.

**Independent Test**: Bulk assign "Holiday-Doctors-2026" to role `dietitian`; verify ERPNext `Employee.holiday_list` updates across all dietitian staff and cache invalidates.

### Tests for User Story 5
- [x] T029 [P] [US5] Create integration test in `test/modules/roster/bulk-holiday-assignment.test.ts` verifying bulk assignment of holiday lists to role cohorts in ERPNext adapter

### Implementation for User Story 5
- [x] T030 [P] [US5] Implement staff shifts server actions in `src/modules/roster/application/staff-shift.action.ts` (`listStaffShiftsAction`, `assignStaffShiftAction`) mapping to ERPNext `Shift Type` and `Shift Assignment`
- [x] T031 [US5] Implement bulk holiday assignment action in `src/modules/roster/application/bulk-holiday.action.ts` fulfilling contract `specs/028-staff-doctor-schedule-leaves-holidays/contracts/holiday-service.contract.ts`
- [x] T032 [US5] Build bulk holiday assignment modal in `src/components/admin/roster/BulkHolidayAssignModal.tsx` allowing multi-select by role, department, or individual staff
- [x] T033 [US5] Build comprehensive clinic staff & doctor roster page in `src/app/admin/staff/roster/page.tsx` with calendar view tabs (`RosterCalendarView.tsx`, `LeavesApprovalView.tsx`, `DelayPermissionsView.tsx`)

**Checkpoint**: All user stories fully functional and integrated.

---

## Phase 8: Polish & Cross-Cutting Concerns

**Purpose**: Quality gate verification, documentation, and performance tuning.

- [x] T034 [P] Update navigation in `src/components/admin/AdminSidebar.tsx` and `src/components/admin/settings/SettingsNavTabs.tsx` to link to Roster (`/admin/staff/roster`) and Holiday Settings (`/admin/settings/holidays`)
- [x] T035 [P] Run quickstart test scenarios documented in `specs/028-staff-doctor-schedule-leaves-holidays/quickstart.md`
- [x] T036 Execute full repository verification gate: `pnpm lint && pnpm type-check && pnpm test && pnpm build`

---

## Phase 9: Working Schedule Definition, Inspection, Multi-User Calendar & RTL (User Stories 6, 7 & 8)

**Goal**: Provide direct UI workflows to define and view staff/doctor working schedules, render a multi-user interactive month/week calendar with live operational running instance for today, and enforce strict RTL layout alignment.

### Tests for Phase 9
- [x] T037 [P] [US6] Create integration test in `test/modules/roster/staff-schedule-config.test.ts` verifying schedule saving, retrieval, day off resolution, and Redis cache invalidation

### Implementation for Phase 9
- [x] T038 [P] [US8] Fix top navigation bar in `src/app/admin/staff/roster/page.tsx` with strict RTL alignment (`dir="rtl"`, right-aligned flex tabs container, and proper icon-label hierarchy)
- [x] T039 [P] [US6] Add schedule domain schemas in `src/modules/roster/domain/roster.types.ts` (`StaffWeeklySchedule`, `DayWorkingConfig`, `RosterDayScheduleSummary`) and Arabic/English copy in `src/copy/roster.ar.ts` & `src/copy/roster.en.ts`
- [x] T040 [US6] Implement server actions in `src/modules/roster/application/staff-schedule.action.ts` (`getStaffScheduleAction`, `saveStaffScheduleAction`) with Redis caching and tag revalidation
- [x] T041 [US6] Build working schedule definition modal in `src/components/admin/roster/DefineScheduleModal.tsx` supporting 7-day configuration, working hours, and doctor slot duration
- [x] T042 [US6] Build working schedule viewing modal in `src/components/admin/roster/ViewScheduleModal.tsx` showing 7-day timetable cards, break intervals, and assigned holiday lists
- [x] T043 [US7] Upgrade `src/app/admin/staff/roster/views/RosterCalendarView.tsx` with:
  - Interactive Month & Week Multi-User Calendar with staff & role filters
  - Live Operational Running Instance for Today (KPI gauge + 08:00–22:00 presence timeline)
  - Enhanced Staff Directory Cards with triggers for View Schedule, Define Hours, and Breaks
- [x] T044 Execute full repository verification gate: `pnpm lint && pnpm type-check && pnpm test && pnpm build`

---

## Phase 10: Multi-Period Scheduling, In-Period Breaks, Multi-Scale Calendar & ERPNext Deep Mapping

**Goal**: Deliver the 8 operational improvements: view renaming, multi-scale calendar (Month/Week/Day), interactive day details modal, name formatting fix, multi-period creation with in-period breaks, ERPNext `time_slots` mapping, and search filtering.

### Tests for Phase 10
- [x] T045 [P] Create integration test in `test/modules/roster/multi-period-schedule.test.ts` verifying multi-period schedules per day, in-period breaks clipping in slot generator, and ERPNext `time_slots` payload mapping

### Implementation for Phase 10
- [x] T046 [P] Rename view tabs in `src/copy/roster.ar.ts` & `src/copy/roster.en.ts` ("مخطط التقويم", "مواعيد العمل", "جداول التشغيل") and add period labels
- [x] T047 [P] Create robust Arabic staff name formatter in `src/modules/roster/domain/schedule-formatter.ts` stripping honorifics (`د.`, `أ.`, `م.`) and avoiding single-character truncation
- [x] T048 Upgrade `DefineScheduleModal.tsx` to support multiple periods per day (`+` button to add split shifts) and in-period break configuration
- [x] T049 Update `staff-schedule.action.ts` and `erpnext-roster.adapter.ts` to sync multi-period working hours to ERPNext `Practitioner Schedule` `time_slots` child table
- [x] T050 Upgrade `RosterCalendarView.tsx` with:
  - Multi-scale view mode switcher: Month (شهري), Week (أسبوعي), Day (يومي)
  - Dedicated role filter (Doctors only, Receptionists only, All staff)
  - Live search input field filtering staff across all views
  - Name formatter integration fixing the "09-17 د" truncation
- [x] T051 Build interactive `RosterDayDetailsModal.tsx` (`src/components/admin/roster/RosterDayDetailsModal.tsx`) opened upon clicking any calendar day cell
- [x] T052 Update `ViewScheduleModal.tsx` to display multiple periods and their assigned in-period breaks
- [x] T053 Execute full repository verification gate: `pnpm lint && pnpm type-check && pnpm test && pnpm build`

---

## Phase 11: Schedule Consistency Validation & Universal 12-Hour Time Presentation

**Goal**: Deliver the Schedule Consistency Validation Engine (rejecting inverted periods `toTime <= fromTime`, out-of-bounds breaks, and overlapping shifts), smart midpoint break defaulting, live 12-hour previews in `DefineScheduleModal`, and universal 12-hour Arabic formatting (`formatTimeRange12h`) across `ViewScheduleModal`, `RosterCalendarView`, `RosterDayDetailsModal`, and `BreakTimeModal`.

### Tests for Phase 11
- [x] T054 [P] Create integration test in `test/modules/roster/schedule-consistency.test.ts` verifying rejection of inverted periods (`toTime <= fromTime`), out-of-bounds break containment, non-overlap, and 12-hour range formatting

### Implementation for Phase 11
- [x] T055 [P] Add consistency validation and 12-hour warning copy keys in `src/copy/roster.ar.ts` and `src/copy/roster.en.ts` (`invalidPeriodTiming`, `breakOutOfBounds`, `periodOverlap`, `timePreview`)
- [x] T056 [P] Build schedule validation engine in `src/modules/roster/domain/schedule-validator.ts` (`validatePeriodTiming`, `validateInPeriodBreak`, `validateDayPeriods`, `calculateMidpointBreakTiming`)
- [x] T057 Integrate validation into `src/modules/roster/application/staff-schedule.action.ts` and `src/components/admin/roster/DefineScheduleModal.tsx` (real-time error alerts and save blocker)
- [x] T058 Upgrade `src/components/admin/roster/DefineScheduleModal.tsx` with live 12-hour preview badge beside time inputs and dynamic midpoint break defaulting on `+ إضافة استراحة`
- [x] T059 Upgrade `ViewScheduleModal.tsx`, `RosterCalendarView.tsx`, `RosterDayDetailsModal.tsx`, `BreakTimeModal.tsx`, and `schedule-formatter.ts` to use `formatTimeRange12h` for 100% consistent 12-hour Arabic presentation (`ص`/`م`)
- [x] T060 Execute full repository verification gate: `pnpm lint && pnpm type-check && pnpm test && pnpm build`

---

## Dependencies & Execution Order

### Phase Dependencies
- **Phases 1-9 (Completed & Verified)**: Central infrastructure, breaks, official holidays, leaves, delay permissions, initial schedule actions, and RTL top tabs are verified and green.
- **Phase 10 (Current Target)**:
  - T045 (Integration test) tests multi-period and ERPNext time_slots mapping.
  - T046 (Copy/Renaming) and T047 (Name Formatter) can run in parallel.
  - T048 (DefineScheduleModal multi-period) and T049 (ERPNext adapter sync) depend on T045 schemas.
  - T050 (RosterCalendarView multi-scale & search) and T051 (RosterDayDetailsModal) integrate T047 names and interactive day click.
  - T052 (ViewScheduleModal multi-period display) depends on T048.
  - T053 (Verification Gate) executes after all tasks are integrated.

### Parallel Opportunities
- T045 (Test suite) and T046 (Copy dictionary updates) can run in parallel.
- T047 (Name formatting utility) can be built independently.
- T051 (RosterDayDetailsModal) can be built in parallel with T050.

---

## Implementation Strategy
1. **Tests & Dictionaries First (T045-T047)**: Create integration test for multi-period day logic, update view names in copy files, and implement `formatStaffDisplayName`.
2. **Multi-Period Schedule Definition & ERPNext Sync (T048-T049)**: Upgrade `DefineScheduleModal` with `+` button for additional periods and in-period breaks; sync to ERPNext `time_slots`.
3. **Interactive Calendar & Day Details (T050-T052)**: Upgrade `RosterCalendarView` with Month/Week/Day resolution, role filtering, search bar, and `RosterDayDetailsModal`.
4. **Verification Gate (T053)**: Run `pnpm lint && pnpm type-check && pnpm test && pnpm build` to achieve 100% green status.
