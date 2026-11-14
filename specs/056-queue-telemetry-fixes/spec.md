# Feature Specification: Queue Telemetry Accuracy, Examination Entry Tracking, Split-Shift Active Window Resolution & Fail-Loud Alignment

**Feature Branch**: `056-queue-telemetry-fixes`  
**Created**: 2026-11-11  
**Status**: Ready for Planning  
**Target Surfaces**:
- `http://localhost:3001/admin/queue` (`src/app/admin/queue/page.tsx`, `src/components/admin/LiveQueueBoard.tsx`)
- Queue Card Layouts (`QueueRowStripCard.tsx`, `QueueTimingStrip.tsx`, `QueueSplitTicketCard.tsx`, `QueuePatientCard.tsx`)
- Cockpit & TV Telemetry (`DoctorDutyTelemetryCard.tsx`, `src/actions/queue-display.ts`)
- Domain Calculators & Schedule Infrastructure (`queue-card-timing.ts`, `doctor-shift-telemetry.ts`, `schedule.repo.ts`, `appointment-desk.ts`)
- Config, Copy & Actions (`src/config/queue.ts`, `src/actions/admin.ts`)

---

## 1. Problem Context & Traceability

A cross-artifact specification and runtime audit (`/speckit-analyze`) against live queue telemetry on `/admin/queue` identified six root-cause defects caused by design-contract omissions, unwired delay inputs, split-shift window collapsing, and silent fallbacks:

1. **`مدة الكشف` & `وقت الدخول` Confused with Check-In (`445/446 دقيقة` & `1:36 م`)**:
   - `QueueCardTimingData` (`021`), `QueueTimingComputationInput`, `computeDoctorShiftTelemetry.currentPatientInExam`, `LiveQueueBoard.activeExamExpectedFinishMinutes`, and optimistic mutation handling in `LiveQueueBoard.act()` omit `examinationStartTime` and derive room entry and active consultation minutes from `checkInTimestamp` (`1:36 م`).
2. **Pre-Admission ETA Rendered During Active Examination (`الموعد الفعلي المتوقع: 1:36 م`) & 3-Layout Divergence**:
   - When `status === 'In Examination'`, `computeQueueCardTiming` sets `actualExpectedMinutes = checkInMinutes` (`1:36 م`), while `QueueRowStripCard`, `QueueTimingStrip`, and `QueueSplitTicketCard` each render different subsets and labels (`وقت الدخول` vs `وقت الحضور`) bound to `arrivalTimeFormatted`.
3. **Doctor Delay Unwired in Waiting Queue Timings (`الموعد بعد التأخير` = `الموعد الأصلي`)**:
   - `LiveQueueBoard.tsx` computes `doctorShiftTelemetry` after `waitingTimings`/`inExamTimings` and omits `doctorDelayMinutes` from `batchComputeQueueTimings` and fallback calls.
4. **Split-Shift `01:00–05:00` Collapse Triggering False `20+ س 1 د تأخير` & RTL Sign Inversion**:
   - Under `044`, `schedule.repo.ts` sorts windows chronologically (`01:00–05:00` before `09:00–23:59`), but `getDoctorScheduleBounds` collapses `[windows[0].fromTime, windows[last].toTime]` into `01:00–23:59`, and `LiveQueueBoard` `'all'` aggregation picks the earliest start across all practitioners (`01:00`). At `21:01`, `doctor-shift-telemetry.ts` computes `1261 - 60 = 1201 min` (`+20 س 1 د تأخير`), which RTL renders as `20+ س 1 د تأخير`.
5. **Cockpit Status & KPI Mislabeling**:
   - `LiveQueueBoard` forces `designBTelemetry.status` to `'delayed' | 'in_consultation'`, discarding `'duty_ended'`, `'break'`, `'waiting_for_first_exam'`, and `'not_started'`. KPI 1 displays all appointments (`totalToday = 5`) under `'اجمالي المنتظرين'` next to `'عدد المنتظرين'` (`0`).
6. **Constitution Compliance Gaps**:
   - Silent `catch` blocks (`schedule.repo.ts`, `queue/page.tsx`) and silent fallbacks (`queue-card-timing.ts` `checkInMinutes ?? scheduledMinutes`, `?? 15` threshold, `timeStringToMinutes` `0`) violate Principle I & II; unqueried `custom_*` fields in `appointment-desk.ts`, `z.any()` in `actions/admin.ts`, and `../../../../specs/` runtime imports in `DoctorDutyTelemetryCard.tsx` / `queue-display.ts` violate Principles IV, V, and VI.

---

## 2. User Scenarios & Testing *(mandatory)*

### User Story 1 - Accurate Examination Entry Time, Consultation Timer & Uniform In-Exam Card Telemetry (Priority: P1)

As a clinic receptionist or attending doctor viewing `/admin/queue`, I need patients currently in `In Examination` to display their actual examination room entry time (`وقت الدخول`) separately from their physical reception check-in time (`وقت الحضور`), start the consultation timer (`مدة الكشف`) from actual room entry immediately upon admission, and hide irrelevant pre-admission ETA predictions uniformly across all three card layouts.

**Why this priority**: Displaying `445 دقيقة` and `1:36 م` on a patient who just entered the room makes live clinical timing completely untrustworthy for reception, doctors, and management.

**Independent Test**: Admit a patient whose `appointmentTime` is `16:00` (`4:00 م`) and `checkInTimestamp` is `2026-11-11 13:36:00` (`1:36 م`) into `In Examination` at `21:01` (`9:01 م`). Inspect all three card layouts (`row`, `bento`, `ticket`) and the top cockpit immediately after clicking admit and after page refresh.

**Acceptance Scenarios**:

1. **Given** a patient checked in at `1:36 م` for a `4:00 م` slot and is admitted to `In Examination` at `9:01 م`, **When** the status update action succeeds, **Then** the UI immediately applies the returned server clinic timestamp (`2026-11-11 21:01:XX`) to `examinationStartTime`, displaying `وقت الحضور: 1:36 م`, `وقت الدخول: 9:01 م`, and `مدة الكشف: 0 دقيقة` (ticking to `1 دقيقة` at `9:02 م`), without waiting for a manual page reload.
2. **Given** the patient is in `In Examination`, **When** toggling across Longitudinal Row (`QueueRowStripCard`), Bento Grid (`QueuePatientCard` / `QueueTimingStrip`), and Split Ticket (`QueueSplitTicketCard`), **Then** every layout renders identical semantics: `الموعد الأصلي`, `وقت الحضور`, `وقت الدخول` (bound strictly to `examinationStartTime`), and live `مدة الكشف`—and suppresses `الموعد بعد التأخير` and `الموعد الفعلي المتوقع` pre-admission ETA tiles.
3. **Given** an active `In Examination` appointment whose `examinationStartTime` drives downstream queue chained projections (`activeExamExpectedFinishMinutes`) and the doctor cockpit (`currentPatientInExam`), **When** computing expected finish and cockpit preview, **Then** both use `examinationStartTime` (`9:01 م`), never `checkInTimestamp` (`1:36 م`).

---

### User Story 2 - Active Split-Shift Window Resolution, Doctor Delay Wiring & Cockpit Fidelity (Priority: P1)

As a front-desk operator monitoring single-doctor or clinic-wide (`جميع الأطباء`) telemetry, I need doctor delay (`تأخير الطبيب`), `slot_after_delay` (`الموعد بعد التأخير`), KPI totals, operational status badges, and Arabic RTL delay signs (`+`) to compute from the currently active shift window and real shift state rather than collapsing dawn shifts (`01:00–05:00`) or hardcoding `'in_consultation'`.

**Why this priority**: A false `20+ س 1 د تأخير` alarm on evening shifts and identical `الموعد الأصلي` / `الموعد بعد التأخير` timestamps mislead both staff and waiting patients.

**Independent Test**: Configure a practitioner with split shifts `01:00–05:00` and `09:00–23:59` (per Feature 044), set current time to `21:01` (`9:01 م`), view both `'all'` doctors and that single practitioner, verify shift bounds resolve to `09:00–23:59`, verify a `20`-minute first-exam delay propagates `doctorDelayMinutes = 20` to all waiting cards' `الموعد بعد التأخير`, verify signed `+20 د` does not invert to `20+ د`, and verify KPI 1 distinguishes total today appointments from checked-in waiting count.

**Acceptance Scenarios**:

1. **Given** a practitioner with split windows `01:00–05:00` and `09:00–23:59` at clinic time `21:01`, **When** resolving active shift schedule for either single-practitioner view or `'all'` practitioners aggregation, **Then** the system selects the active `09:00–23:59` window rather than collapsing `[01:00, 23:59]`, eliminating false 20-hour dawn-shift delays.
2. **Given** a practitioner with `doctorDelayMinutes > 0` and waiting patients in `Checked In` status, **When** rendering waiting queue cards, **Then** `LiveQueueBoard` passes `doctorDelayMinutes` to `batchComputeQueueTimings` and fallback `computeQueueCardTiming` calls so `الموعد بعد التأخير` equals `originalSlot + doctorDelayMinutes` and differs from `الموعد الأصلي`.
3. **Given** a doctor delay formatted with `+`, **When** rendered in an Arabic RTL cockpit badge or queue card pill, **Then** directional isolation preserves leading `+` sign placement (`+X س Y د تأخير`).
4. **Given** `doctorShiftTelemetry.status` is `'not_started'`, `'waiting_for_first_exam'`, `'ready_for_next'`, or `'shift_ended'`, **When** mapping telemetry to `DoctorDutyTelemetryCard`, **Then** the cockpit maps each shift state to the matching operational status instead of unconditionally rendering `'in_consultation'`.
5. **Given** `5` appointments scheduled today and `0` patients currently in `Checked In` waiting status, **When** viewing the KPI ribbon, **Then** KPI 1 clearly labels today's overall appointments (`إجمالي مواعيد اليوم: 5`) rather than `'اجمالي المنتظرين'`.

---

### User Story 3 - Fail-Loud Diagnostics, Centralized Copy/Thresholds & Strict Contract Hygiene (Priority: P1)

As a clinic administrator and engineering maintainer, I need missing practitioner schedules, missing `examinationStartTime` records on active examinations, and corrupted time strings to fail loud with visible diagnostics rather than masking defects with silent catch blocks or fake `0`/`445`-minute fallbacks, while bringing all queue copy, thresholds, custom field queries, and TypeScript/Zod boundaries into strict compliance with [constitution.md](file:///c:/wamp64/www/Nutrishift-Portal/.specify/memory/constitution.md).

**Why this priority**: Silent fallbacks and boundary `any` casts hid these exact queue regressions across four prior specs (`014`, `016`, `021`, `036`).

**Independent Test**: (a) Unlink a practitioner's schedule and verify `/admin/queue` surfaces an explicit configuration warning alert instead of silently returning `null`; (b) render an `In Examination` appointment whose `examinationStartTime` is `null` and verify `مدة الكشف` does not fabricate duration from `checkInTimestamp` and surfaces a diagnostic warning badge; (c) run `pnpm lint && pnpm type-check && pnpm test && pnpm build`.

**Acceptance Scenarios**:

1. **Given** a practitioner lacks a linked schedule or throws `ConfigurationError` in `schedule.repo.ts`, **When** loading `/admin/queue` or TV signage data, **Then** the system captures and surfaces an explicit non-silent diagnostic error notice identifying the practitioner rather than swallowing the exception into `{ schedStart: null, schedEnd: null }`.
2. **Given** an `In Examination` appointment record lacks a valid `examinationStartTime`, **When** computing queue card timing or cockpit telemetry, **Then** the calculator does NOT fall back to `checkInTimestamp` or `scheduledMinutes` to synthesize `مدة الكشف`; it marks a missing-entry diagnostic state and displays an explicit unrecorded-entry indicator.
3. **Given** queue UI labels (`وقت الدخول`, `داخل الكشف`, `في الانتظار`, KPI 1 title) and delay thresholds (`defaultDelayThresholdMinutes = 10`, waiting severity `< normalMinutes`), **When** rendering queue cards and calculators, **Then** all strings read from `src/config/queue.ts` / `src/copy/` and all threshold/severity rules obey centralized configuration.
4. **Given** ERPNext boundary calls in `src/actions/admin.ts` and `src/modules/admin/appointment-desk.ts` and component contracts in `DoctorDutyTelemetryCard.tsx` / `queue-display.ts`, **When** compiling and executing, **Then** `z.any()` in Quick Card fetches is replaced by an explicit Zod schema, dead unqueried `custom_slot_after_delay` / `custom_updated_slot` mappings are removed (or aligned), and runtime TypeScript imports live strictly under `src/` rather than `../../../../specs/`.

---

### Edge Cases

- **No active shift right now (between dawn `01:00–05:00` and day `09:00–23:59` at `07:30`)**: `resolveActiveShiftWindow` selects the next upcoming window today (`09:00–23:59`) so `doctorDelayMinutes` is `0` (`not_started` / before shift) unless there are active/unclosed appointments inside the dawn window.
- **Overnight end boundary (`toTime === '00:00'`)**: `00:00` closing boundary is normalized to `1440` minutes (`24:00`) when checking window membership (`fromMin <= nowMin && nowMin < toMin`) consistent with Feature 044.
- **Completed consultations before an ended dawn shift + active evening shift**: Completed dawn visits (`01:00–05:00`) must not falsely mark the evening shift (`09:00–23:59`) as having already started `firstExamStartTime` at `01:05 AM` when filtering current window consultations, or shift bounds must align with the active window's appointments.
- **Legacy `In Examination` rows missing `custom_examination_start_time` in ERPNext**: Display explicit missing-timestamp warning and `--` instead of fabricated multi-hour consultation minutes (`445 دقيقة`).
- **Mutation failure in `LiveQueueBoard.act()` or `handleReturnToWaiting()`**: Do not apply partial optimistic updates; preserve pre-action state and surface visible error notice (`actionErrorNotice`).
- **Clinic default threshold alignment (`delayThresholdMinutes`)**: Unify fallback threshold to `QUEUE_TIMING_BOUNDS.defaultDelayThresholdMinutes` (`10`) instead of conflicting `15`, and align waiting severity boundary (`< normalMinutes` vs `<= normalMinutes`).

---

## 3. Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: `QueueTimingComputationInput['appointment']`, `batchComputeQueueTimings`, `QueueCardTimingData`, and server/client mappers MUST include `examinationStartTime` and `examinationStartTimeFormatted` cleanly separated from `checkInTimestamp` (`arrivalTimeFormatted`).
- **FR-002**: For appointments with `status === 'In Examination'`, `consultationElapsedMinutes`, `currentPatientInExam` (`doctor-shift-telemetry.ts`), and `activeExamExpectedFinishMinutes` (`LiveQueueBoard.tsx`) MUST derive entry time and elapsed minutes exclusively from `examinationStartTime` (`custom_examination_start_time`). If `examinationStartTime` is missing or unparseable, telemetry calculators MUST set `isMissingExamStartTime: true` and omit synthesized duration rather than falling back to `checkInTimestamp` or `appointmentTime`.
- **FR-003**: Across `QueueRowStripCard`, `QueueTimingStrip` (`QueuePatientCard`), and `QueueSplitTicketCard`, `In Examination` cards MUST render identically: `الموعد الأصلي` (`originalSlotFormatted`), `وقت الحضور` (`arrivalTimeFormatted`), `وقت الدخول` (`examinationStartTimeFormatted`), and live `مدة الكشف` (`consultationElapsedMinutes`), while hiding `الموعد بعد التأخير` and `الموعد الفعلي المتوقع`.
- **FR-004**: `updateAppointmentStatus` and `updateAppointmentStatusAction` MUST return the authoritative clinic-formatted timestamp(s) written to ERPNext (`examinationStartTime`, `checkInTimestamp`, `examinationEndTime`, `clinicalStatus`), and `LiveQueueBoard.act()` / `handleReturnToWaiting()` MUST apply them immediately on success.
- **FR-005**: `LiveQueueBoard.tsx` MUST compute `doctorShiftTelemetry` before `waitingTimings` / `inExamTimings` / fallback calls and pass `doctorDelayMinutes: doctorShiftTelemetry.doctorDelayMinutes` to all timing calculations.
- **FR-006**: `schedule.repo.ts`, `LiveQueueBoard.tsx`, `doctor-shift-telemetry.ts`, and `queue-display.ts` MUST preserve multi-window schedules (`WorkingWindow[]`) and resolve the active shift window (`resolveActiveShiftWindow`) for both single-doctor and `'all'` practitioner aggregations instead of collapsing `windows[0].fromTime` to `windows[last].toTime`.
- **FR-007**: Schedule resolution and timing parsers (`getPractitionerDaySchedule`, `getPractitionerScheduleBoundsById`, `timeStringToMinutes`) MUST fail loud or return structured typed error metadata surfaced via explicit UI error banners (`LiveQueueBoard` / `DoctorDutyTelemetryCard`) on missing schedules or malformed times, eliminating silent `catch` blocks.
- **FR-008**: Signed delay tokens (`+X د تأخير`, `+X س Y د تأخير`) MUST render with Unicode/HTML LTR isolation (`dir="ltr"`) inside RTL containers so `+` stays anchored to the number prefix.
- **FR-009**: `LiveQueueBoard` MUST map `DoctorShiftStatus` exhaustively to `DoctorOperationalStatus` rather than hardcoding `'delayed' | 'in_consultation'`.
- **FR-010**: All queue UI strings (`وقت الدخول`, card status badges, KPI 1 title `'إجمالي مواعيد اليوم'`, missing-timestamp alerts) and delay threshold fallbacks (`10` minutes) MUST be centralized in `src/config/queue.ts` / `src/copy/`.
- **FR-011**: `src/actions/admin.ts` (`getPatientQuickCardDataAction`) MUST validate appointment documents via an explicit Zod schema instead of `erpnext.get<any>(..., z.any())`, and `src/modules/admin/appointment-desk.ts` MUST remove dead unqueried `custom_slot_after_delay` / `custom_updated_slot` mappings.
- **FR-012**: Canonical TypeScript types and Zod contracts for queue telemetry & TV signage MUST reside under `src/modules/appointments/domain/` rather than runtime imports reaching outside `src/` into `specs/025-...`.

### Non-Functional Requirements

- **NFR-001 (Constitution Principle I — Fail Loud)**: Zero silent `catch` blocks or silent fallback values that fabricate clinical durations or schedule delays.
- **NFR-002 (Constitution Principle VI — Strict Types & MariaDB Invariants)**: Zero `any`; all ERPNext writes continue formatting datetimes as `YYYY-MM-DD HH:mm:ss` in `Africa/Cairo`.
- **NFR-003 (Constitution Principle VII — Verification Gate)**: Co-located regression unit & component tests MUST assert all fixed invariants, and `pnpm lint && pnpm type-check && pnpm test && pnpm build` MUST pass with zero failures or warnings.

### Key Entities

- **`WorkingWindow` & `PractitionerScheduleSnapshot`**: Ordered daily clinic intervals (`fromTime`, `toTime`, `periodIndex`, `periodName`) plus resolved `activeBounds` (`schedStart`, `schedEnd`, `resolvedFromWindow`) and optional non-silent `configurationError` message for UI Fail-Loud surfacing.
- **`QueueCardTimingData` (Revised)**: Adds `examinationStartTimeFormatted`, `rawExaminationStartTime`, and `missingExamStartWarning: boolean` while maintaining clean separation between reception check-in (`arrivalTimeFormatted`), room admission (`examinationStartTimeFormatted`), static delayed slot (`slot_after_delay`), and dynamic waiting projection (`calculated_expected_actual_slot_time`).
- **`AppointmentTransitionTimestamps`**: Returned by `updateAppointmentStatusAction` on successful ERPNext write to synchronize optimistic client queue state (`examinationStartTime`, `checkInTimestamp`, `examinationEndTime`, `clinicalStatus`).
- **`DoctorTelemetryDtoMapper`**: Pure mapping from domain `DoctorShiftTelemetry` (`021`) to cockpit/TV `DoctorDutyTelemetry` (`025`/`036`) preserving full operational state fidelity (`not_started`, `waiting_for_first_exam`, `in_consultation`, `delayed`, `break`, `duty_ended`).

---

## 4. Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: Admitting a waiting patient who checked in `4+` hours earlier produces `مدة الكشف = 0–1 دقيقة` and `وقت الدخول = current local clinic time` (`9:01 م`), distinct from `وقت الحضور` (`1:36 م`), in 100% of 3 queue card layouts (`bento`, `row`, `ticket`) and cockpit `داخل الكشف الآن` immediately upon admission and after reload.
- **SC-002**: Zero waiting-room ETA tiles (`الموعد الفعلي المتوقع` / `الموعد بعد التأخير`) render with stale check-in times (`1:36 م`) when a card is in `In Examination`.
- **SC-003**: Waiting cards (`Checked In`) accurately reflect non-zero `doctorDelayMinutes` in `الموعد بعد التأخير`, differing cleanly from `الموعد الأصلي` whenever doctor delay exceeds 0 minutes.
- **SC-004**: Split-shift doctors (`01:00–05:00` + `09:00–23:59`) inspected at `21:01` resolve shift start to `09:00 ص` in both single-doctor and `'all'` views with zero false `20+ س` delay banners and zero `+` RTL sign inversions.
- **SC-005**: Unlinked practitioner schedules and `In Examination` records missing `examinationStartTime` surface explicit diagnostic banners/badges with zero silent `catch` swallowing or fake duration fabrication.
- **SC-006**: `pnpm lint && pnpm type-check && pnpm test && pnpm build` exits `0` with regression unit/component tests covering every fixed scenario.

## 5. Assumptions

- Physical reception arrival is always recorded via `custom_check_in_timestamp` upon transitioning into `Checked In` (waiting), whereas room entry is always recorded via `custom_examination_start_time` upon transitioning into `In Examination`.
- Active ERPNext instances already provision `custom_check_in_timestamp`, `custom_examination_start_time`, and `custom_examination_end_time` via `scripts/erpnext-finance/04-create-appointment-custom-fields.js`.
- Downstream Spec Kit docs in `014`/`021`/`036` will be cross-referenced from this fix spec without deleting historical spec context; `/speckit-tasks` will produce the granular execution task list from these artifacts.
