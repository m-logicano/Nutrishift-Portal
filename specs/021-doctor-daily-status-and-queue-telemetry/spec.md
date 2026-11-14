# Feature Specification: Doctor Daily Shift Status, Queue Telemetry Parity, and Slot Timing Clarity

**Feature Branch**: `021-doctor-daily-status-and-queue-telemetry`  
**Created**: 2026-11-05  
**Status**: In Planning  
**Source Parity Reference**: `c:\wamp64\www\mdiprove-local` (`VisitQueueData.php`, `visit-queue-data.blade.php`, `AppointmentQueueService.php`, `VisitQueueService.php`)

---

## 1. Executive Summary & Problem Statement

Receptionists and clinic staff managing the live queue board (`/admin/queue`) currently face critical information gaps and visual ambiguities:

1. **Confusion Between `slot_after_delay` and `updated_slot` (Expected Slot Time)**:
   - In `QueueTimingStrip.tsx`, the card displays:
     - `الموعد الأصلي`: Original scheduled appointment slot (e.g. `2:45 م`).
     - `الموعد المحدث` with badge `+240 د تأخير`: `6:45 م`.
     - `وقت الحضور`: Check-in time (e.g. `5:09 م`).
     - `مدة الانتظار`: `0 دقيقة`.
   - **Problem**: `slot_after_delay` (the appointment time adjusted strictly by doctor delay: `scheduled_time + doctor_delay`) is **not rendered as its own clear, distinct telemetry field**. Instead, `updated_slot` (`calculated_expected_actual_slot_time`, the dynamic live queue projection) is labeled `الموعد المحدث` and has the doctor delay badge attached to it. When baseline queue time equals the delayed slot, staff cannot tell whether `6:45 م` is the static delayed appointment slot or the live expected consultation time.
   - **Requirement**: Clearly delineate and present both concepts:
     - **`الموعد الأصلي` (Scheduled Slot)**: Nominal booking time (e.g. `02:45 م`).
     - **`الموعد بعد التأخير` (`slot_after_delay`)**: Shifted appointment time adjusted strictly for doctor delay (`scheduled_time + doctorDelay`, e.g. `06:45 م` with `+4 س تأخير`).
     - **`الموعد الفعلي المتوقع` (`updated_slot` / `expected_slot_time`)**: Dynamic projected consultation time based on current exam progression and preceding waiting patients (e.g. `07:15 م` or `06:45 م`).
     - **`وقت الحضور` (Arrival Time)**: Physical check-in timestamp (e.g. `05:09 م`).
     - **`مدة الانتظار` (Elapsed Wait)**: Real-time live ticking duration since physical arrival in clinic (e.g. `96 دقيقة` / `1 س 36 د`), preventing frozen zero-minute bugs.

2. **Wait Duration Frozen at 0 Minutes**:
   - In `LiveQueueBoard.tsx`, `nowMinutes` is currently memoized once on component mount with an empty dependency array `[]`. It never advances as time passes.
   - Furthermore, check-in timestamps lacking local Cairo timezone offset normalization cause UTC-vs-Cairo time discrepancies where `nowMinutes < checkInMinutes`, causing `Math.max(0, ...)` to clamp elapsed wait to `0 دقيقة`.
   - **Requirement**: Use a live 30-second interval ticker for `nowMinutes` and strictly parse check-in timestamps in Cairo clinic timezone (`Africa/Cairo`).

3. **Missing Doctor Daily Status Cockpit in Queue Page**:
   - In the legacy HMS (`mdiprove-local`), the queue page features a prominent Doctor Daily Status cockpit (`VisitQueueData.php` & `visit-queue-data.blade.php`) displaying:
     - **Clinic Working Schedule** (`مواعيد الدوام`): Scheduled shift start and end times (`sched_start` - `sched_end`, e.g. `09:00 ص - 01:00 م`).
     - **Doctor Delay** (`تأخير الطبيب`): Delay relative to schedule start (calculated from first exam start time or doctor arrival).
     - **Doctor Arrival Time** (`وقت حضور الطبيب`): Physical check-in/arrival time of the doctor.
     - **First Exam Start Time** (`وقت بدء أول كشف`): Exact timestamp when the doctor commenced patient consultations.
     - **Average Consultation Duration** (`متوسط مدة الكشف`): Calculated dynamically from today's completed visits (`completedVisitsToday`).
     - **Live Queue Patient Flow**:
       - `داخل الكشف الآن` (`currentPatientInExam`): Patient name and live consultation duration.
       - `المريض القادم` (`nextPatient` / Up Next): Patient name and slot.
       - `المريض التالي` (`afterNextPatient` / 2nd in line): Patient name and slot.
     - **Operational State Alerts**:
       - `في انتظار بدء أول كشف` (`waiting_for_first_exam`): Alert banner indicating slot times and delay will be finalized upon commencement of the first exam.
       - Doctor status badges: `في الموعد تماماً` / `متأخر +X د` / `مستمر في الكشف` / `انتهى الدوام`.
   - In `Nutrishift-Portal`, `ShiftMetricsCockpit` was hidden whenever `selectedPractitioner === 'all'`, and even when shown for a specific doctor, it completely lacked doctor schedule, doctor delay, doctor arrival time, first exam time, average consultation time, and next/after-next flow cards.

---

## 2. User Stories & Acceptance Criteria

### User Story 1 — Clear Queue Card Telemetry (`slot_after_delay` vs `expected_slot_time`) (Priority: P1)
**As a** receptionist or waiting patient,  
**I want** queue cards to clearly differentiate between the original slot, the slot shifted by doctor delay (`slot_after_delay`), the live dynamic expected consultation time (`updated_slot`), arrival time, and live elapsed wait duration,  
**So that** I understand exactly what delay occurred and when the patient is realistically expected to be seen.

- **Acceptance Scenario 1.1 (Doctor Delay + Live Projection)**:
  - **Given** an appointment originally scheduled at `02:45 م`, doctor delay of `+240 د` (4 hours), check-in at `05:09 م`, and current clinic time is `06:45 م`.
  - **When** viewing the queue card.
  - **Then** the timing strip displays:
    1. `الموعد الأصلي`: `02:45 م`.
    2. `الموعد بعد التأخير`: `06:45 م` with delay badge `+4 س تأخير`.
    3. `الموعد الفعلي المتوقع`: `06:45 م` (or adjusted later if preceding patients are delayed).
    4. `وقت الحضور`: `05:09 م`.
    5. `مدة الانتظار`: `1 س 36 د` (`96 دقيقة`), actively ticking every 30 seconds.

- **Acceptance Scenario 1.2 (Patient Inside Examination)**:
  - **Given** a patient whose status is `'In Examination'`.
  - **When** viewing their queue card.
  - **Then** the card displays `وقت الدخول` (room entry time) and a pulsing live consultation duration timer (`مستمر منذ X دقيقة`).

---

### User Story 2 — Doctor Daily Status & Queue Cockpit (Priority: P1)
**As a** front-desk receptionist or clinic supervisor,  
**I want** a dedicated Doctor Daily Status Cockpit in `/admin/queue` showing shift hours, doctor delay, doctor arrival time, first exam time, average visit duration, and queue flow (current, next, after-next),  
**So that** I can monitor clinic flow at a glance and inform arriving patients with complete transparency without manual calculations.

- **Acceptance Scenario 2.1 (Doctor Daily Metrics Grid)**:
  - **Given** receptionist is on `/admin/queue`.
  - **When** a doctor is selected (or doctor selector is active).
  - **Then** the cockpit displays:
    1. **Clinic Schedule** (`مواعيد الدوام`): e.g. `09:00 ص - 01:00 م`.
    2. **Doctor Delay** (`تأخير الطبيب`): e.g. `+20 د تأخير` (or `في الموعد`).
    3. **Doctor Arrival Time** (`وقت حضور الطبيب`): e.g. `09:15 ص` (or `لم يحضر بعد`).
    4. **First Exam Time** (`بدء أول كشف`): e.g. `09:20 ص` (or `في انتظار بدء أول كشف`).
    5. **Average Consultation Duration** (`متوسط مدة الكشف`): e.g. `18 دقيقة` (computed from completed visits).
    6. **Total In Queue** (`إجمالي المنتظرين`): Count of waiting patients.

- **Acceptance Scenario 2.2 (Queue Flow Preview: Current, Next, After Next)**:
  - **Then** the cockpit displays 3 patient flow indicator chips:
    - `داخل الكشف الآن`: Patient name, entry time, and active duration.
    - `المريض القادم (Up Next)`: Patient name, scheduled slot, and expected slot.
    - `المريض التالي (After Next)`: Patient name and slot.

- **Acceptance Scenario 2.3 (Waiting for First Exam Alert)**:
  - **Given** doctor shift has begun but no patient has entered examination yet.
  - **Then** an informative banner is displayed:
    `في انتظار بدء أول كشف — ستتحدث أوقات المواعيد المتوقعة ومقدار التأخير الفعلي فور بدء فحص أول مريض`.

---

### User Story 3 — Accurate Real-Time Waiting Timer (Priority: P2)
**As a** receptionist,  
**I want** waiting durations (`مدة الانتظار`) to tick live and remain strictly synchronized with Cairo local time,  
**So that** wait duration does not get stuck at `0 دقيقة` or fail due to client-server UTC discrepancies.

- **Acceptance Scenario 3.1**:
  - `LiveQueueBoard` maintains a reactive 30-second interval timer for `nowMinutes`.
  - Check-in timestamps (ISO or MariaDB datetime) are parsed into Cairo minutes from midnight with defensive fallback.
  - If check-in time is in the past, `elapsedWaitMinutes` is strictly $> 0$.

---

## 3. Requirements & Constraints

### Functional Requirements
- **FR-001**: `QueueTimingStrip` MUST display both `slot_after_delay` (`الموعد بعد التأخير`) and `updated_slot` (`الموعد الفعلي المتوقع`), clearly differentiated with localized tooltips or distinct tiles.
- **FR-002**: `DoctorDailyQueueStatus` component MUST be rendered in `LiveQueueBoard.tsx` and provide operational telemetry matching `mdiprove-local` (`VisitQueueData.php`).
- **FR-003**: System MUST compute doctor delay based on:
  $$\text{Doctor Delay} = \max(0, \text{First Exam Start Time} - \text{Scheduled Shift Start Time})$$
  If first exam has not started yet, but current time $> \text{Scheduled Shift Start Time}$ and doctor has not arrived, display current elapsed start delay.
- **FR-004**: `elapsedWaitMinutes` MUST update live every 30 seconds via `useInterval` or `useEffect` timer, eliminating frozen `useMemo` states.
- **FR-005**: All UI copy, labels, and badges MUST be centralized in `src/config/queue.ts` and `src/copy/appointments.ts`.

### Non-Functional Requirements
- **NFR-001 (Fail Loud)**: Missing practitioner schedule links or invalid timestamps MUST surface clear alerts rather than silent NaN or 0 defaults.
- **NFR-002 (Clean Code)**: Max nesting depth $\le 3$, zero `any`, strict TypeScript typing, 100% test coverage for domain calculators.
- **NFR-003 (Performance)**: Queue telemetry computations must execute in $< 5\text{ms}$ in-memory.

---

> [!NOTE]
> **Cross-Reference Update (`specs/056-queue-telemetry-fixes`)**: Split-shift active window resolution (`resolveActiveShiftWindow`), `doctorDelayMinutes` propagation into waiting/in-exam queue cards, strict separation of `examinationStartTime` vs `checkInTimestamp`, and Fail-Loud `PractitionerScheduleSnapshot` error handling are superseded/refined by `specs/056-queue-telemetry-fixes/`.
