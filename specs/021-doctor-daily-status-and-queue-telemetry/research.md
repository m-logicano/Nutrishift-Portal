# Phase 0 Research & Technical Decisions: Doctor Daily Status & Queue Telemetry Parity

**Feature**: `021-doctor-daily-status-and-queue-telemetry`  
**Date**: 2026-11-05  
**Spec**: `specs/021-doctor-daily-status-and-queue-telemetry/spec.md`

---

## 1. Technical Decisions & Research Matrix

### Decision 1: Clarifying `slot_after_delay` vs `updated_slot` (Expected Slot Time)
- **Context**: In outpatient queue management, patients and receptionists deal with two distinct operational time shifts:
  1. **Initial Start Delay Offset (`slot_after_delay`)**: When a doctor starts their shift late (e.g., scheduled at 09:00 AM, starts at 09:30 AM), every scheduled appointment is shifted by the doctor delay ($+30\text{ min}$). A 2:45 PM appointment has `slot_after_delay = 3:15 PM`.
  2. **Dynamic Queue Projection (`updated_slot` / `expected_slot_time`)**: As the clinic day progresses, consultations may run longer or shorter than nominal slot durations. Preceding waiting patients push the start time further.
- **Problem Discovered**: `QueueTimingStrip.tsx` omitted `slot_after_delay` from the displayed tiles, and instead rendered `updatedSlotFormatted` under the heading `الموعد المحدث` with the doctor delay badge attached. This caused confusion: is `6:45 م` the appointment shifted by the doctor's 240-minute delay, or is it the expected slot time?
- **Decision**:
  - In `QueueTimingStrip.tsx`, distinctly present both metrics:
    - **Tile 1: `الموعد الأصلي`**: Scheduled slot (e.g. `02:45 م`).
    - **Tile 2: `الموعد بعد التأخير` (`slot_after_delay`)**: Scheduled slot $+$ doctor delay (e.g. `06:45 م`) with badge `+4 س تأخير`.
    - **Tile 3: `الموعد الفعلي المتوقع` (`updated_slot`)**: Chained projected start time from live queue velocity (e.g. `06:45 م` or `07:15 م`).
    - **Tile 4: `وقت الحضور`**: Check-in arrival time (e.g. `05:09 م`).
    - **Tile 5: `مدة الانتظار`**: Real-time elapsed waiting duration.
  - On compact/split layouts where horizontal space is constrained, Tile 2 and Tile 3 will be combined into a dual-line time block:
    `الموعد بعد التأخير: 06:45 م (+4 س) | المتوقع: 07:15 م`.
- **Alternatives Considered**:
  - *Keep only one updated time*: Rejected because staff cannot verify whether the delay is due to the doctor's initial late arrival or queue congestion inside the clinic.

---

### Decision 2: Doctor Daily Status Telemetry Architecture
- **Context**: In `mdiprove-local`, `VisitQueueData.php` computes doctor shift metrics and queue status:
  - `doctorSchedStart` & `doctorSchedEnd` (from `ScheduleRepository`).
  - `doctorDelay` (from `AppointmentQueueService::calculateDoctorDelay`).
  - `firstExamStarted` & first exam start time.
  - `averageVisitTime` (from completed visits today).
  - `currentPatientInExam`, `nextPatient`, `afterNextPatient`.
  - `queueCount`.
- **Decision**:
  - Create a dedicated domain module `src/modules/appointments/domain/doctor-shift-telemetry.ts` with pure calculation functions:
    - `computeDoctorShiftTelemetry(input)`:
      - Returns `DoctorShiftTelemetry`:
        - `schedStart`: string | null ('09:00 ص')
        - `schedEnd`: string | null ('01:00 م')
        - `doctorArrival`: string | null
        - `firstExamStartTime`: string | null
        - `doctorDelayMinutes`: number
        - `doctorDelayFormatted`: string ('+240 د' / '+4 س')
        - `averageVisitMinutes`: number
        - `status`: `'waiting_for_first_exam'` | `'in_progress'` | `'completed'` | `'delayed'` | `'on_time'`
        - `currentPatientInExam`: { id, name, startTime, elapsedMinutes } | null
        - `nextPatient`: { id, name, appointmentTime, updatedSlot } | null
        - `afterNextPatient`: { id, name, appointmentTime } | null
        - `waitingCount`: number
        - `completedCount`: number
  - In `LiveQueueBoard.tsx`, replace the minimal `ShiftMetricsCockpit` with an expanded, responsive `DoctorDailyStatusHeader.tsx` that renders for both a selected doctor AND as an aggregate clinic pulse when `'all'` is selected.

---

### Decision 3: Resolving Frozen Wait Time (0 Minutes)
- **Context**: In `LiveQueueBoard.tsx`, `const nowMinutes = useMemo(() => getClinicNowMinutes(), [])` was evaluated exactly once upon initial render.
- **Root Cause of 0-minute wait duration**:
  1. `nowMinutes` never updated after mounting.
  2. Check-in timestamps from ERPNext or DB formatted as ISO strings (`2026-11-05T15:09:00.000Z`) had their UTC time (`15:09`) parsed directly instead of converting to Cairo timezone (`17:09`), or conversely, check-in was at 17:09 and `nowMinutes` was evaluated at 17:09 (or server UTC was 15:09), leading to $15:09 - 17:09 \le 0 \implies 0\text{ min}$.
- **Decision**:
  - Implement a custom React hook `useClinicClock(30000)` that updates every 30 seconds with the current Cairo minutes from midnight and current ISO string.
  - Enhance `timestampToMinutes(timestampStr)` to parse both UTC ISO strings and MariaDB datetime strings, strictly normalizing them to clinic timezone (`Africa/Cairo`).
  - Ensure `elapsedWaitMinutes = Math.max(0, currentClinicMinutes - arrivalMinutes)` ticks actively every 30 seconds.

---

## 2. Parity Comparison Table

| Metric / Feature | Legacy HMS (`mdiprove-local`) | Current `Nutrishift-Portal` | Planned Improvement (`021`) |
|---|---|---|---|
| **Scheduled Slot** | `appointment.opd_datetime` | `timing.originalSlotFormatted` | Retained as `الموعد الأصلي` |
| **Slot After Delay** | `appointment.slot_after_delay` (`reservedSlot + doctorDelay`) | Calculated in domain, but **omitted from queue card tiles** | Added as explicit Tile/Block: `الموعد بعد التأخير` with delay badge |
| **Updated Slot** | `appointment.updated_slot` (dynamic for top 3-4 patients) | `timing.updatedSlotFormatted` (labeled `الموعد المحدث`) | Clarified as `الموعد الفعلي المتوقع` (`expected_slot_time`) |
| **Wait Duration** | `calculateWaitingTime()` (created_at to now) | `elapsedWaitMinutes` (often 0 due to frozen state) | Reactive 30s ticking timer + timezone normalization |
| **Doctor Working Hours** | `doctorSchedStart` - `doctorSchedEnd` | Missing in queue page | Displayed in `DoctorDailyStatusHeader` |
| **Doctor Delay** | Centralized `calculateDoctorDelay()` | In domain, not visible in queue header | Displayed in `DoctorDailyStatusHeader` |
| **Doctor Arrival Time** | Displayed in metrics | Missing in queue page | Displayed in `DoctorDailyStatusHeader` |
| **First Exam Time** | Displayed with alert if pending | Missing in queue page | Displayed with `waiting_for_first_exam` alert |
| **Average Visit Duration** | Computed from completed visits | Calculated in pacing, not shown to receptionist | Displayed as `متوسط مدة الكشف (X دقيقة)` |
| **Queue Flow (Current/Next/After)** | Shown in `visit-queue-data.blade.php` | Partial in table | Front-and-center queue flow indicator chips |
