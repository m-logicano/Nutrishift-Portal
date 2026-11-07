---
description: "Task list for Doctor Daily Status, Queue Telemetry Parity, and Slot Timing Clarity"
---

# Tasks: Doctor Daily Status, Queue Telemetry Parity, and Slot Timing Clarity

**Input**: Design documents from `specs/021-doctor-daily-status-and-queue-telemetry/` (`spec.md`, `plan.md`, `research.md`, `data-model.md`, `contracts/doctor-shift-telemetry.contract.ts`, `quickstart.md`)  
**Prerequisites**: `plan.md`, `spec.md`, `data-model.md`, `contracts/`  
**Target Branch**: `021-doctor-daily-status-and-queue-telemetry`

---

## Format: `- [ ] [ID] [P?] [Story] Description with file path`
- **[P]**: Parallelizable (independent files, no blocking dependency)
- **[Story]**: User story label (`[US1]`, `[US2]`, `[US3]`)

---

## Phase 1: Setup (Configuration & Copywriting)

**Purpose**: Centralize all new localized labels, constants, and telemetry configuration dictionaries.

- [X] T001 [P] Centralize telemetry labels for `slot_after_delay` (`الموعد بعد التأخير`), `updated_slot` (`الموعد الفعلي المتوقع`), tooltips, and doctor status alerts in `src/config/queue.ts`
- [X] T002 [P] Centralize English and Arabic copy for doctor schedule header (`مواعيد الدوام`), arrival time (`وقت الحضور`), first exam time (`بدء أول كشف`), and queue flow in `src/copy/appointments.ts`

---

## Phase 2: Foundational (Blocking Prerequisites)

**Purpose**: Core calculation engines, timezone parsing, and reactive clock hooks that block all user stories.

**⚠️ CRITICAL**: Must complete before user story UI integration.

- [X] T003 Implement 30-second interval ticking hook `useClinicClock` anchored to clinic timezone (`Africa/Cairo`) in `src/hooks/useClinicClock.ts`
- [X] T004 [P] Enhance `timestampToMinutes` in `src/modules/appointments/domain/queue-card-timing.ts` to normalize ISO UTC strings (`Z`) and MariaDB strings to clinic local time without zero-clamping
- [X] T005 [P] Add working schedule resolver helper for current date in `src/modules/appointments/infrastructure/schedule.repo.ts`

**Checkpoint**: Foundation ready — clock hook, schedule resolver, and timestamp normalizer ready.

---

## Phase 3: User Story 1 — Clear Queue Card Dual-Slot Telemetry (Priority: P1) 🎯 MVP

**Goal**: Clearly differentiate between `slot_after_delay` (`الموعد بعد التأخير`) and `updated_slot` (`الموعد الفعلي المتوقع`), preventing user confusion between static doctor delay offset and live dynamic queue velocity.

**Independent Test**: Load `/admin/queue` with an appointment booked at `02:45 م` and doctor delay `+240 د`; verify card displays both `الموعد بعد التأخير: 06:45 م` (+4 س تأخير) AND `الموعد الفعلي المتوقع: 06:45 م` (or later) as distinct tiles with informative tooltips.

### Tests for User Story 1
- [X] T006 [P] [US1] Unit test verifying dual-slot separation (`slot_after_delay` vs `calculated_expected_actual_slot_time`) and wait duration calculations in `src/modules/appointments/domain/queue-card-timing.test.ts`

### Implementation for User Story 1
- [X] T007 [US1] Update `computeQueueCardTiming` and `batchComputeQueueTimings` in `src/modules/appointments/domain/queue-card-timing.ts` to output explicit `slot_after_delay`, `slot_after_delay_raw`, `doctorDelayMinutes`, `doctorDelayLabel`, and `calculated_expected_actual_slot_time`
- [X] T008 [US1] Update `src/components/admin/queue/QueueTimingStrip.tsx` to render distinct tiles for `الموعد الأصلي`, `الموعد بعد التأخير` (with delay badge), `الموعد الفعلي المتوقع`, `وقت الحضور`, and `مدة الانتظار`
- [X] T009 [P] [US1] Update longitudinal row layout in `src/components/admin/queue/QueueRowStripCard.tsx` to feature both `الموعد بعد التأخير` and `الموعد الفعلي المتوقع` in its timeline flow
- [X] T010 [P] [US1] Update boarding pass layout in `src/components/admin/queue/QueueSplitTicketCard.tsx` and bento card in `src/components/admin/queue/QueuePatientCard.tsx` to display dual slot telemetry

**Checkpoint**: User Story 1 complete — Queue cards now clearly present both delayed appointment time and live dynamic expected consultation time.

---

## Phase 4: User Story 2 — Doctor Daily Status & Queue Cockpit (Priority: P1)

**Goal**: Full operational parity with `mdiprove-local` (`VisitQueueData.php` & `visit-queue-data.blade.php`), displaying doctor shift hours, doctor delay, doctor arrival time, first exam start time, average consultation duration, patient flow (in exam, next up, after next), and operational alerts.

**Independent Test**: Select a doctor on `/admin/queue`; verify the top cockpit displays working schedule (e.g. `09:00 ص - 01:00 م`), doctor delay badge, doctor arrival time, first exam start time, average visit duration, and cards for `داخل الكشف الآن`, `المريض القادم`, and `المريض التالي`.

### Tests for User Story 2
- [X] T011 [P] [US2] Unit test suite for `computeDoctorShiftTelemetry` verifying delay math, schedule parsing, average duration, and flow extraction in `src/modules/appointments/domain/doctor-shift-telemetry.test.ts`

### Implementation for User Story 2
- [X] T012 [US2] Implement pure calculator `computeDoctorShiftTelemetry` in `src/modules/appointments/domain/doctor-shift-telemetry.ts` adhering to `DoctorShiftTelemetrySchema`
- [X] T013 [US2] Create `src/components/admin/DoctorDailyStatusHeader.tsx` displaying:
  1. Working schedule hours (`مواعيد الدوام: 09:00 ص - 01:00 م`)
  2. Doctor delay badge (`تأخير الطبيب: +X د تأخير` / `في الموعد`)
  3. Doctor arrival time (`وقت حضور الطبيب`)
  4. First exam start time (`وقت بدء أول كشف`)
  5. Average consultation duration (`متوسط مدة الكشف: X دقيقة`)
  6. Patient flow preview chips: In Exam (`داخل الكشف الآن`), Next Up (`المريض القادم`), and 2nd in line (`المريض التالي`)
  7. Alert banner: `في انتظار بدء أول كشف` when doctor has not yet called the first patient
- [X] T014 [US2] Integrate `DoctorDailyStatusHeader` into `src/components/admin/LiveQueueBoard.tsx`, replacing the minimal `ShiftMetricsCockpit` and ensuring visibility in both single-practitioner and all-practitioner views

**Checkpoint**: User Story 2 complete — Front desk has complete operational queue telemetry matching and exceeding legacy HMS.

---

## Phase 5: User Story 3 — Active Real-Time Waiting Timer & Zero-Minute Prevention (Priority: P2)

**Goal**: Prevent wait durations from freezing at `0 دقيقة` by driving `nowMinutes` via the reactive 30-second clinic clock hook.

**Independent Test**: Load `/admin/queue` with a patient checked in 30+ minutes ago; verify wait duration shows exact elapsed minutes (e.g. `30 دقيقة`), and advances by 1 minute after 60 seconds without page refresh.

### Implementation for User Story 3
- [X] T015 [US3] Replace static `useMemo(() => getClinicNowMinutes(), [])` in `src/components/admin/LiveQueueBoard.tsx` with dynamic `useClinicClock(30000)`
- [X] T016 [US3] Verify consultation timer in `QueueTimingStrip.tsx` for patients with status `In Examination` ticks actively (`مستمر منذ X دقيقة`)

**Checkpoint**: User Story 3 complete — All timers tick live, zero-minute freeze eliminated.

---

## Phase 6: Polish & Cross-Cutting Concerns

**Purpose**: Verification gate, regression checks, and clean code validation.

- [X] T017 [P] Run unit test suites: `pnpm test src/modules/appointments/domain/queue-card-timing.test.ts` and `pnpm test src/modules/appointments/domain/doctor-shift-telemetry.test.ts`
- [X] T018 Execute full repository verification gate: `pnpm lint && pnpm type-check && pnpm test && pnpm build`
- [X] T019 Execute validation scenarios in `specs/021-doctor-daily-status-and-queue-telemetry/quickstart.md`

---

## Dependencies & Execution Order

### Phase Dependencies
- **Phase 1 (Setup)**: No dependencies — can start immediately.
- **Phase 2 (Foundational)**: Depends on Phase 1 — BLOCKS Phase 3 and Phase 4.
- **Phase 3 (User Story 1 - P1 MVP)**: Depends on Phase 2. Can be implemented and verified independently.
- **Phase 4 (User Story 2 - P1)**: Depends on Phase 2. Can proceed in parallel with Phase 3 or sequentially.
- **Phase 5 (User Story 3 - P2)**: Depends on Phase 2 & Phase 3.
- **Phase 6 (Polish)**: Depends on all user stories being complete.

### Parallel Opportunities
```bash
# Parallel Phase 1 setup:
Task T001 (src/config/queue.ts) || Task T002 (src/copy/appointments.ts)

# Parallel Phase 2 foundation:
Task T004 (timestamp normalizer) || Task T005 (schedule repo helper)

# Parallel Card Layout updates in US1:
Task T009 (QueueRowStripCard.tsx) || Task T010 (QueueSplitTicketCard.tsx & QueuePatientCard.tsx)

# Parallel Test suites:
Task T006 (queue-card-timing.test.ts) || Task T011 (doctor-shift-telemetry.test.ts)
```

---

## Implementation Strategy

### MVP First (User Story 1)
1. Complete Setup (T001, T002) + Foundational (T003, T004, T005).
2. Complete US1 (T006-T010).
3. **STOP and VALIDATE**: Verify queue card dual-slot separation (`الموعد بعد التأخير` vs `الموعد الفعلي المتوقع`) on `/admin/queue`.

### Incremental Delivery
1. Add US2 (T011-T014) → Front-desk Doctor Daily Status Cockpit live.
2. Add US3 (T015-T016) → Real-time 30s ticking active across all waiting cards.
3. Final Polish (T017-T019) → Verification gate pass.
