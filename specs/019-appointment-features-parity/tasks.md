---
description: "Task list for feature implementation: Appointment slot collision diagnostics, hover conflict tooltips, color coding, day status capacity, and calendar parity from mdiprove-local"
---

# Tasks: Appointment Slot Collision Diagnostics, Hover Tooltips, Color Coding, and Calendar Parity

**Input**: Design documents from `/specs/019-appointment-features-parity/`
**Prerequisites**: [plan.md](plan.md), [spec.md](spec.md), [research.md](research.md), [data-model.md](data-model.md), [contracts/appointment-features.contract.ts](contracts/appointment-features.contract.ts)
**Tests**: Included per Constitution Principle VII (automated test-driven quality gate).
**Organization**: Tasks are strictly organized by user story to enable independent implementation and testing of each story.

## Format: `[ID] [P?] [Story] Description`

- **[P]**: Can run in parallel (different files, no dependencies)
- **[Story]**: Which user story this task belongs to (`[US1]`, `[US2]`, `[US3]`, `[US4]`)
- Include exact file paths in descriptions

---

## Phase 1: Setup (Shared Infrastructure)

**Purpose**: Localization copy, domain types, and contract schema definitions.

- [ ] T001 Configure copy dictionary entries for slot statuses, conflict diagnostics, accommodation reasons, day status capacity, and calendar views in `src/copy/appointments.ts`
- [ ] T002 [P] Define TypeScript interfaces and Zod boundary schemas for `SlotConflictItem`, `SlotStatus`, enhanced `AvailableSlot`, `DayCapacityStatus`, `DayStatusSummary`, and `GetDayStatusInputSchema` in `src/modules/appointments/domain/appointment.types.ts`

---

## Phase 2: Foundational (Blocking Prerequisites)

**Purpose**: Core data layer updates required before conflict evaluation and day-level capacity calculations.

**⚠️ CRITICAL**: No user story work can begin until this phase is complete.

- [ ] T003 Update ERPNext repository query in `src/modules/appointments/infrastructure/appointment.repo.ts` to retrieve patient name, PAT ID, service name, and appointment ID in `getBookedIntervals`
- [ ] T004 [P] Implement `getRangeBookedAppointments(practitionerId: string, startDate: string, endDate: string)` in `src/modules/appointments/infrastructure/appointment.repo.ts` to fetch appointments for multi-day capacity calculations

**Checkpoint**: Foundational data layer ready — User Story 1 (MVP) implementation can begin.

---

## Phase 3: User Story 1 - Interactive Slot Hover & Conflict Inspector (Priority: P1) 🎯 MVP

**Goal**: Empower receptionists and patients to hover over any slot (available, booked, held, or conflicting like 09:00 with 09:15) to see the exact collision intervals, patient name/code, service, and why the slot cannot or can fit.

**Independent Test**: Hovering over the 09:00 slot when a 30-min booking exists at 09:15 displays a Radix popover stating the 15-minute collision (`09:15 - 09:30`), patient name/code, and Arabic explanation `"لا يتسع لحجز 30 دقيقة: 15 دقيقة مشغولة بالفعل"`.

### Tests for User Story 1 ⚠️
- [ ] T005 [P] [US1] Unit test for conflict interval calculation and accommodation diagnostics in `test/modules/appointments/slot-generator-conflicts.test.ts`

### Implementation for User Story 1
- [ ] T006 [US1] Update `intervalsOverlap` and slot candidate evaluation in `src/modules/appointments/domain/slot-generator.ts` to calculate and collect `conflicts: SlotConflictItem[]`, `canAccommodate: boolean`, and `canAccommodateReason: string`
- [ ] T007 [US1] Update `getAvailableSlots` in `src/modules/appointments/application/get-available-slots.action.ts` and `getAvailableSlotsAction` in `src/actions/appointments.ts` to return enriched slots with conflict metadata
- [ ] T008 [P] [US1] Build accessible Radix-based `SlotConflictPopover` widget in `src/components/admin/SlotConflictPopover.tsx` rendering conflict time range, patient name/code, service, status icon (`✓` vs `⏳`), and accommodation verdict
- [ ] T009 [US1] Integrate `SlotConflictPopover` into `src/components/admin/ReceptionSlotGrid.tsx` for all slot buttons
- [ ] T010 [US1] Integrate conflict tooltip hints into `src/components/portal/AppointmentBookingModal.tsx`

**Checkpoint**: User Story 1 (MVP) is fully functional and testable independently.

---

## Phase 4: User Story 2 - Rich Slot Color Coding & Partial Reservation Rendering (Priority: P1)

**Goal**: Visual parity with `mdiprove-local`'s `time-slot-grid.css`: two-tone linear gradient for partial occupancy, occupied minute badges (`15m`), intelligent clickability when `can_accommodate === true`, and fixing the `isHeld === isBooked` bug.

**Independent Test**: A 30-min slot partially occupied by a 15-min booking displays a split gradient with badge `15m`; selecting a 15-min service renders it clickable, whereas selecting a 30-min service renders it disabled with a warning gradient.

### Tests for User Story 2 ⚠️
- [ ] T011 [P] [US2] Unit test for slot status classification (`available`, `partially_reserved`, `reserved`, `held`) and `reservedMinutes`/`reservedPercentage` in `test/modules/appointments/slot-generator-status.test.ts`

### Implementation for User Story 2
- [ ] T012 [US2] Extend `generateAvailableSlots` in `src/modules/appointments/domain/slot-generator.ts` to compute `status: SlotStatus`, `reservedMinutes: number`, and `reservedPercentage: number`
- [ ] T013 [US2] Fix bug in `src/components/admin/ReceptionSlotGrid.tsx` lines 204-205 where `isHeld` and `isBooked` both evaluated `!slot.isAvailable && !slot.holdExpiresAt`
- [ ] T014 [US2] Implement two-tone gradient styling, minute badges (`${reservedMinutes}m`), and soft blue/red/yellow status themes in `src/components/admin/ReceptionSlotGrid.tsx`
- [ ] T015 [US2] Update slot grid legend in `src/components/admin/ReceptionSlotGrid.tsx` to include `متاح` (Available), `حجز مؤقت` (Held), `حجز جزئي` (Partially Reserved), and `مشغول بالكامل` (Reserved)

**Checkpoint**: User Stories 1 and 2 are fully functional and integrated.

---

## Phase 5: User Story 3 - Doctor Day Status & Calendar Overview (Priority: P2)

**Goal**: Capacity engine and visual calendar view parity with `AppointmentDayStatusService.php` and `appointment_calendars/index.blade.php`: date-picker occupancy badges/tooltips and interactive Month/Week calendar.

**Independent Test**: Fetching `getPractitionerDayStatusAction` for a month returns capacity status per date; calendar view displays daily occupancy with hover tooltips detailing available hours and status counts.

### Tests for User Story 3 ⚠️
- [ ] T016 [P] [US3] Unit test for day status capacity calculation in `test/modules/appointments/day-status.test.ts`

### Implementation for User Story 3
- [ ] T017 [US3] Create pure domain service `src/modules/appointments/domain/day-status-calculator.ts` calculating `freeMinutes`, `reservedMinutes`, `totalAppointments`, and status counts
- [ ] T018 [US3] Create `getPractitionerDayStatusAction` in `src/actions/appointments.ts` calling application layer service
- [ ] T019 [P] [US3] Create reusable `DayCapacityTooltip` component in `src/components/admin/DayCapacityTooltip.tsx` displaying available time and appointment counts
- [ ] T020 [US3] Create `AppointmentsCalendarView.tsx` in `src/components/admin/AppointmentsCalendarView.tsx` with Month/Week grid, doctor filter, and appointment click detail drawer
- [ ] T021 [US3] Add Calendar View toggle button to `src/components/admin/AppointmentsDeskManager.tsx` enabling switching between Table Directory and Calendar View

**Checkpoint**: User Story 3 is fully functional and testable independently.

---

## Phase 6: User Story 4 - Reception Directory Operational Enhancements (Priority: P2)

**Goal**: Operational table parity from `mdiprove-local`: `slot_after_delay` column, `updated_slot`, visit subtype colored badges, patient phone/avatar, and instant "Start Visit" button.

**Independent Test**: The reception directory table displays `slot_after_delay` with doctor delay added, patient phone and avatar in the patient cell, and a one-click "بدء الكشف / تم الحضور" button.

### Implementation for User Story 4
- [ ] T022 [US4] Update `TodayAppointmentItem` mapper in `src/modules/admin/appointment-desk.ts` to populate `slotAfterDelay`, `updatedSlot`, `patientPhone`, and `visitSubtype`
- [ ] T023 [US4] Add "الوقت المتوقع مع التأخير" (`slot_after_delay`) and "الموعد المحدث" (`updated_slot`) columns to `src/components/admin/AppointmentsDirectory.tsx`
- [ ] T024 [US4] Add patient phone and avatar thumbnail to Patient column in `src/components/admin/AppointmentsDirectory.tsx`
- [ ] T025 [US4] Implement direct "بدء الكشف / تم الحضور" quick action CTA in `src/components/admin/AppointmentsDirectory.tsx` matching `start_now` from `mdiprove-local`

**Checkpoint**: All 4 user stories are fully implemented and functional.

---

## Phase 7: Polish & Cross-Cutting Concerns

**Purpose**: Optimization, build verification, and end-to-end scenario validation.

- [ ] T026 [P] Performance optimization: Verify in-memory conflict calculation benchmark `<5ms` in `test/modules/appointments/slot-generator-conflicts.test.ts`
- [ ] T027 Execute complete verification gate (`pnpm lint && pnpm type-check && pnpm test && pnpm build`) and verify zero errors or warnings
- [ ] T028 Validate all acceptance scenarios documented in `specs/019-appointment-features-parity/quickstart.md`

---

## Dependencies & Execution Order

### Phase Dependencies
- **Setup (Phase 1)**: Can start immediately.
- **Foundational (Phase 2)**: Depends on Setup completion — BLOCKS all user stories.
- **User Story 1 (Phase 3 - MVP)**: Depends on Foundational completion.
- **User Story 2 (Phase 4)**: Depends on User Story 1 domain models.
- **User Story 3 (Phase 5)**: Depends on Foundational completion; can run in parallel with US2.
- **User Story 4 (Phase 6)**: Depends on Foundational completion; can run in parallel with US3.
- **Polish (Phase 7)**: Depends on all user stories being completed.

### Parallel Opportunities
- `T002` [P] can run in parallel with `T001`.
- `T004` [P] can run in parallel with `T003`.
- `T005` [P] test and `T008` [P] UI widget can run in parallel.
- `T011` [P] test can run in parallel with domain modeling.
- `T016` [P] test and `T019` [P] UI component can run in parallel.
- User Story 3 (`T016`–`T021`) and User Story 4 (`T022`–`T025`) can be developed in parallel once Foundational is done.

---

## Implementation Strategy

### MVP First (User Story 1 Only)
1. Complete Phase 1 (Setup) and Phase 2 (Foundational).
2. Complete Phase 3 (User Story 1 - Interactive Slot Hover Popovers).
3. **Validate MVP**: Test that hovering over 09:00 shows the exact 09:15 collision breakdown and patient name.

### Incremental Delivery
1. Foundation ready $\rightarrow$ Deploy MVP (User Story 1).
2. Add User Story 2 (Gradient color coding, minute badges, bug fix).
3. Add User Story 3 (Day status capacity and Month/Week Calendar View).
4. Add User Story 4 (Receptionist table delay time and Start Visit CTA).
5. Run full verification gate: `pnpm lint && pnpm type-check && pnpm test && pnpm build`.
