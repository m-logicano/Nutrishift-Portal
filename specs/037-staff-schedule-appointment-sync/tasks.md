# Tasks: Staff & Doctor Schedule Synchronization, Roster Dynamic Display, and Appointment Engine Schedule Resolution

**Input**: Design documents from `/specs/037-staff-schedule-appointment-sync/`  
**Prerequisites**: `plan.md`, `spec.md`, `data-model.md`, `contracts/schedule-sync.contract.ts`, `quickstart.md`

## Format: `[ID] [P?] [Story] Description`
- **[P]**: Can run in parallel (different files, no dependencies)
- **[Story]**: Associated User Story (`US1`, `US2`, `US3`, `US4`)
- Exact file paths included in every task

---

## Phase 1: Setup & Foundational Infrastructure

**Purpose**: Core mappings, batch Redis query capabilities, and foundational contracts required by all user stories.

- [X] T001 [P] Create canonical staff-practitioner mapper in `src/modules/roster/domain/practitioner-staff-mapper.ts` (resolves `admin@nutri-shift.com` ↔ `Mahmoud Mostafa`, `dr.nada@nutri-shift.com` ↔ `Dr. Nada Ahmed`, slug normalizations)
- [X] T002 [P] Update `src/modules/auth/application/staff-roles.action.ts` to assign canonical `practitionerId` to clinical staff members in `defaultRoster`
- [X] T003 Implement dual indexing (`roster:schedule:{userId}` and `roster:schedule:practitioner:{normalizedPractitionerId}`) and `getStaffScheduleByPractitioner` in `src/modules/roster/infrastructure/roster-cache.repo.ts`
- [X] T004 Add pipeline batch retrieval `getAllStaffSchedules(userIds: string[])` in `src/modules/roster/infrastructure/roster-cache.repo.ts` and expose `getAllStaffSchedulesAction()` in `src/modules/roster/application/staff-schedule.action.ts`

**Checkpoint**: Foundational layer ready — Redis dual-indexing, practitioner mapping, and batch retrieval in place.

---

## Phase 2: User Story 1 - Live Schedule Application Across All Roster Views (Priority: P1) 🎯 MVP

**Goal**: Ensure Roster page (`/admin/staff/roster`) and all calendar/timeline/directory views dynamically display configured staff schedules instead of static hardcoded placeholders.

### Implementation for User Story 1
- [X] T005 [US1] Update `src/app/admin/staff/roster/page.tsx` to fetch `getAllStaffSchedulesAction()` and pass `schedulesMap` into `RosterCalendarView`
- [X] T006 [US1] Update Mode 1 (Monthly Calendar) in `src/app/admin/staff/roster/views/RosterCalendarView.tsx` to read specific weekday working hours from `schedulesMap`, accurately indicating days off and multi-period spans
- [X] T007 [US1] Update Mode 2 (Today Working Hours) timeline bar and hours header in `src/app/admin/staff/roster/views/RosterCalendarView.tsx` to render today's dynamic schedule intervals and duty labels using `ROSTER_COPY_AR`
- [X] T008 [US1] Update Mode 3 (Operating Schedules Directory) cards in `src/app/admin/staff/roster/views/RosterCalendarView.tsx` to render real configured periods, breaks, and slot duration instead of hardcoded 09:00 - 17:00
- [X] T009 [US1] Pass real `schedulesMap` into `RosterDayDetailsModal` inside `src/app/admin/staff/roster/views/RosterCalendarView.tsx` so clicking a calendar day accurately displays each staff member's working periods

**Checkpoint**: User Story 1 complete — Roster views dynamically render real staff schedules across all modes.

---

## Phase 3: User Story 2 - Appointment Booking Engine Uses Active Portal Schedule (Priority: P1)

**Goal**: Appointment slot generation, booking validation, and rescheduling conform to the doctor's active portal schedule stored in Redis with fallback to ERPNext.

### Implementation for User Story 2
- [X] T010 [US2] Update `getPractitionerDaySchedule` in `src/modules/appointments/infrastructure/schedule.repo.ts` to check `rosterCacheRepo.getStaffScheduleByPractitioner` first, transforming active periods into `WorkingWindow[]` (returning `[]` if day is off; falling back to ERPNext only if no portal schedule exists in Redis)
- [X] T011 [US2] Fall back to ERPNext `Practitioner Schedule` in `src/modules/appointments/infrastructure/schedule.repo.ts` when no portal schedule is configured in Redis
- [X] T012 [US2] Verify `getPractitionerScheduleBoundsById` in `src/modules/appointments/infrastructure/schedule.repo.ts` computes live shift bounds from the resolved working windows for queue display and duty telemetry
- [X] T013 [US2] Verify `bookAppointment` in `src/modules/appointments/application/book-appointment.action.ts` and `rescheduleAppointment` in `src/modules/appointments/application/reschedule-appointment.action.ts` validate requested times against active portal windows

**Checkpoint**: User Story 2 complete — Appointment engine generates slots and validates bookings against portal-defined schedules.

---

## Phase 4: User Story 3 - Robust Practitioner Mapping & Two-Way ERPNext Sync (Priority: P2)

**Goal**: When saving schedules in `DefineScheduleModal`, automatically resolve practitioner ID, update the actual linked `Practitioner Schedule` in ERPNext, dual-index in Redis, and invalidate cache tags with Fail Loud diagnostics.

### Implementation for User Story 3
- [X] T014 [US3] Update `DefineScheduleModal` and `ViewScheduleModal` invocations in `src/app/admin/staff/roster/views/RosterCalendarView.tsx` to pass the canonical `practitionerId` using `resolvePractitionerFromStaff` (supporting both admin and dietitian doctors)
- [X] T015 [US3] Update `saveStaffScheduleAction` in `src/modules/roster/application/staff-schedule.action.ts` to automatically resolve and persist `practitionerId` if omitted for clinical practitioners
- [X] T016 [US3] Update `syncPractitionerSchedule` in `src/modules/roster/infrastructure/erpnext-roster.adapter.ts` to query `Healthcare Practitioner` doc, identify `practitioner_schedules[0].schedule`, `PUT` updated `time_slots` to the actual linked schedule document, and return explicit sync diagnostics
- [X] T017 [US3] Add cache tag invalidations for `practitioner-schedules`, `practitioner-{id}`, and `roster-schedule` in `saveStaffScheduleAction`

**Checkpoint**: User Story 3 complete — Two-way ERPNext schedule sync updates the correct remote schedule and keeps Redis in sync.

---

## Phase 5: User Story 4 - Break Times and Day Availability Block Appointments (Priority: P2)

**Goal**: In-period doctor breaks (e.g. lunch, prayer) configured in the Roster automatically suppress available booking slots.

### Implementation for User Story 4
- [X] T018 [US4] Update `getAvailableSlots` in `src/modules/appointments/application/get-available-slots.action.ts` to concurrently fetch doctor breaks via `rosterCacheRepo.getDoctorBreaks(input.practitionerId)`
- [X] T019 [US4] Filter breaks applicable to `appointmentDate` (recurring daily, day-of-week match, or specific date) and pass to `generateAvailableSlots(..., { breaks: filteredBreaks })`
- [X] T020 [US4] Verify slot generator marks slots intersecting break windows with `{ isAvailable: false, status: 'break' }`

**Checkpoint**: User Story 4 complete — Break times block appointment slots seamlessly.

---

## Phase 6: Polish & Verification Gate

**Purpose**: Automated test suite validation, build verification, and end-to-end regression testing.

- [X] T021 [P] Create unit test in `src/modules/roster/domain/__tests__/practitioner-staff-mapper.test.ts` verifying bidirectional mapping and slug normalization
- [X] T022 [P] Create integration test in `src/modules/appointments/infrastructure/__tests__/schedule-sync.test.ts` verifying dual-source resolution in `getPractitionerDaySchedule`
- [X] T023 Run validation scenarios from `specs/037-staff-schedule-appointment-sync/quickstart.md`
- [X] T024 Run full verification gate: `pnpm lint && pnpm type-check && pnpm test && pnpm build`

---

## Dependencies & Execution Order

- **Phase 1 (Foundational)**: T001–T004 must be completed first (blocks all stories).
- **Phase 2 (US1)**: T005–T009 can be executed immediately after Phase 1.
- **Phase 3 (US2)**: T010–T013 can execute in parallel or sequence after Phase 1.
- **Phase 4 (US3)**: T014–T017 integrates ERPNext remote sync.
- **Phase 5 (US4)**: T018–T020 wires doctor breaks into slot generation.
- **Phase 6 (Polish)**: Runs tests and quality gate after all phases.
