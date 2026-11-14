# Tasks: Service-Driven Schedule Decoupling & Legacy Cleanup (Feature 040)

**Input**: Design documents from `/specs/040-service-driven-schedule-decoupling/`  
**Prerequisites**: `plan.md`, `spec.md`, `data-model.md`, `contracts/schedule-decoupling.contract.ts`, `quickstart.md`

## Format: `[ID] [P?] [Story] Description`
- **[P]**: Can run in parallel (different files, no dependencies)
- **[Story]**: Associated User Story (`US1`, `US2`, `US3`, `US4`)
- Exact file paths included in every task

---

## Phase 1: Foundational & Schema Safety (Priority: P1)

**Purpose**: Ensure Zod schemas safely default `slotDurationMinutes` so existing Redis keys deserialize seamlessly.

- [X] T001 [US4] Verify and ensure `slotDurationMinutes: z.number().int().optional().default(30)` in `WorkingPeriodSchema` and `DayWorkingConfigSchema` in `src/modules/roster/domain/roster.types.ts`

**Checkpoint**: Zod domain schema guarantees backward-compatibility for all existing Redis schedule records.

---

## Phase 2: User Story 1 - Remove Legacy Duration Dropdown from Roster Modals (Priority: P1) 🎯 MVP

**Goal**: Remove the `slotDurationMinutes` (`15 د`, `30 د`) select dropdown from `DefineScheduleModal.tsx` and duration badges from `ViewScheduleModal.tsx`.

- [X] T002 [US1] Remove `{isDoctor && <div className="flex items-center gap-1.5 mr-2">...<select value={period.slotDurationMinutes || 30}>...</div>}` and `<Clock />` icon from period rows in `src/components/admin/roster/DefineScheduleModal.tsx`
- [X] T003 [US1] Clean up `handlePeriodChange` type signature in `src/components/admin/roster/DefineScheduleModal.tsx` to omit `'slotDurationMinutes'` if no longer modified via UI
- [X] T004 [US1] Remove `{isDoctor && p.slotDurationMinutes && (<Badge ...>{p.slotDurationMinutes}د</Badge>)}` from `src/components/admin/roster/ViewScheduleModal.tsx`

**Checkpoint**: User Story 1 complete — Roster schedule editor and viewer focus exclusively on working hours and breaks without misleading duration controls.

---

## Phase 3: User Story 2 - Modernize Roster Directory & Calendar UI Copy (Priority: P1)

**Goal**: Eliminate misleading `جلسات كشف 15 د` text across Today’s Working Hours and Operating Directory cards in `RosterCalendarView.tsx`.

- [X] T005 [US2] Update Mode 2 (Today Working Hours) in `src/app/admin/staff/roster/views/RosterCalendarView.tsx`: replace `dutyLabel` (`جلسات كشف ${slotMinutes} د`) with `دوام العيادة والكشف`
- [X] T006 [US2] Update Mode 3 (Operating Schedules Directory) in `src/app/admin/staff/roster/views/RosterCalendarView.tsx`: replace `detailLabel` (`جلسات كشف ${firstWork?.slotDurationMinutes || 30} د • ${scheduleSummary}`) with `دوام العيادة والكشف • ${scheduleSummary}`
- [X] T007 [US2] Update day card badges in `src/app/admin/staff/roster/views/RosterCalendarView.tsx`: replace `جلسات كشف {dayConf?.slotDurationMinutes || 30} دقيقة` with `دوام كشف: ${formatTimeRange12h(dayConf.fromTime, dayConf.toTime)}`

**Checkpoint**: User Story 2 complete — All roster views display clean operational shift hours.

---

## Phase 4: User Story 3 - Purge Dead Legacy Modules in Appointments (Priority: P2)

**Goal**: Delete unreferenced, deprecated legacy modules in `src/modules/appointments/` and retarget tests.

- [X] T008 [US3] Delete unreferenced dead legacy file `src/modules/appointments/booking.ts`
- [X] T009 [US3] Retarget `test/appointment-slots.test.ts` to test clean domain `src/modules/appointments/domain/slot-generator.ts` and `generateAvailableSlots`
- [X] T010 [US3] Delete unreferenced dead legacy file `src/modules/appointments/slots.ts`

**Checkpoint**: User Story 3 complete — Appointments module has zero dead legacy modules.

---

## Phase 5: Verification Gate & Quality Assurance

**Purpose**: Automated test suite validation, build verification, and end-to-end regression testing.

- [X] T011 Run ESLint on all modified files (`pnpm eslint src/components/admin/roster/DefineScheduleModal.tsx src/components/admin/roster/ViewScheduleModal.tsx src/app/admin/staff/roster/views/RosterCalendarView.tsx`)
- [X] T012 Run TypeScript type check (`pnpm type-check`)
- [X] T013 Run full test suite (`pnpm test`)
- [X] T014 Run Next.js production build (`pnpm build`)
