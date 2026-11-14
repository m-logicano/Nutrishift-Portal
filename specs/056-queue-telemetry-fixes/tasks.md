---
description: "Execution task list for 056-queue-telemetry-fixes"
---

# Tasks: Queue Telemetry Accuracy, Examination Entry Tracking, Split-Shift Active Window Resolution & Fail-Loud Alignment

**Input**: Design documents from `specs/056-queue-telemetry-fixes/`
**Prerequisites**: [`plan.md`](./plan.md), [`spec.md`](./spec.md), [`research.md`](./research.md), [`data-model.md`](./data-model.md), [`contracts/queue-telemetry-fix.contract.ts`](./contracts/queue-telemetry-fix.contract.ts), [`quickstart.md`](./quickstart.md)

**Tests**: Explicit TDD and regression unit/component verification is required across domain calculators, repository snapshot error handling, and queue UI cards before completion.

**Organization**: Tasks are structured across Setup (centralized copy & canonical runtime contracts), Foundational domain/repository infrastructure, independently verifiable User Stories (`US1`, `US2`, `US3`), and final Polish/Cross-Reference/Quality Gate.

## Format: `[ID] [P?] [Story] Description`

- **[P]**: Parallelizable task (distinct files, no incomplete blocking dependencies)
- **[US1|US2|US3]**: User story traceability from `specs/056-queue-telemetry-fixes/spec.md`

---

## Phase 1: Setup — Centralized Configuration, Canonical Contracts & Boundary Hygiene

**Purpose**: Eliminate runtime imports from `specs/025`, centralize missing queue labels/thresholds in `src/config/queue.ts`, and eliminate dead `custom_*` / `any` boundaries.

- [X] T001 Centralize missing queue labels (`roomEntryTime: 'وقت الدخول'`, `activeSession: 'جلسة نشطة'`, `kpiTotalTodayAppointments: 'إجمالي مواعيد اليوم'`, `missingExamStartTimeNotice`, `missingExamStartBadge`, `scheduleConfigAlertTitle`, `statusInExam`, `statusWaiting`, `noArrivalRecorded`) and confirm `defaultDelayThresholdMinutes: 10` in `src/config/queue.ts`
- [X] T002 [P] Create canonical runtime Zod schemas and domain contracts (`WorkingWindowSchema`, `PractitionerScheduleSnapshotSchema`, `AppointmentTransitionTimestampsSchema`, `DoctorDutyTelemetrySchema`, `PatientTvDisplayStateSchema`, `DoctorShiftStatus`, `mapShiftStatusToOperationalStatus`) in `src/modules/appointments/domain/queue-telemetry-contracts.ts`
- [X] T003 [P] Re-export canonical contracts via `src/types/queue-display.ts` and update runtime imports off `specs/025` in `src/actions/queue-display.ts`, `src/components/admin/queue/DoctorDutyTelemetryCard.tsx`, `src/components/admin/queue/DoctorDutyTelemetryCard.test.tsx`, `src/components/tv/PatientTvDualHubView.tsx`, `src/components/tv/TvHeroTicketCard.tsx`, `src/components/tv/TvNextInLineCard.tsx`, and `src/components/tv/TvUpcomingQueueList.tsx`
- [X] T004 [P] Export `DeskAppointmentDocSchema` and remove dead unqueried `custom_slot_after_delay` / `custom_updated_slot` mappings in `src/modules/admin/appointment-desk.ts`; replace `erpnext.get<any>(..., z.any())` with typed Zod extension and remove `err: any` in `src/actions/admin.ts`

---

## Phase 2: Foundational — Mutation Timestamp Propagation & Clinic Clock Helpers

**Purpose**: Ensure server mutations return authoritative `Africa/Cairo` timestamps and schedule repositories expose non-silent snapshots cleanly before UI integration.

- [X] T005 Update `AppointmentStatusUpdateResult` (`success: boolean; updatedFields?: AppointmentTransitionTimestamps`) in `src/modules/admin/appointment-desk.ts` (`updateAppointmentStatus`) and return validated `updatedFields` (`examinationStartTime`, `checkInTimestamp`, `examinationEndTime`, `clinicalStatus`) from `updateAppointmentStatusAction` in `src/actions/admin.ts`
- [X] T006 Export shared queue domain timing & transition types (`AppointmentTransitionTimestamps`, `ClinicalStatus`, `PractitionerScheduleSnapshot`, `ScheduleBoundsEntry`) in `src/modules/appointments/domain/appointment.types.ts`

**Checkpoint**: Canonical runtime contracts, strict Zod boundaries, centralized labels, and mutation timestamp return payloads are ready for story implementation.

---

## Phase 3: User Story 1 — Accurate Examination Entry Time, Consultation Timer & Uniform In-Exam Card Telemetry (Priority: P1) 🎯 MVP

**Goal**: Separate reception check-in (`checkInTimestamp` -> `وقت الحضور`) from room admission (`examinationStartTime` -> `وقت الدخول`), compute `مدة الكشف`, `currentPatientInExam`, and `activeExamExpectedFinishMinutes` strictly from `examinationStartTime`, suppress pre-admission ETA tiles uniformly across all 3 card layouts (`bento`, `row`, `ticket`), and apply returned mutation timestamps optimistically in `LiveQueueBoard`.

**Independent Test**: `pnpm test src/modules/appointments/domain/queue-card-timing.test.ts` + Scenario A of `specs/056-queue-telemetry-fixes/quickstart.md`.

### Tests for User Story 1 (TDD First)

- [X] T007 [P] [US1] Add unit regression tests in `src/modules/appointments/domain/queue-card-timing.test.ts` verifying `In Examination` at `21:01` with `checkInTimestamp = '2026-11-11 13:36:00'` and `examinationStartTime = '2026-11-11 21:00:00'` yields `arrivalTimeFormatted = '01:36 م'`, `examinationStartTimeFormatted = '09:00 م'`, and `consultationElapsedMinutes = 1` (never `445`)
- [X] T008 [P] [US1] Add unit regression test in `src/modules/appointments/domain/doctor-shift-telemetry.test.ts` verifying `currentPatientInExam` uses `cur.examinationStartTime` (not `cur.checkInTimestamp`) for elapsed minutes and entry formatting
- [X] T009 [P] [US1] Create `src/components/admin/queue/QueueCardTimingTiles.test.ts` verifying uniform `In Examination` vs `Waiting` tile projection across card layouts (suppressing `slot_after_delay` & `updatedSlotFormatted` when `In Examination` and exposing `arrivalTimeFormatted` + `examinationStartTimeFormatted`)

### Implementation for User Story 1

- [X] T010 [US1] Extend `QueueTimingAppointmentInput`, `QueueCardTimingData` (`rawExaminationStartTime`, `examinationStartTimeFormatted`, `missingExamStartWarning`), `computeQueueCardTiming`, and `batchComputeQueueTimings` in `src/modules/appointments/domain/queue-card-timing.ts` to compute `In Examination` entry/elapsed time strictly from `examinationStartTime` without falling back to `checkInTimestamp` or `scheduledMinutes`
- [X] T011 [US1] Create shared helper module `src/components/admin/queue/QueueCardTimingTiles.ts` defining unified `Waiting` vs `In Examination` timing tile view-models and LTR delay formatting props consumed by all 3 card layouts
- [X] T012 [P] [US1] Update `QueueTimingStrip.tsx`, `QueuePatientCard.tsx`, `QueueRowStripCard.tsx`, and `QueueSplitTicketCard.tsx` under `src/components/admin/queue/` to consume `QueueCardTimingTiles.ts` and `QUEUE_CONFIG.labels`, displaying identical `الموعد الأصلي`, `وقت الحضور`, `وقت الدخول`, and live `مدة الكشف` while hiding `الموعد بعد التأخير` and `الموعد الفعلي المتوقع` when `isInExamination`
- [X] T013 [US1] Update `LiveQueueBoard.tsx` (`act()`, `handleReturnToWaiting()`, `activeExamExpectedFinishMinutes`, fallback `computeQueueCardTiming` args) to apply returned `res.updatedFields` (`examinationStartTime`, `checkInTimestamp`, `examinationEndTime`, `clinicalStatus`) optimistically on success and anchor `activeExamExpectedFinishMinutes` on `first.examinationStartTime`

**Checkpoint**: User Story 1 independently resolves `445/446 دقيقة`, duplicate `1:36 م`, optimistic immediate admission, and 3-layout parity.

---

## Phase 4: User Story 2 — Active Split-Shift Window Resolution, Doctor Delay Wiring & Cockpit Fidelity (Priority: P1)

**Goal**: Resolve the currently active shift window (`resolveActiveShiftWindow`) instead of collapsing dawn `01:00–05:00` with evening `09:00–23:59`, wire `doctorDelayMinutes` before `waitingTimings` / `inExamTimings` in `LiveQueueBoard.tsx`, map `DoctorShiftStatus` exhaustively to `DoctorOperationalStatus`, isolate signed `+` delay badges with `dir="ltr"`, and fix KPI 1 (`إجمالي مواعيد اليوم`).

**Independent Test**: `pnpm test src/modules/appointments/domain/doctor-shift-telemetry.test.ts src/components/admin/queue/DoctorDutyTelemetryCard.test.tsx` + Scenarios B & C of `specs/056-queue-telemetry-fixes/quickstart.md`.

### Tests for User Story 2 (TDD First)

- [X] T014 [P] [US2] Add regression tests in `src/modules/appointments/domain/doctor-shift-telemetry.test.ts` covering split shifts (`01:00–05:00` + `09:00–23:59`) at `21:01` (`09:00–23:59` active window, zero 20h false delay), mid-gap `07:30` (`not_started` for upcoming `09:00` window), midnight `toTime: '00:00'` (`1440` normalization), and closed dawn visits not poisoning active evening shift delay
- [X] T015 [P] [US2] Add assertions in `src/components/admin/queue/DoctorDutyTelemetryCard.test.tsx` verifying `dir="ltr"` isolation on `doctorDelayFormatted` and operational status rendering (`duty_ended`, `break`, `delayed`, `in_consultation`) while preserving all existing required Arabic text markers

### Implementation for User Story 2

- [X] T016 [US2] Implement `resolveActiveShiftWindow(windows, nowMinutes, appointments)` and active-window filtering of `firstExamStartTime` / `doctorDelayMinutes` in `src/modules/appointments/domain/doctor-shift-telemetry.ts`, updating `currentPatientInExam` (from T008/T010) and supporting `currentWindowStart` alignment cleanly
- [X] T017 [US2] Add `getPractitionerDayScheduleSnapshot(practitionerId, isoDate, nowMinutes)` in `src/modules/appointments/infrastructure/schedule.repo.ts` preserving sorted `WorkingWindow[]` and resolved `activeBounds` via `resolveActiveShiftWindow`, while keeping backwards-compatible `getDoctorScheduleBounds(windows)` for existing callers/tests
- [X] T018 [US2] Update `src/app/admin/queue/page.tsx` and `src/actions/queue-display.ts` to consume `getPractitionerDayScheduleSnapshot` (using `getClinicNowMinutes()` in `queue-display.ts`), passing `practitionerScheduleSnapshots` / `scheduleErrors` cleanly into `LiveQueueBoard`
- [X] T019 [US2] Reorder memo evaluation in `src/components/admin/LiveQueueBoard.tsx` (`currentScheduleBounds` -> `doctorShiftTelemetry` -> `activeExamExpectedFinishMinutes` / `waitingTimings` / `inExamTimings`), wire `doctorDelayMinutes` into all batch & fallback timing calls, resolve `'all'` practitioner active shift windows without dawn collapse, replace hardcoded L514 status with `mapShiftStatusToOperationalStatus`, and update KPI 1 label to `QUEUE_CONFIG.labels.kpiTotalTodayAppointments`
- [X] T020 [P] [US2] Apply `<span dir="ltr" className="inline-block tabular-nums">` isolation to signed `+` delay badges in `src/components/admin/queue/DoctorDutyTelemetryCard.tsx`, `QueueTimingStrip.tsx`, `QueueRowStripCard.tsx`, and `QueueSplitTicketCard.tsx`

**Checkpoint**: Split-shift doctors no longer show `20+ س`, waiting cards reflect `الموعد بعد التأخير` accurately, `+` signs remain intact in RTL, cockpit reflects actual shift state, and KPI 1 distinguishes total appointments from waiting count.

---

## Phase 5: User Story 3 — Fail-Loud Diagnostics, Threshold Alignment & Non-Silent Error Handling (Priority: P1)

**Goal**: Eliminate silent `catch` blocks and fake duration/delay fallbacks across repositories, calculators, and UI, surface explicit practitioner schedule / missing exam-start warnings, unify the `10`-minute delay threshold bound (`QUEUE_TIMING_BOUNDS.defaultDelayThresholdMinutes`), and align `resolveWaitingSeverity` boundaries cleanly.

**Independent Test**: `pnpm test src/modules/appointments/domain/queue-card-timing.test.ts` + Scenario D of `specs/056-queue-telemetry-fixes/quickstart.md`.

### Tests for User Story 3 (TDD First)

- [X] T021 [P] [US3] Add Fail-Loud regression tests in `src/modules/appointments/domain/queue-card-timing.test.ts` for: (a) `In Examination` missing `examinationStartTime` returning `missingExamStartWarning: true` and `consultationElapsedMinutes: undefined` without falling back to `checkInTimestamp`/`scheduledMinutes`; (b) default `delayThresholdMinutes` reading `10` (`QUEUE_TIMING_BOUNDS.defaultDelayThresholdMinutes`) instead of `15`; (c) strict invalid/corrupted time format failure & aligned waiting severity boundary (`elapsedWaitMinutes <= normalMinutes` or documented `< normalMinutes`)
- [X] T022 [P] [US3] Add Fail-Loud test in `src/modules/appointments/infrastructure/__tests__/schedule-sync.test.ts` verifying `getPractitionerDayScheduleSnapshot` captures and exposes `configurationError` when a practitioner lacks a linked schedule (`ConfigurationError`) instead of silently returning null

### Implementation for User Story 3

- [X] T023 [US3] Update `src/modules/appointments/domain/queue-card-timing.ts` to replace `?? 15` with `QUEUE_TIMING_BOUNDS.defaultDelayThresholdMinutes` (`10`), align `resolveWaitingSeverity` boundary consistency, eliminate silent fallback to `checkInMinutes ?? scheduledMinutes` for active examinations, and explicitly surface `missingExamStartWarning`
- [X] T024 [US3] Surface Fail-Loud UI diagnostic banners in `src/components/admin/LiveQueueBoard.tsx` and `src/components/admin/queue/DoctorDutyTelemetryCard.tsx` when `scheduleErrors` contains an unlinked/failed practitioner schedule or when active `In Examination` rows report `missingExamStartWarning`, plus explicit error state when `act()` / `handleReturnToWaiting()` fails
- [X] T025 [US3] Ensure `schedule.repo.ts`, `src/app/admin/queue/page.tsx`, and `src/actions/queue-display.ts` log structured context and propagate non-silent `configurationError` metadata with zero empty `catch {}` blocks

**Checkpoint**: Silent fallbacks and empty catch blocks are eliminated across schedule resolution, exam timing, and queue mutations.

---

## Phase 6: Polish, Historical Spec Cross-Reference & Final Quality Gate

**Purpose**: Verify end-to-end compliance with `.specify/memory/constitution.md`, cross-reference historical queue specs, and execute the full verification gate.

- [X] T026 [P] Append cross-reference fix notices citing `specs/056-queue-telemetry-fixes` in `specs/014-queue-operational-refactor/spec.md`, `specs/021-doctor-daily-status-and-queue-telemetry/spec.md`, and `specs/036-doctor-duty-telemetry/spec.md` without deleting historical spec history
- [X] T027 Validate all acceptance scenarios in `specs/056-queue-telemetry-fixes/quickstart.md` via Vitest suites and verify zero runtime imports from `specs/` remain in `src/`
- [X] T028 Run full mandatory verification gate: `pnpm lint && pnpm type-check && pnpm test && pnpm build` and confirm clean exit `0` across all checks before completion

---

## Dependencies & Execution Order

### Phase Dependencies
- **Phase 1 (Setup)**: No prerequisites — run immediately (`T001–T004` parallelizable after/alongside `T001`).
- **Phase 2 (Foundational)**: Depends on `T002`/`T004` contracts (`T005–T006`). Blocks mutation sync and domain typing cleanly.
- **Phase 3 (US1)** & **Phase 4 (US2)** & **Phase 5 (US3)**: All build upon Phase 1 & Phase 2.
  - Domain TDD tests (`T007–T009`, `T014–T015`, `T021–T022`) execute before/alongside domain implementation (`T010`, `T016`, `T023`).
  - `LiveQueueBoard.tsx` updates (`T013`, `T019`, `T024`) consolidate cleanly in sequential edits against the single board file.
  - Card components (`T012`, `T020`) consolidate cleanly around `QueueCardTimingTiles.ts` (`T011`).
- **Phase 6 (Polish & Gate)**: Executes only after all implementation & unit tests pass.

### Parallel Opportunities
- `T002`, `T003`, `T004` touch separate files and can run in parallel.
- `T007`, `T008`, `T009`, `T014`, `T015`, `T021`, `T022` test suites can be written together before running domain implementations.
- `T026` documentation cross-references can run alongside final polish before `T028`.
