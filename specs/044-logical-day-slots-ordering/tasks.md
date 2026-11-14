---
description: "Task list for Feature 044: Logical Day Chronological Ordering for Appointment Slots, Multi-Period Schedules, and Roster Views"
---

# Tasks: Logical Day Chronological Ordering for Appointment Slots, Multi-Period Schedules, and Roster Views

**Input**: Design documents from `specs/044-logical-day-slots-ordering/` (`spec.md`, `plan.md`, `research.md`, `data-model.md`, `contracts/`)

**Prerequisites**: `plan.md`, `spec.md`, `data-model.md`, `contracts/slot-ordering.contract.ts`

**Organization**: Tasks are grouped by foundational infrastructure and user stories to enable incremental delivery and verification.

---

## Phase 1: Foundational (Blocking Prerequisites)

**Purpose**: Core domain sorting and window normalization that all downstream booking and roster views depend on.

- [x] T001 [P] Ensure `WorkingWindow` in `src/modules/appointments/infrastructure/schedule.repo.ts` includes `periodIndex?: number` and `periodName?: string`.
- [x] T002 In `src/modules/appointments/infrastructure/schedule.repo.ts`, sort `windows` chronologically ascending by `fromTime` in `getPractitionerDaySchedule`.
- [x] T003 [P] Extend `AvailableSlot` in `src/modules/appointments/domain/slot-generator.ts` with `periodIndex?: number` and `periodName?: string`.
- [x] T004 In `src/modules/appointments/domain/slot-generator.ts`, sort returned slots strictly ascending by `startTime` (guaranteeing monotonic day progression).

**Checkpoint**: Foundational sorting ready — `WorkingWindow` and `AvailableSlot` strictly ordered chronologically.

---

## Phase 2: User Story 1 — Strict Chronological Day Ordering in Appointment Grid (Priority: P1) 🎯 MVP

**Goal**: Deliver a 3-band chronological slot display in `ReceptionSlotGrid.tsx` (Night/Dawn <07:00, Morning 07:00–13:00, Evening ≥13:00) that completely eliminates midday-to-dawn time jumps.

**Independent Test**: Run `pnpm test test/appointment-slots.test.ts` and inspect slot grid with split shifts (`01:00 - 05:00` and `09:00 - 23:59`) verifying dawn slots appear first and never jump backwards.

### Tests for User Story 1
- [x] T005 [P] [US1] Unit test in `test/appointment-slots.test.ts` asserting split shifts produce monotonically increasing slots across the entire day.
- [x] T006 [P] [US1] Unit test in `test/appointment-slots.test.ts` asserting no slot jumps backwards from midday (`12:45 PM`) to dawn (`01:00 AM`).

### Implementation for User Story 1
- [x] T007 [US1] In `src/components/admin/ReceptionSlotGrid.tsx`, partition slots into 3 chronological time bands (`nightSlots` for `< '07:00'`, `morningSlots` for `'07:00' <= time < '13:00'`, `eveningSlots` for `>= '13:00'`).
- [x] T008 [US1] In `src/components/admin/ReceptionSlotGrid.tsx`, render the Night/Dawn section when `nightSlots.length > 0` before the Morning section with localized header `الفترة الليلية / المبكرة (قبل 7:00 ص)`.
- [x] T009 [US1] In `src/copy/appointments.ts`, add Arabic and English copy keys for `nightSlots` header and capacity pills.

**Checkpoint**: User Story 1 complete — reception slot grid displays slots in natural chronological day bands with zero backwards jumps.

---

## Phase 3: User Story 2 — Logical Day-Ordered Schedule Summary (Priority: P1)

**Goal**: Present doctor daily working hours badge in logical day order (`01:00 ص - 05:00 ص | 09:00 ص - 11:59 م`).

**Independent Test**: Run `pnpm test test/schedule-formatter.test.ts` verifying multi-period windows format in chronological order.

### Tests for User Story 2
- [x] T010 [P] [US2] Unit test in `test/schedule-formatter.test.ts` asserting `formatWorkingWindows` formats split windows chronologically.

### Implementation for User Story 2
- [x] T011 [US2] In `src/modules/appointments/domain/schedule-formatter.ts`, format working windows in chronological order with optional period labels.

**Checkpoint**: User Story 2 complete — doctor schedule header accurately reflects chronological day progression.

---

## Phase 4: User Story 3 — Clear Multi-Shift Timeline & Day Cards in Roster Views (Priority: P1)

**Goal**: Display distinct, truthful period cards in Roster Today Timeline (Mode 2), Day View, and Month View without collapsing multi-period shifts into a 23-hour continuous bar.

**Independent Test**: Navigate to `/admin/staff/roster`, switch between Monthly Calendar (Mode 1), Today Working Hours (Mode 2), and Day View, verifying Dr. Mahmoud Mostafa's split shifts show distinct period pills.

### Implementation for User Story 3
- [x] T012 [P] [US3] In `src/app/admin/staff/roster/views/RosterCalendarView.tsx` (Mode 2 Today Timeline), render distinct period pills for all periods, removing the static 100% width green bar collapse.
- [x] T013 [P] [US3] In `src/app/admin/staff/roster/views/RosterCalendarView.tsx` (Day View), render each period chronologically with its respective in-period breaks instead of `dayConf.fromTime - dayConf.toTime`.
- [x] T014 [US3] In `src/app/admin/staff/roster/views/RosterCalendarView.tsx` (Month View), render chronological period ranges (`01-05 | 09-23`).

**Checkpoint**: User Story 3 complete — Roster views truthfully represent split shifts.

---

## Phase 5: User Story 4 — Midnight Normalization & Shift Bounds Retention (Priority: P2)

**Goal**: Prevent false `end <= start` validation errors when ending at midnight (`00:00`) and retain primary shift bounds.

**Independent Test**: Open Define Schedule Modal, enter `00:00` as shift end, and verify validation succeeds without false errors.

### Implementation for User Story 4
- [x] T015 [US4] In `src/modules/roster/domain/schedule-validator.ts`, treat `toTime === '00:00'` as `1440` minutes (midnight end-of-day) in duration validation.
- [x] T016 [US4] In `src/components/admin/roster/DefineScheduleModal.tsx`, preserve primary shift bounds without calculating `Math.min('01:00', '09:00')` as overall day start.

**Checkpoint**: User Story 4 complete — midnight scheduling and shift boundaries operate smoothly.

---

## Phase 6: Polish & Verification Gate

**Purpose**: Execute full verification suite and end-to-end regression validation.

- [x] T017 Run full verification gate: `pnpm lint && pnpm type-check && pnpm test && pnpm build`.
- [x] T018 Verify live appointment modal in browser for Dr. Mahmoud Mostafa.
