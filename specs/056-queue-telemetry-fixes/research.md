# Research & Root-Cause Resolution: Queue Telemetry & Split-Shift Fixes

**Feature**: `056-queue-telemetry-fixes`  
**Date**: 2026-11-11  
**Spec**: [`spec.md`](./spec.md)

---

## 1. Decision Log & Architecture Choices

### 1.1 Examination Entry vs Reception Arrival (`examinationStartTime` vs `checkInTimestamp`)
- **Decision**: Separate reception check-in (`checkInTimestamp` → `وقت الحضور`) from examination room entry (`examinationStartTime` → `وقت الدخول` / `T_start`) across domain types, mutation responses, cockpit calculators, and all three queue card layouts.
- **Rationale**:
  - `src/modules/admin/appointment-desk.ts` L276–294 already writes distinct Cairo MariaDB datetimes: `custom_check_in_timestamp` on arrival (`Checked In`), `custom_examination_start_time` on admission (`In Examination`), and `custom_examination_end_time` on completion (`Closed`).
  - `src/actions/queue-display.ts` L103–113 (TV signage) already reads `active.examinationStartTime` properly, proving the field exists on `TodayAppointmentItem`.
  - The bug occurred because `QueueTimingComputationInput`, `QueueCardTimingData` (`021` data-model), `LiveQueueBoard.activeExamExpectedFinishMinutes` (L355), and `computeDoctorShiftTelemetry.currentPatientInExam` (L232) read `checkInTimestamp` instead, AND `LiveQueueBoard.act()` (L169–180) omitted `examinationStartTime` during optimistic state updates.
- **Alternatives Considered**:
  - *Reading `checkInTimestamp` and updating it on admission*: **Rejected** — overwrites audit/reception wait history (`وقت الحضور`), corrupting `PatientQuickCardModal` Booking Audit Trail and violating `014` US3.
  - *Synthesizing client `new Date()` in `LiveQueueBoard.act()`*: **Rejected** — risks browser clock vs server Cairo clock drift. Instead, `updateAppointmentStatus` / `updateAppointmentStatusAction` returns the exact `formatClinicDateTime()` timestamp written to ERPNext so the UI applies the authoritative timestamp immediately.

---

### 1.2 Fail-Loud Behavior When `In Examination` Lacks `examinationStartTime`
- **Decision**: If an active `In Examination` record lacks a valid `examinationStartTime`, do **not** fall back to `checkInTimestamp` or `appointmentTime`. Set `missingExamStartWarning = true`, keep `examinationStartTimeFormatted = undefined` and `consultationElapsedMinutes = undefined`, display an explicit missing-entry indicator (`--` + warning tooltip), and emit a non-blocking diagnostic notice on the board.
- **Rationale**: Falling back silently to `checkInTimestamp` manufactured the exact `445 دقيقة` bug reported by the user and directly violates Constitution Principle I (`Fail Loud`) and `021` NFR-001.
- **Alternatives Considered**:
  - *Throwing a hard page crash on legacy `In Examination` rows*: **Rejected** — one legacy appointment without `custom_examination_start_time` would lock reception out of the entire queue board. Surfacing an explicit missing-entry diagnostic warning on the card/banner fails loud without halting reception triage.

---

### 1.3 Uniform In-Examination Telemetry Contract Across All 3 Card Layouts
- **Decision**: Share one reusable helper/presenter module (or props normalization function) enforcing identical In-Examination rendering across `QueueRowStripCard`, `QueueTimingStrip` (`QueuePatientCard`), and `QueueSplitTicketCard`:
  - **`Waiting` (`Checked In`)**: `الموعد الأصلي` → `الموعد بعد التأخير` → `الموعد الفعلي المتوقع` → `وقت الحضور` → `مدة الانتظار`.
  - **`In Examination` (`داخل الكشف`)**: `الموعد الأصلي`, `وقت الحضور` (`arrivalTimeFormatted`), `وقت الدخول` (`examinationStartTimeFormatted`), and `مدة الكشف` (`consultationElapsedMinutes`), hiding `الموعد بعد التأخير` and `الموعد الفعلي المتوقع` uniformly.
- **Rationale**: Eliminates 3-layout UI drift (`QueueRowStripCard` showing `1:36 م` in `الموعد الفعلي المتوقع`, `QueueTimingStrip` rendering `1:36 م` twice, `QueueSplitTicketCard` hiding `expectedActualSlot` only on tickets). Keeps reception arrival (`1:36 م`) clearly visible beside room entry (`9:01 م`) without confusing them.
- **Alternatives Considered**:
  - *Showing `الموعد الفعلي المتوقع` locked to `examinationStartTime` during exam*: **Rejected** — `الموعد الفعلي المتوقع` means "predicted consultation start time" while waiting; once in the room (`داخل الكشف`), showing both `وقت الدخول` and an identical ETA tile adds redundant clutter (`014` §1.1 item 6 specifies only `الموعد الأصلي`, `وقت الدخول`, `مدة الكشف`, plus distinct `وقت الحضور`).

---

### 1.4 Split-Shift Active Window Resolution (`044` Multi-Period Windows + `021`/`036` Delay)
- **Decision**:
  1. Preserve structured `WorkingWindow[]` from `schedule.repo.ts` (`getPractitionerDaySchedule`) instead of collapsing all windows with `getDoctorScheduleBounds` (`windows[0].fromTime`–`windows[last].toTime`).
  2. Add pure domain resolver `resolveActiveShiftWindow(windows, nowMinutes, practitionerAppointments)` handling midnight end (`00:00 -> 1440`):
     - Prefer any window where `fromMin <= nowMin && nowMin < toMin` (e.g. at `21:01`, `09:00–23:59` wins over ended dawn window `01:00–05:00`).
     - If no window contains `nowMinutes`, prefer the next upcoming window today if an unstarted/current clinic session follows an ended dawn shift, OR the window containing active/in-clinic appointments (`In Examination` / `Checked In` / `Scheduled`), rather than blindly pinning `01:00 AM`.
  3. Filter `firstExamStartTime` and `doctorDelayMinutes` against the resolved active shift window when determining shift delay so an ended dawn shift cannot produce `+20 س 1 د تأخير` at `9:01 PM`.
  4. In `LiveQueueBoard` `'all'` practitioners mode, aggregate across each practitioner's **active shift window at `nowMinutes`** (or active clinic day windows) instead of raw `min(schedStart)` across every period of every doctor.
- **Rationale**: Directly fulfills Feature `044` (§1.1 item 3 banning 23-hour `01:00–23:59` collapse across schedule summaries) inside Queue Telemetry & Cockpit (`021`/`036`).
- **Alternatives Considered**:
  - *Fixing only `LiveQueueBoard`'s `'all'` aggregator while leaving `getDoctorScheduleBounds` unchanged*: **Rejected** — selecting a single split-shift doctor would still collapse `[01:00, 23:59]` and fail with the same 20-hour delay.

---

### 1.5 Fail-Loud Schedule Fetching & Error Propagation
- **Decision**: Stop silently swallowing `ConfigurationError` inside `getPractitionerScheduleBoundsById` (`schedule.repo.ts` L167–169) and `app/admin/queue/page.tsx` (L25–27). Instead:
  - Introduce non-silent `getPractitionerDayScheduleSnapshot(practitionerId, isoDate)` returning a typed result `{ ok: true; windows: WorkingWindow[]; activeBounds } | { ok: false; reason: string; isConfigurationError: boolean }` (while logging full server error context).
  - Pass `scheduleErrors: Record<string, string>` to `LiveQueueBoard` so unlinked/broken schedules surface a visible Fail-Loud banner identifying the misconfigured practitioner(s) and actionable ERPNext instructions.
- **Rationale**: Satisfies Constitution Principle I (`Fail Loud`) and `021` NFR-001 without breaking the page for all doctors when one practitioner lacks a schedule link.
- **Alternatives Considered**:
  - *Uncaught throw crashing `/admin/queue` SSR*: **Rejected** — reception still needs to triage other doctors' patients while seeing an immediate red alert for the misconfigured doctor.

---

### 1.6 Order of Computation, Status Mapping & RTL Bidi Isolation
- **Decision**:
  1. Compute `currentScheduleBounds` and `doctorShiftTelemetry` **before** `waitingTimings`, `inExamTimings`, and `activeExamExpectedFinishMinutes` in `LiveQueueBoard.tsx`, passing `doctorDelayMinutes: doctorShiftTelemetry.doctorDelayMinutes` into all batch and fallback `computeQueueCardTiming` invocations.
  2. Replace `LiveQueueBoard.tsx` L514 (`isDelayed ? 'delayed' : 'in_consultation'`) with a pure mapper `mapShiftStatusToOperationalStatus(telemetry.status, telemetry.isDelayed)` preserving `'duty_ended'`, `'break'`, and `'delayed'` vs `'in_consultation'`.
  3. Wrap signed delay strings (`+20 د`, `+1 س 20 د تأخير`) in `<span dir="ltr" className="inline-block tabular-nums">` (or isolate numeric `+` prefix) so Arabic RTL rendering never flips `+20` into `20+`.
  4. Replace `?? 15` (`queue-card-timing.ts` L357) with `QUEUE_TIMING_BOUNDS.defaultDelayThresholdMinutes` (`10`), align severity `<` / `<=` boundary cleanly with updated spec & unit tests, and move KPI 1 (`إجمالي مواعيد اليوم`) and `'وقت الدخول'` (`roomEntryTime`) into `src/config/queue.ts`.

---

### 1.7 Boundary Type Safety & Runtime Spec-Import Decoupling
- **Decision**:
  1. Export `DeskAppointmentDocSchema` from `src/modules/admin/appointment-desk.ts`, extend it with `creation: z.string().optional().nullable()` in `src/actions/admin.ts` (`getPatientQuickCardDataAction`), and remove `erpnext.get<any>(..., z.any())` and `catch (err: any)`.
  2. Remove dead unqueried `custom_slot_after_delay` / `custom_updated_slot` mappings in `appointment-desk.ts` L34–35, L231–232 (or keep only live domain calculation outputs matching queried ERPNext fields).
  3. Host canonical queue/cockpit telemetry contracts inside `src/modules/appointments/domain/` (or re-export via `src/types/queue-display.ts`) so `DoctorDutyTelemetryCard.tsx`, `queue-display.ts`, and `DoctorDutyTelemetryCard.test.tsx` do not reach across `../../../../specs/`.
  4. Preserve string test markers verified in `DoctorDutyTelemetryCard.test.tsx` (`لوحة متابعة دوام الطبيب والطابور`, `مواعيد الدوام الرسمي`, `بصمة حضور الطبيب`) until/unless component test assertions are deliberately updated together.

---

## 2. Impact Scan Across Repository Callers

Verified via `git grep` across `src/` and `test/`:
- **`getPractitionerScheduleBoundsById` callers**: ONLY [`src/app/admin/queue/page.tsx`](file:///c:/wamp64/www/Nutrishift-Portal/src/app/admin/queue/page.tsx#L23) and [`src/actions/queue-display.ts`](file:///c:/wamp64/www/Nutrishift-Portal/src/actions/queue-display.ts#L48).
- **`batchComputeQueueTimings` / `computeQueueCardTiming` callers**: [`src/components/admin/LiveQueueBoard.tsx`](file:///c:/wamp64/www/Nutrishift-Portal/src/components/admin/LiveQueueBoard.tsx#L360) (`waitingTimings`, `inExamTimings`, fallbacks L1036 & L1158) and unit tests.
- **`computeDoctorShiftTelemetry` callers**: [`src/components/admin/LiveQueueBoard.tsx`](file:///c:/wamp64/www/Nutrishift-Portal/src/components/admin/LiveQueueBoard.tsx#L464), [`src/actions/queue-display.ts`](file:///c:/wamp64/www/Nutrishift-Portal/src/actions/queue-display.ts#L57), and unit tests. *(Note: `queue-display.ts` L54 also uses `new Date().getHours()` rather than `getClinicNowMinutes()`, which should be aligned cleanly to `Africa/Cairo`.)*
