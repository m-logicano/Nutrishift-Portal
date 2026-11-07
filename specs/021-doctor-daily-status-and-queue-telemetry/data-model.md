# Data Model: Doctor Daily Status & Queue Telemetry

**Feature**: `021-doctor-daily-status-and-queue-telemetry`  
**Date**: 2026-11-05  
**Spec**: `specs/021-doctor-daily-status-and-queue-telemetry/spec.md`

---

## 1. Domain Entities & Interfaces

### 1.1 `DoctorShiftTelemetry`
The complete telemetry payload representing a doctor's operational status and clinic flow for the active day.

```typescript
export interface DoctorPatientFlowItem {
  id: string;
  patientId: string;
  patientName: string;
  patientPhone?: string;
  appointmentTime: string;        // 'HH:mm'
  appointmentTimeFormatted: string; // '02:45 م'
  slotAfterDelayFormatted?: string; // '06:45 م'
  expectedSlotFormatted?: string;   // '06:45 م'
  entryTimeFormatted?: string;     // '05:09 م'
  durationElapsedMinutes?: number; // Active consultation elapsed minutes
}

export type DoctorShiftStatus =
  | 'not_started'             // Doctor has not arrived, shift not started
  | 'waiting_for_first_exam'  // Shift started or arrived, but no patient examined yet
  | 'in_examination'          // Currently examining a patient
  | 'ready_for_next'          // Room is clear, ready to call next patient
  | 'break'                   // Scheduled or temporary break
  | 'shift_ended';            // Shift completed

export interface DoctorShiftTelemetry {
  practitionerId: string;
  practitionerName: string;
  
  // Working Schedule
  schedStart: string | null;          // '09:00' (24h)
  schedStartFormatted: string | null; // '09:00 ص'
  schedEnd: string | null;            // '13:00' (24h)
  schedEndFormatted: string | null;   // '01:00 م'
  
  // Doctor Attendance & Timing
  doctorArrivalTime: string | null;          // '09:15'
  doctorArrivalTimeFormatted: string | null; // '09:15 ص'
  firstExamStartTime: string | null;         // '09:25'
  firstExamStartTimeFormatted: string | null;// '09:25 ص'
  firstExamStarted: boolean;
  
  // Calculated Delay
  doctorDelayMinutes: number;           // e.g. 240
  doctorDelayFormatted: string;         // '+4 س تأخير' or 'في الموعد تماماً'
  isDelayed: boolean;                   // true if delay > threshold
  
  // Consultation Velocity
  averageVisitDurationMinutes: number;  // e.g. 18
  completedVisitsCount: number;         // e.g. 4
  
  // Operational State
  status: DoctorShiftStatus;
  statusLabel: string;                  // Localized Arabic description
  
  // Patient Flow Chips (Parity with mdiprove-local)
  currentPatientInExam: DoctorPatientFlowItem | null;
  nextPatient: DoctorPatientFlowItem | null;
  afterNextPatient: DoctorPatientFlowItem | null;
  
  // Aggregated Counts
  totalBooked: number;
  confirmedCount: number;
  waitingCount: number;
  inClinicCount: number;
  completedCount: number;
  noShowCount: number;
}
```

---

### 1.2 Enhanced `QueueCardTimingData`
Updated timing telemetry for queue cards ensuring complete transparency between static delay offset and live dynamic expectation.

```typescript
export interface QueueCardTimingData {
  rank: number;
  isInConfidenceWindow: boolean;

  // 1. Scheduled Original Slot
  originalSlot: string;                  // '14:45'
  originalSlotFormatted: string;         // '02:45 م'

  // 2. Slot After Doctor Delay (Static Delay Offset)
  slot_after_delay_raw: string;          // '18:45'
  slot_after_delay: string;              // '06:45 م'
  doctorDelayMinutes: number;            // 240
  doctorDelayLabel: string;              // '+4 س تأخير'
  
  // 3. Expected Actual Slot (Dynamic Chained Projection)
  calculated_expected_actual_slot_time_raw: string; // '18:45'
  calculated_expected_actual_slot_time: string;     // '06:45 م'
  updatedSlot: string;                              // Alias
  updatedSlotFormatted: string;                     // Alias
  queueCongestionDelayMinutes: number;              // Difference between expected slot and slot_after_delay

  // 4. Physical Arrival / Check-in Time
  rawCheckInTimestamp?: string;
  arrivalTimeFormatted: string;          // '05:09 م'

  // 5. Elapsed Waiting Duration (Real-time ticking)
  elapsedWaitMinutes: number;            // 96
  elapsedWaitLabel: string;              // 'انتظار: 1 س 36 د'
  waitingSeverity: 'normal' | 'moderate' | 'long';

  // 6. In Examination Active Consultation Timer
  consultationElapsedMinutes?: number;
  consultationElapsedLabel?: string;     // 'مستمر منذ 18 دقيقة'
}
```

---

## 2. Validation Rules & Invariants

1. **Scheduled Start Invariant**:
   If practitioner schedule exists, $\text{schedStart}$ and $\text{schedEnd}$ must be valid 24h `HH:mm` strings. If no schedule is linked in ERPNext, throw `ConfigurationError` (Fail Loud).
2. **Doctor Delay Calculation**:
   $$\text{doctorDelayMinutes} = \begin{cases}
     \max(0, T_{\text{firstExam}} - T_{\text{schedStart}}) & \text{if first exam started} \\
     \max(0, T_{\text{doctorArrival}} - T_{\text{schedStart}}) & \text{if doctor arrived but no exam} \\
     \max(0, T_{\text{now}} - T_{\text{schedStart}}) & \text{if } T_{\text{now}} > T_{\text{schedStart}} \text{ and not arrived} \\
     0 & \text{otherwise}
   \end{cases}$$
3. **Elapsed Wait Duration Non-Negative & Active**:
   $$\text{elapsedWaitMinutes} = \max(0, T_{\text{now}} - T_{\text{checkIn}})$$
   Re-evaluated every 30 seconds with local Cairo wall clock.
