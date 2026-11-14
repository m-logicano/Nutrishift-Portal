# Feature Specification: Live Queue Telemetry, Dynamic Wait Severity & Booking Audit Trail

**Feature Branch**: `014-queue-operational-refactor`  
**Created**: 2026-11-04  
**Status**: In Planning  
**Target Surfaces**: 
- `http://localhost:3001/admin/queue` (Live Queue Board)
- `src/components/admin/queue/` (`QueueRowStripCard.tsx`, `QueueSplitTicketCard.tsx`, `QueuePatientCard.tsx`, `QueueTimingStrip.tsx`)
- `src/components/admin/PatientQuickCardModal.tsx` (Full Reservation Data & Booking Audit View)
- `src/modules/admin/clinic-settings.ts` (Dynamic `queueWaitThresholds` in `ClinicDefaultsSchema`)
- `src/modules/appointments/domain/queue-card-timing.ts` (Queue Timing & Dynamic Severity Engine)
- `src/config/queue.ts` (Centralized Queue Configuration, Defaults & Arabic Labels)
- `src/actions/admin.ts` (Pass `bookedAt` / creation timestamp to Patient Quick Card)

---

## 1. Context & Business Domain Intent

### 1.1 Live Queue Cards & Row Strips
Attending doctors and receptionists need comprehensive real-time visibility into each patient's timeline on the live queue cards:
1. **الموعد الأصلي (Scheduled Appointment Slot)**: The reserved time of the appointment (e.g. `11:00 ص`).
2. **التأخير (Calculated Clinic/Doctor Delay)**: How many minutes late relative to the scheduled slot (e.g. `+116 د تأخير` with alert styling when delayed).
3. **الموعد المحدث / المتوقع (Projected Appointment Time)**: Projected start time considering cumulative clinic delay (e.g. `4:36 م`).
4. **وقت الحضور (Actual Physical Arrival Time)**: When the patient arrived and was checked in (e.g. `2:52 م`).
5. **مدة الانتظار (Elapsed Wait Time)**: Active waiting duration in minutes since physical arrival (e.g. `104 دقيقة`), with dynamic severity color coding.
6. For patients **داخل الكشف (In Examination)**: Display `الموعد الأصلي`, `وقت الدخول`, and live `مدة الكشف` consultation duration.

### 1.2 Dynamic Configuration for Waiting Severity Thresholds
Waiting severity thresholds (`normalWaitMinutes`, `moderateWaitMinutes`) must **not** be hardcoded:
- Default values: `normalWaitMinutes = 15` (green), `moderateWaitMinutes = 30` (amber), and beyond that (rose/alert).
- Stored and managed dynamically in `ClinicDefaultsSchema` (`queueWaitThresholds`) in `src/modules/admin/clinic-settings.ts`.
- Persisted in ERPNext / Redis with fallback defaults, editable by clinic administrators.
- Passed dynamically into `LiveQueueBoard.tsx` and evaluated by `queue-card-timing.ts`.

### 1.3 Booking Creation Audit Trail (Internal Parameter)
The **Booking Creation Timestamp** (when the patient or receptionist actually performed the booking transaction, e.g. booked on `2026-10-15 02:30 م` for a slot in November) is an internal audit parameter:
- It does **not** belong on the live queue cards (where it would confuse real-time triage).
- It is surfaced exclusively inside the **Full Reservation View** modal (`PatientQuickCardModal.tsx`) when clicking **`الملف`**, under **سجل حجز الموعد والتدقيق (Booking Audit Trail)** alongside the scheduled slot date/time, booking sequence token `#`, and actual check-in arrival time.

---

## 2. User Scenarios & Acceptance Criteria

### User Story 1 — Rich Telemetry on Queue Cards (Priority: P1) 🎯 MVP

As a receptionist or doctor viewing the Live Queue Board,  
I want each patient card and row to display scheduled slot time, delay indicator, updated appointment time, arrival time, and elapsed wait time,  
So that I have full clinical context on every waiting patient at a glance.

**Acceptance Criteria**:
1. Queue cards across all layouts (`QueueRowStripCard`, `QueueSplitTicketCard`, `QueuePatientCard`, `QueueTimingStrip`) display:
   - **Queue Turn Badge**: `#{idx + 1}` (Sequential live turn rank).
   - **الموعد الأصلي**: Formatted scheduled slot (e.g. `11:00 ص`).
   - **التأخير**: Clinic delay variance when delayed (e.g. `+116 د تأخير` with warning styling).
   - **الموعد المحدث / المتوقع**: Projected consultation time (e.g. `4:36 م`).
   - **وقت الحضور**: Formatted physical check-in time (e.g. `2:52 م`).
   - **مدة الانتظار**: Formatted elapsed waiting duration (e.g. `104 دقيقة`).
2. For patients currently in examination (`In Examination`):
   - Display `الموعد الأصلي`, `وقت الدخول` (Room entry time), and `مدة الكشف` (Live consultation timer).
3. Patient Identity, Service name, Payment status badge (`مسدد / غير مسدد`), and Confirmation status toggle (`مؤكد / غير مؤكد`) remain intact.

---

### User Story 2 — Dynamic Config for Wait Severity Thresholds (Priority: P1)

As a clinic administrator,  
I want waiting duration severity thresholds to be dynamically configurable in clinic settings,  
So that our clinic can tailor what constitutes "normal", "moderate", or "long" wait times without redeploying code.

**Acceptance Criteria**:
1. `ClinicDefaultsSchema` defines `queueWaitThresholds`:
   ```ts
   queueWaitThresholds: z.object({
     normalMinutes: z.number().int().min(1).max(180).default(15),
     moderateMinutes: z.number().int().min(1).max(240).default(30),
   }).default({ normalMinutes: 15, moderateMinutes: 30 })
   ```
2. `DEFAULT_CLINIC_DEFAULTS` provides defaults (15 min normal, 30 min moderate).
3. `LiveQueueBoard.tsx` passes `defaults?.queueWaitThresholds` to timing calculations.
4. `queue-card-timing.ts` resolves severity dynamically using the configured thresholds:
   - `elapsedWaitMinutes < normalMinutes` → `'normal'` (Emerald).
   - `elapsedWaitMinutes <= moderateMinutes` → `'moderate'` (Amber).
   - `elapsedWaitMinutes > moderateMinutes` → `'long'` (Rose).

---

### User Story 3 — Booking Creation Timestamp Audit Trail in Full Modal (Priority: P2)

As an attending doctor or receptionist opening the patient's full file (`الملف`),  
I want to see the exact timestamp when this reservation was created in the system,  
So that I can verify booking lead time and review the complete reservation audit trail.

**Acceptance Criteria**:
1. `getPatientQuickCardDataAction` queries the ERPNext `creation` timestamp on `Patient Appointment` and exposes `bookedAt: appointmentDoc.creation`.
2. `PatientQuickCardModal.tsx` displays **تاريخ وتوقيت إجراء الحجز (Booking Creation Timestamp)** in the **سجل حجز الموعد والتدقيق (Booking Audit Trail)** card.
3. The modal clearly contrasts:
   - **تاريخ ووقت تسجيل الحجز (Booked At)**: e.g. `2026-10-15 02:30 م`.
   - **الموعد المجدول (Scheduled Slot)**: e.g. `2026-11-04 11:00 ص`.
   - **رقم تذكرة الحجز (Booking Token)**: e.g. `#3`.
   - **وقت الحضور الفعلي (Actual Check-in)**: e.g. `02:52 م`.
   - **فارق الحضور**: e.g. `حضر متأخراً +15 دقيقة`.

---

> [!NOTE]
> **Cross-Reference Update (`specs/056-queue-telemetry-fixes`)**: Queue examination-entry tracking (`examinationStartTime`), split-shift active window resolution, card telemetry alignment across `bento`/`row`/`ticket` views, and Fail-Loud schedule error propagation were formally refined in `specs/056-queue-telemetry-fixes/`.
