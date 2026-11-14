# Implementation Plan: Queue Telemetry Accuracy, Examination Entry Tracking, Split-Shift Active Window Resolution & Fail-Loud Alignment

**Branch**: `056-queue-telemetry-fixes` | **Date**: 2026-11-11 | **Spec**: [`specs/056-queue-telemetry-fixes/spec.md`](./spec.md)

**Input**: Feature specification from [`specs/056-queue-telemetry-fixes/spec.md`](./spec.md), synthesized from live `/admin/queue` telemetry failure analysis and cross-artifact `/speckit-analyze` remediation audit across features `010`, `012`, `014`, `016`, `021`, `025`, `036`, and `044`.

---

## Summary

Remediates six interlocking defects causing invalid clinical telemetry on `/admin/queue` (such as `مدة الكشف: 445/446 دقيقة`, `وقت الدخول: 1:36 م`, `الموعد الفعلي المتوقع: 1:36 م`, `الموعد بعد التأخير: 4:00 م`, false `20+ س 1 د تأخير`, and misleading `5 اجمالي المنتظرين`) while resolving Constitution compliance gaps:

1. **Separate Reception Arrival from Examination Entry (`examinationStartTime` vs `checkInTimestamp`)**: Extend `QueueCardTimingData`, `QueueTimingComputationInput`, `batchComputeQueueTimings`, `LiveQueueBoard.activeExamExpectedFinishMinutes`, and `computeDoctorShiftTelemetry.currentPatientInExam` to compute `وقت الدخول`, `مدة الكشف`, and active-exam finish exclusively from `examinationStartTime`. Return server `Africa/Cairo` timestamps from `updateAppointmentStatus` / `updateAppointmentStatusAction` so optimistic local state in `LiveQueueBoard` updates immediately upon admission.
2. **Unify All 3 Queue Card Layouts (`bento`, `row`, `ticket`)**: Extract a shared presentation helper and enforce one rule: `In Examination` displays `الموعد الأصلي`, `وقت الحضور`, `وقت الدخول`, and `مدة الكشف` while hiding pre-admission ETA tiles (`الموعد بعد التأخير`, `الموعد الفعلي المتوقع`).
3. **Wire `doctorDelayMinutes` Before Batch Waiting Timings**: Compute `currentScheduleBounds` and `doctorShiftTelemetry` before `activeExamExpectedFinishMinutes` / `waitingTimings` / `inExamTimings` in `LiveQueueBoard.tsx`, passing `doctorDelayMinutes` to every waiting calculation and fallback call.
4. **Resolve Active Shift Window for Split Shifts (`044` Integration)**: Replace collapsed `[windows[0].fromTime, windows[last].toTime]` bounds with structured `WorkingWindow[]` and pure `resolveActiveShiftWindow()` logic across `schedule.repo.ts`, `LiveQueueBoard.tsx` (both single-doctor and `'all'` modes), `doctor-shift-telemetry.ts`, and `queue-display.ts` so dawn shifts (`01:00–05:00`) do not poison evening shifts (`09:00–23:59` at `21:01`).
5. **Enforce Fail-Loud Error Handling & Centralized Copy/Schemas**: Eliminate silent `catch` blocks (`schedule.repo.ts`, `queue/page.tsx`, `queue-display.ts`) and fake fallback duration synthesis (`checkInMinutes ?? scheduledMinutes`), isolate RTL signed delay badges (`dir="ltr"`), centralize UI labels & `10`-minute delay threshold in `src/config/queue.ts`, replace `z.any()` in `src/actions/admin.ts`, clean up phantom unqueried `custom_*` fields in `appointment-desk.ts`, and move shared runtime telemetry contracts into `src/`.

---

## Technical Context

**Language/Version**: TypeScript 5.x (`strict: true`), Node.js 24.x  
**Primary Dependencies**: Next.js 16 (App Router), React 19, Zod, Tailwind CSS, Lucide React  
**Storage**: ERPNext Healthcare v15 (MariaDB `YYYY-MM-DD HH:mm:ss` in `Africa/Cairo`), Redis 6379  
**Testing**: Vitest (`pnpm test`), ESLint (`pnpm lint`), TypeScript (`pnpm type-check`), Next.js production build (`pnpm build`)  
**Target Platform**: Clinic Reception & Doctor Web Portal (`/admin/queue`), TV Queue Signage (`getLiveTvQueueDataAction`)  
**Project Type**: Full-stack Healthcare SaaS Web Application  
**Performance Goals**: Pure in-memory timing & active-window calculators remain `< 5ms` per queue batch with zero extra ERPNext network calls.  
**Constraints**: Zero `any`; zero hardcoded UI strings/thresholds; MariaDB datetime format `YYYY-MM-DD HH:mm:ss` (`Africa/Cairo`); preserve existing passing assertions in `DoctorDutyTelemetryCard.test.tsx`.  
**Scale/Scope**: Touches 10–14 source files across queue domain/infrastructure/actions/components plus co-located unit & component regression tests.

---

## Constitution Check

*GATE: Evaluated both pre-design (against [constitution.md](file:///c:/wamp64/www/Nutrishift-Portal/.specify/memory/constitution.md)) and post-design after authoring `research.md`, `data-model.md`, and `contracts/`.*

| Principle | Pre-Design Status | Post-Design Verification |
|---|---|---|
| **I. Fail Loud (Never Silent Fallbacks)** | ✅ PASS | Designed out silent `catch` in `schedule.repo.ts` L167, `page.tsx` L25, and `queue-display.ts` L49 via `PractitionerScheduleSnapshot.configurationError` surfaced in UI banners; banned fabricating `In Examination` elapsed time from `checkInTimestamp` (`missingExamStartWarning = true`). |
| **II. No Hardcoded Values** | ✅ PASS | Replaced inline `?? 15` (`queue-card-timing.ts` L357) with `QUEUE_TIMING_BOUNDS.defaultDelayThresholdMinutes` (`10`), moved inline card labels (`وقت الدخول`, KPI 1 `إجمالي مواعيد اليوم`, status tags) to `src/config/queue.ts` / `src/copy/`. Preserved tested markers or coordinated test updates cleanly. |
| **III. Plan Before Act** | ✅ PASS | Full `spec.md`, `research.md`, `data-model.md`, `contracts/`, `quickstart.md`, and `plan.md` authored prior to `/speckit-tasks` or code edits. |
| **IV. Non-Destructive External Integration** | ✅ PASS | Reuses existing `custom_check_in_timestamp`, `custom_examination_start_time`, and `custom_examination_end_time` ERPNext custom fields in `YYYY-MM-DD HH:mm:ss`; removes unqueried phantom `custom_slot_after_delay` / `custom_updated_slot` mappings in `appointment-desk.ts`. |
| **V. SOLID & View-Component Separation** | ✅ PASS | Extracts pure domain helpers (`resolveActiveShiftWindow`, `mapShiftStatusToOperationalStatus`), unifies duplicated 3-card JSX logic via shared helper/contract, and decouples runtime code from `../../../../specs/` imports using `src/modules/appointments/domain/` + `src/types/queue-display.ts`. |
| **VI. Strict Type Safety & Boundary Validation** | ✅ PASS | Eliminates `erpnext.get<any>(..., z.any())` & `err: any` in `src/actions/admin.ts` by reusing/extending `DeskAppointmentDocSchema` (`QuickCardAppointmentDocSchema`); validates transition timestamp return contract via Zod. |
| **VII. Test-Driven Verification & Quality Gate** | ✅ PASS | Targets new unit tests for every defect (`examinationStartTime` vs `checkInTimestamp`, missing exam-start warning, split-shift active window at `21:01`, delay propagation, RTL & status mapping) plus full gate `pnpm lint && pnpm type-check && pnpm test && pnpm build`. |

*(Zero Constitution violations remain; Complexity Tracking table not needed.)*

---

## Project Structure

### Documentation (this feature)

```text
specs/056-queue-telemetry-fixes/
├── spec.md                                     # Consolidated bug & Constitution fix specification
├── plan.md                                     # This file (/speckit-plan output)
├── research.md                                 # Root-cause resolution decisions & caller impact scan
├── data-model.md                               # Updated domain entities, invariants & In-Exam matrix
├── quickstart.md                               # Reproducible verification scenarios & commands
└── contracts/
    └── queue-telemetry-fix.contract.ts         # Zod contracts for schedule snapshots, mutations & status mapping
```

### Source Code (affected repository paths)

```text
src/
├── config/
│   └── queue.ts                                # Add roomEntryTime, kpiTotalAppointments, missingExamStartTime labels
├── types/
│   └── queue-display.ts                        # Re-export canonical domain contracts without specs/ coupling
├── modules/
│   ├── admin/
│   │   └── appointment-desk.ts                 # Export DeskAppointmentDocSchema; remove unqueried slot fields; return timestamps on updateAppointmentStatus
│   └── appointments/
│       ├── domain/
│       │   ├── appointment.types.ts            # Shared TransitionTimestampPayload & ClinicalStatus contract types
│       │   ├── queue-card-timing.ts            # Support examinationStartTime, missingExamStartWarning, 10m threshold bound, LTR-safe delay helpers
│       │   ├── queue-card-timing.test.ts       # Regression tests: checkIn 13:36 + examStart 21:01, missing examStart warning, severity boundary
│       │   ├── doctor-shift-telemetry.ts       # Canonical contract, resolveActiveShiftWindow(), active-window filter, cur.examinationStartTime
│       │   ├── doctor-shift-telemetry.test.ts  # Regression tests: 01:00-05:00 + 09:00-23:59 at 21:01, currentPatientInExam entry time
│       │   └── queue-telemetry-contracts.ts    # Canonical Zod schemas replacing runtime imports from specs/025
│       └── infrastructure/
│           └── schedule.repo.ts                # Non-silent getPractitionerDayScheduleSnapshot() returning WorkingWindow[] + error details
├── actions/
│   ├── admin.ts                                # Return updatedFields from updateAppointmentStatusAction; replace z.any() with QuickCardAppointmentDocSchema
│   └── queue-display.ts                        # Consume getPractitionerDayScheduleSnapshot() + getClinicNowMinutes() + canonical domain contracts
└── components/
    └── admin/
        ├── LiveQueueBoard.tsx                  # Compute shift telemetry before batch timings; pass doctorDelayMinutes; apply optimistic updatedFields; active window 'all' aggregation; Fail-Loud schedule alert; mapShiftStatusToOperationalStatus; KPI 1 label
        └── queue/
            ├── QueueCardTimingTiles.tsx        # Shared helper/presenter logic enforcing uniform Waiting vs In-Exam tile contract
            ├── QueueTimingStrip.tsx            # Consume centralized labels + uniform In-Exam view + dir="ltr" delay badges
            ├── QueuePatientCard.tsx            # Consume centralized labels; delegate timing cleanly
            ├── QueueRowStripCard.tsx           # Consume centralized labels + uniform In-Exam view + dir="ltr" delay badges
            ├── QueueSplitTicketCard.tsx        # Consume centralized labels + uniform In-Exam view + dir="ltr" delay badges
            ├── DoctorDutyTelemetryCard.tsx     # Import types from src/; dir="ltr" delay token; surface configurationError warning
            └── DoctorDutyTelemetryCard.test.tsx# Update contract import path + add RTL/error warning assertions
```

**Structure Decision**: Next.js 16 single full-stack portal layout preserving Domain (`src/modules/appointments/domain/`), Infrastructure (`src/modules/appointments/infrastructure/`, `src/modules/admin/`), Server Actions (`src/actions/`), Centralized Config (`src/config/queue.ts`), and Reusable Queue Widgets (`src/components/admin/queue/`).

---

## Phased Implementation Strategy

### Phase 1: Centralized Configuration, Contracts & Boundary Hygiene (`C2`, `C3`, `C4`, `D1`)
1. Update [`src/config/queue.ts`](file:///c:/wamp64/www/Nutrishift-Portal/src/config/queue.ts) with centralized labels (`roomEntryTime: 'وقت الدخول'`, `activeSession: 'جلسة نشطة'`, `kpiTotalTodayAppointments: 'إجمالي مواعيد اليوم'`, `missingExamStartTimeNotice`, `scheduleConfigAlertTitle`) and ensure `QUEUE_TIMING_BOUNDS.defaultDelayThresholdMinutes` (`10`) is used consistently.
2. Create [`src/modules/appointments/domain/queue-telemetry-contracts.ts`](file:///c:/wamp64/www/Nutrishift-Portal/src/modules/appointments/domain/queue-telemetry-contracts.ts) holding canonical Zod schemas (`DoctorDutyTelemetrySchema`, `PractitionerScheduleSnapshotSchema`, `AppointmentTransitionTimestampsSchema`, `DoctorShiftStatus`, `mapShiftStatusToOperationalStatus`), re-exported by [`src/types/queue-display.ts`](file:///c:/wamp64/www/Nutrishift-Portal/src/types/queue-display.ts), decoupling runtime components/actions from `../../../../specs/`.
3. Export `DeskAppointmentDocSchema` in [`src/modules/admin/appointment-desk.ts`](file:///c:/wamp64/www/Nutrishift-Portal/src/modules/admin/appointment-desk.ts), remove dead unqueried `custom_slot_after_delay` / `custom_updated_slot` fields from `DeskAppointmentDocSchema` & `TodayAppointmentItem` mapper, and replace `erpnext.get<any>(..., z.any())` + `err: any` in [`src/actions/admin.ts`](file:///c:/wamp64/www/Nutrishift-Portal/src/actions/admin.ts) (`getPatientQuickCardDataAction`).

### Phase 2: Pure Domain Calculators & Active Split-Shift Window Resolver (`U1`, `A1`, `G3`, `I2`, `I4`, `C1`)
1. Update [`src/modules/appointments/domain/queue-card-timing.ts`](file:///c:/wamp64/www/Nutrishift-Portal/src/modules/appointments/domain/queue-card-timing.ts):
   - Accept `examinationStartTime?: string | null` and `examinationEndTime?: string | null` on `QueueTimingComputationInput['appointment']` and `batchComputeQueueTimings`.
   - When `status === 'In Examination'`: derive `examinationStartTimeFormatted` & `consultationElapsedMinutes` strictly from `examinationStartTime`. Set `missingExamStartWarning = true` and `undefined` duration if missing/invalid (never fall back to `checkInTimestamp` / `scheduledMinutes`).
   - Replace hardcoded `?? 15` threshold fallback with `QUEUE_TIMING_BOUNDS.defaultDelayThresholdMinutes` (`10`); align `resolveWaitingSeverity` `<` / `<=` rule cleanly and make `timeStringToMinutes` fail loud or validate strictly without silent masking.
2. Update [`src/modules/appointments/domain/doctor-shift-telemetry.ts`](file:///c:/wamp64/www/Nutrishift-Portal/src/modules/appointments/domain/doctor-shift-telemetry.ts):
   - Add pure `resolveActiveShiftWindow(windows: WorkingWindow[], nowMinutes: number, appointments?: TodayAppointmentItem[])` normalizing `'00:00'` end to `1440`.
   - Fix `currentPatientInExam` (L230–253) to derive `entryMin` & `durationElapsedMinutes` strictly from `cur.examinationStartTime` (setting `undefined` / Fail-Loud state if missing rather than reading `cur.checkInTimestamp`).
   - Scope `firstExamStartTime` & `doctorDelayMinutes` to the active window so completed dawn (`01:00–05:00`) consultations or ended dawn start times do not distort an active evening (`09:00–23:59`) shift.

### Phase 3: Repository Fail-Loud & Mutation Timestamp Propagation (`U2`, `C1`, `G3`)
1. Enhance [`src/modules/appointments/infrastructure/schedule.repo.ts`](file:///c:/wamp64/www/Nutrishift-Portal/src/modules/appointments/infrastructure/schedule.repo.ts) with `getPractitionerDayScheduleSnapshot(practitionerId, isoDate)` returning full sorted `WorkingWindow[]` and explicit `configurationError` instead of swallowing `ConfigurationError` in silent `catch` blocks. Resolve `activeBounds` via `resolveActiveShiftWindow(...)` using `getClinicNowMinutes()` rather than naive `windows[0].fromTime`–`windows[last].toTime`.
2. Update [`src/app/admin/queue/page.tsx`](file:///c:/wamp64/www/Nutrishift-Portal/src/app/admin/queue/page.tsx) and [`src/actions/queue-display.ts`](file:///c:/wamp64/www/Nutrishift-Portal/src/actions/queue-display.ts) to consume `getPractitionerDayScheduleSnapshot`, preserve `WorkingWindow[]` + `scheduleErrors`, and anchor `queue-display.ts` `nowMinutes` to `getClinicNowMinutes()`.
3. Update `updateAppointmentStatus` (`appointment-desk.ts`) and `updateAppointmentStatusAction` (`actions/admin.ts`) to return `updatedFields` containing the exact Cairo `YYYY-MM-DD HH:mm:ss` timestamp(s) written to ERPNext (`examinationStartTime`, `checkInTimestamp`, `examinationEndTime`, `clinicalStatus`).

### Phase 4: `LiveQueueBoard` Orchestration & Uniform 3-Card Telemetry (`D2`, `G1`, `I3`, `U3`, `A2`)
1. Update [`src/components/admin/LiveQueueBoard.tsx`](file:///c:/wamp64/www/Nutrishift-Portal/src/components/admin/LiveQueueBoard.tsx):
   - Apply `res.updatedFields` optimistically on success inside `act()` and `handleReturnToWaiting()`.
   - Reorder memo hooks: compute `currentScheduleBounds` (resolving active shift window across `'all'` practitioners or single practitioner) and `doctorShiftTelemetry` **first**, then pass `doctorDelayMinutes: doctorShiftTelemetry.doctorDelayMinutes` to `waitingTimings`, `inExamTimings`, and fallback `computeQueueCardTiming` calls.
   - Update `activeExamExpectedFinishMinutes` (L355) to anchor on `first.examinationStartTime` (with safe baseline fallback if warning active, never `first.checkInTimestamp`).
   - Replace L514 `isDelayed ? 'delayed' : 'in_consultation'` with `mapShiftStatusToOperationalStatus(doctorShiftTelemetry.status, isDelayed)`.
   - Surface visible Fail-Loud banner when `scheduleErrors` is non-empty for selected practitioner(s) or when active `In Examination` cards trigger `missingExamStartWarning`.
   - Relabel KPI 1 (`totalToday`) via `QUEUE_CONFIG.labels.kpiTotalTodayAppointments` (`'إجمالي مواعيد اليوم'`).
2. Enforce identical `Waiting` vs `In Examination` rendering across [`QueueTimingStrip.tsx`](file:///c:/wamp64/www/Nutrishift-Portal/src/components/admin/queue/QueueTimingStrip.tsx), [`QueueRowStripCard.tsx`](file:///c:/wamp64/www/Nutrishift-Portal/src/components/admin/queue/QueueRowStripCard.tsx), [`QueueSplitTicketCard.tsx`](file:///c:/wamp64/www/Nutrishift-Portal/src/components/admin/queue/QueueSplitTicketCard.tsx), and [`QueuePatientCard.tsx`](file:///c:/wamp64/www/Nutrishift-Portal/src/components/admin/queue/QueuePatientCard.tsx):
   - Use shared tile definitions so all 3 layouts show `الموعد الأصلي`, `وقت الحضور`, `وقت الدخول` (`examinationStartTimeFormatted` or missing-timestamp warning badge), and `مدة الكشف`, hiding `الموعد بعد التأخير` & `الموعد الفعلي المتوقع` when `isInExamination`.
   - Wrap signed delay pills (`doctorDelayLabel`, `delayLabel`, `telemetry.doctorDelayFormatted`) with `<span dir="ltr" className="inline-block tabular-nums">` in cards & [`DoctorDutyTelemetryCard.tsx`](file:///c:/wamp64/www/Nutrishift-Portal/src/components/admin/queue/DoctorDutyTelemetryCard.tsx).

### Phase 5: Regression Test Suite & Historical Spec Cross-Reference (`G4`, `C5`, Verification Gate)
1. Backfill unit and component tests in `queue-card-timing.test.ts`, `doctor-shift-telemetry.test.ts`, and `DoctorDutyTelemetryCard.test.tsx` (preserving existing required string assertions).
2. Add focused unit tests for `resolveActiveShiftWindow` (`01:00–05:00` + `09:00–23:59` at `21:01` & `07:30`), `mapShiftStatusToOperationalStatus`, and `QueueCardTimingTiles` uniform In-Exam contract.
3. Run full verification gate:
   ```bash
   pnpm lint && pnpm type-check && pnpm test && pnpm build
   ```
4. During Step 5 (`Document`) after implementation passes, annotate superseded/clarified notes in `specs/014`, `specs/021`, and `specs/036` referencing `specs/056-queue-telemetry-fixes`.
