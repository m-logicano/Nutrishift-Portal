---
description: "Task list for feature 016-doctor-delay-predicted-examination-time"
---

# Tasks: Dynamic Doctor Delay Telemetry & Adaptive Predicted Examination Time

**Input**: Design documents from `specs/016-doctor-delay-predicted-examination-time/`  
**Prerequisites**: `spec.md`, `plan.md`, `research.md`, `data-model.md`, `contracts/queue-delay-prediction.contract.ts`, `quickstart.md`  

---

## Phase 1: Setup (Configuration & Static Boundaries)

**Purpose**: Establish centralized bounds and labels with zero hardcoding per Rule §2.

- [x] T001 [P] Add `QUEUE_TIMING_BOUNDS` (min/max durations, window ranks, smoothing weights) and timing labels in `src/config/queue.ts`.
- [x] T002 [P] Define `QueueTimingSettingsSchema` in `src/modules/admin/clinic-settings.ts` and integrate it into `ClinicDefaultsSchema` with Zod validation.
- [x] T003 [P] Add unit test skeleton for queue delay timing engine in `src/modules/appointments/domain/queue-card-timing.test.ts`.

---

## Phase 2: Foundational (Adaptive Pacing & Chained Timing Math)

**Purpose**: Core calculation engine for doctor delay variance, pacing multiplier ($\alpha$), and chained timeline projection.

- [x] T004 Implement `calculateAdaptivePacingMultiplier(completedVisits, settings)` in `src/modules/appointments/domain/queue-card-timing.ts` with exponential smoothing and outlier clamping.
- [x] T005 Implement chained sequential timeline projection in `batchComputeQueueTimings` in `src/modules/appointments/domain/queue-card-timing.ts`, computing `slot_after_delay`, `calculated_expected_actual_slot_time`, and `delayMinutes`.
- [x] T006 Add `isInConfidenceWindow` flag (`rank <= projectionWindowRank`, default 4th in queue) and high-confidence alert labels in `src/modules/appointments/domain/queue-card-timing.ts`.
- [x] T007 [P] Implement Redis caching helpers `getDoctorPacingCache` and `setDoctorPacingCache` in `src/modules/appointments/infrastructure/queue.cache.ts`.

---

## Phase 3: User Story 1 - Accurate Projected Slot & Delay Telemetry on Queue Cards (Priority: P1) 🎯 MVP

**Goal**: Attending doctors and receptionists see scheduled slot, delay indicator, and updated projected examination time on every queue card.

**Independent Test**: Mount `QueueTimingStrip` with an appointment delayed by 25 minutes; verify it renders scheduled time, `+25 د تأخير` in amber badge, and updated time.

- [x] T008 [US1] Update `QueueTimingStrip.tsx` in `src/components/admin/queue/QueueTimingStrip.tsx` to render scheduled slot, delay indicator badge, and projected slot.
- [x] T009 [US1] Update `QueueRowStripCard.tsx` in `src/components/admin/queue/QueueRowStripCard.tsx` to display updated slot and delay badge in the row/list layout.
- [x] T010 [US1] Update `QueueSplitTicketCard.tsx` in `src/components/admin/queue/QueueSplitTicketCard.tsx` to display updated slot and delay badge in the split ticket layout.
- [x] T011 [US1] Update `QueuePatientCard.tsx` in `src/components/admin/queue/QueuePatientCard.tsx` to display updated slot and delay badge in the grid/kanban layout.

---

## Phase 4: User Story 2 - Dynamic 4th-in-Queue Notification & High-Confidence Window (Priority: P1)

**Goal**: Patients at or below the 4th queue position display a high-confidence triage badge and trigger readiness status.

**Independent Test**: Load 6 waiting patients; verify patients 1 through 4 have `isInConfidenceWindow = true` with a distinct readiness badge, while patient 5 and 6 show standard queue status.

- [x] T012 [US2] Update `QueueTimingStrip.tsx` in `src/components/admin/queue/QueueTimingStrip.tsx` to render a high-confidence readiness indicator badge when `isInConfidenceWindow` is true.
- [x] T013 [US2] Update `LiveQueueBoard.tsx` in `src/components/admin/LiveQueueBoard.tsx` to extract today's completed visits and pass them into `batchComputeQueueTimings`.
- [x] T014 [US2] Add unit tests in `src/modules/appointments/domain/queue-card-timing.test.ts` verifying the 4th-in-queue threshold flag and chained projection accuracy across 5+ patients.

---

## Phase 5: User Story 3 - Zero Hardcoding & Dynamic Settings Administration (Priority: P1)

**Goal**: Clinic administrators can adjust `projectionWindowRank`, `delayThresholdMinutes`, and `turnaroundBufferMinutes` in Clinic Settings with zero code redeployment.

**Independent Test**: Update `projectionWindowRank` from 4 to 3 in Clinic Settings; verify live queue recalculates confidence windows at rank 3 immediately.

- [x] T015 [US3] Connect `queueTimingSettings` from `initialDefaults` into `ClinicSettingsForm.tsx` in `src/components/admin/ClinicSettingsForm.tsx`, allowing administrators to tune queue timing parameters.
- [x] T016 [US3] Ensure `updateClinicDefaultsAction` in `src/actions/admin.ts` validates and persists `queueTimingSettings` to Redis and ERPNext Note storage.
- [x] T017 [US3] Add unit tests in `test/appointment-dynamic-config.test.ts` verifying `QueueTimingSettingsSchema` bounds, defaults, and validation errors.

---

## Phase 6: Polish, Verification & Quality Gate

**Purpose**: End-to-end verification and gate compliance.

- [x] T018 Run test suite: `pnpm test src/modules/appointments/domain/queue-card-timing.test.ts`.
- [x] T019 Run full verification gate: `pnpm type-check && pnpm test && pnpm build`.
- [x] T020 Commit all changes cleanly following Git conventions.

---

## Dependencies & Execution Order

### Phase Dependencies

1. **Setup (Phase 1)**: Must complete first to establish types and configuration boundaries.
2. **Foundational (Phase 2)**: Depends on Phase 1; blocks all UI and integration user stories.
3. **User Story 1 (Phase 3 - MVP)**: Depends on Phase 2 math engine.
4. **User Story 2 (Phase 4)**: Depends on Phase 3 and foundational timing data.
5. **User Story 3 (Phase 5)**: Can proceed in parallel with Phase 4 once Phase 1 schemas exist.
6. **Polish (Phase 6)**: Runs after all user stories are complete.

### Parallel Opportunities

- Within Phase 1: T001, T002, and T003 can run in parallel (different files).
- Within Phase 3: T008, T009, T010, and T011 can be worked on in parallel (separate component files).
- Within Phase 5: T015, T016, and T017 can run in parallel with Phase 4 tasks.

---

## Implementation Strategy

### MVP First (User Story 1 Only)
1. Complete Phase 1: Setup (`src/config/queue.ts`, `clinic-settings.ts`).
2. Complete Phase 2: Foundational (`queue-card-timing.ts` chained math).
3. Complete Phase 3: User Story 1 (Cards render scheduled vs projected slot & delay).
4. **Validate**: Verify queue cards show real-time updated slot and delay badge.

### Incremental Delivery
1. Foundation & Math $\to$ Accurate sequential timeline.
2. User Story 1 $\to$ Visual delay telemetry across all 3 card layouts (Bento, Row, Ticket).
3. User Story 2 $\to$ 4th-in-queue high-confidence badge & triage readiness.
4. User Story 3 $\to$ Clinic Settings UI controls for buffer and rank thresholds.
5. Quality Gate $\to$ 0 TypeScript errors, 100% green tests, production build passing.
