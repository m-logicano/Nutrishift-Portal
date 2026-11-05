# Data Model: Modern Elegant Queue Patient Cards

**Feature**: `011-queue-patient-cards`  
**Date**: 2026-11-04  
**Target Surface**: `http://localhost:3001/admin/queue`

---

## 1. Entities & Types

### 1.1 `QueueCardTimingData`
Represents the derived real-time timing and queue telemetry for an individual appointment rendered on a queue card.

```typescript
export type DelayStatus = 'on_time' | 'minor_delay' | 'major_delay';
export type WaitingSeverity = 'normal' | 'moderate' | 'long';

export interface QueueCardTimingData {
  /** Original scheduled start time 'HH:mm' (e.g., '10:30') */
  originalSlot: string;

  /** Localized 12-hour formatted original slot (e.g., '10:30 ص') */
  originalSlotFormatted: string;

  /** Current calculated delay relative to schedule in minutes (>= 0) */
  delayMinutes: number;

  /** Delay classification category */
  delayStatus: DelayStatus;

  /** Localized Arabic label for the delay (e.g., 'في الموعد' or '+15 د تأخير') */
  delayLabel: string;

  /** Projected start slot after applying delay and preceding queue appointments 'HH:mm' */
  updatedSlot: string;

  /** Localized 12-hour formatted projected slot (e.g., '10:45 ص') */
  updatedSlotFormatted: string;

  /** Minutes elapsed since physical check-in arrival in clinic (>= 0) */
  elapsedWaitMinutes: number;

  /** Severity of elapsed waiting time for visual color indicators */
  waitingSeverity: WaitingSeverity;

  /** Localized Arabic label for elapsed waiting (e.g., 'انتظار: 25 دقيقة') */
  elapsedWaitLabel: string;

  /** Estimated remaining wait time in minutes before doctor admission */
  estimatedRemainingWaitMinutes: number;

  /** Localized Arabic label for remaining wait (e.g., '~10 دقائق متبقية' or 'جاهز للدخول') */
  estimatedRemainingLabel: string;

  /** If status is 'In Examination', minutes elapsed since consultation started */
  consultationElapsedMinutes?: number;
}
```

---

### 1.2 `QueueTimingContext`
Contextual parameters passed into the queue timing computation engine to evaluate cascaded delays.

```typescript
export interface QueueTimingContext {
  /** Current time in minutes from midnight in Africa/Cairo (0-1439) */
  nowMinutes: number;

  /** Default appointment duration in minutes (e.g., 30 or from clinic settings) */
  defaultDurationMinutes: number;

  /** If a patient is currently In Examination, their estimated finish time in minutes */
  activeExamExpectedFinishMinutes: number | null;

  /** Current practitioner delay in minutes (if precomputed) */
  baseDoctorDelayMinutes?: number;
}
```

---

### 1.3 `QueuePatientCardProps`
Component contract for the standalone `QueuePatientCard` widget.

```typescript
export interface QueuePatientCardProps {
  /** The appointment entity from TodayAppointmentItem */
  appt: TodayAppointmentItem;

  /** The 1-based queue sequence or rank */
  rank: number;

  /** True if this card is currently #1 in the waiting queue */
  isFirst: boolean;

  /** Precomputed timing telemetry for this appointment */
  timing: QueueCardTimingData;

  /** Callbacks for clinical and administrative transitions */
  onAdmit: (appointmentId: string) => void;
  onFinish: (appointmentId: string) => void;
  onNoShow: (appointmentId: string) => void;
  onCheckIn?: (appointmentId: string) => void;

  /** Callback when clicking patient name/card to open quick patient profile */
  onPatientClick?: (patientId: string, appointmentId: string) => void;

  /** Callback when toggling confirmation status */
  onConfirmationToggle?: (appointmentId: string, currentStatus: ConfirmationStatus) => void;

  /** Permission flag to allow confirmation toggling */
  canManageConfirmation?: boolean;

  /** Indicates an async transition is pending */
  isPending: boolean;

  /** Target appointment ID currently undergoing an async transition */
  actionTarget: string | null;
}
```

---

## 2. Validation Rules & Invariants

1. **Deterministic Timezone Rule**:
   - All minute conversions (`h * 60 + m`) and date comparisons must evaluate against `Africa/Cairo` time.
   - `originalSlotFormatted` and `updatedSlotFormatted` must be generated through `formatTime12h(time, { locale: 'ar' })`.
2. **Non-Negative Invariant**:
   - `delayMinutes >= 0`: Early arrivals or ahead-of-schedule flow must never display negative delay (`-10 د`). They are marked `في الموعد المحدد`.
   - `elapsedWaitMinutes >= 0`: Patients arriving ahead of their scheduled slot do not have negative wait times.
   - `estimatedRemainingWaitMinutes >= 0`: Cannot be negative. If `updatedSlot <= now`, it displays `جاهز للدخول الآن` (`0` min remaining).
3. **Delay Classification Thresholds**:
   - `delayMinutes == 0`: `delayStatus = 'on_time'` (Emerald `#059669`).
   - `1 <= delayMinutes <= 15`: `delayStatus = 'minor_delay'` (Amber `#d97706`).
   - `delayMinutes > 15`: `delayStatus = 'major_delay'` (Rose `#e11d48`).
4. **Waiting Severity Thresholds**:
   - `elapsedWaitMinutes < 15`: `waitingSeverity = 'normal'` (Slate/Emerald).
   - `15 <= elapsedWaitMinutes <= 30`: `waitingSeverity = 'moderate'` (Amber).
   - `elapsedWaitMinutes > 30`: `waitingSeverity = 'long'` (Rose with high alert indicator).
5. **Fail-Loud Status Transition Guards**:
   - Status transitions must conform to the domain state machine in `appointment.types.ts`:
     - `Scheduled` -> `Checked In`
     - `Checked In` -> `In Examination`
     - `In Examination` -> `Closed`
     - Any invalid jump must be rejected with a user-facing Arabic error banner.
