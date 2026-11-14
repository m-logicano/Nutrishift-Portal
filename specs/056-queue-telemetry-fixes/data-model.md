# Data Model: Queue Telemetry, Active Shift Resolution & Fail-Loud Contracts

**Feature**: `056-queue-telemetry-fixes`  
**Date**: 2026-11-11  
**Spec**: [`spec.md`](./spec.md)

---

## 1. Domain Entities & State Interfaces

### 1.1 Updated `QueueCardTimingData` & `QueueTimingComputationInput`

Extends the queue timing model (`014` / `016` / `021`) with explicit examination entry separation and Fail-Loud diagnostics:

```typescript
export interface QueueTimingAppointmentInput {
  id: string;
  appointmentTime: string;                  // 'HH:mm' or 'HH:mm:ss'
  checkInTimestamp?: string | null;         // Reception physical arrival ('YYYY-MM-DD HH:mm:ss')
  examinationStartTime?: string | null;     // Room entry timestamp ('YYYY-MM-DD HH:mm:ss')
  examinationEndTime?: string | null;       // Room exit timestamp ('YYYY-MM-DD HH:mm:ss')
  status: string;
  duration?: number | null;
}

export interface QueueCardTimingData {
  rank: number;
  isInConfidenceWindow: boolean;

  // Reception Arrival
  arrivalTimeFormatted: string;             // e.g. '01:36 م' (or '--' if unarrived / invalid)
  rawCheckInTimestamp?: string;
  elapsedWaitMinutes: number;
  waitingSeverity: 'normal' | 'moderate' | 'long';
  elapsedWaitLabel: string;

  // Room Entry & Examination Timer (ONLY populated for 'In Examination' or completed)
  rawExaminationStartTime?: string;
  examinationStartTimeFormatted?: string;   // e.g. '09:01 م' (NEVER falls back to checkInTimestamp)
  missingExamStartWarning?: boolean;        // True if In Examination lacks valid examinationStartTime
  consultationElapsedMinutes?: number;    // max(0, nowMinutes - examStartMinutes); undefined if missing
  consultationElapsedLabel?: string;

  // Slot Timing Progression
  originalSlot: string;
  originalSlotFormatted: string;
  slot_after_delay: string;
  slot_after_delay_raw: string;
  doctorDelayMinutes: number;
  doctorDelayLabel: string;
  calculated_expected_actual_slot_time: string;
  calculated_expected_actual_slot_time_raw: string;
  queueCongestionDelayMinutes: number;
  delayMinutes: number;
  delayStatus: 'on_time' | 'minor_delay' | 'major_delay';
  delayLabel: string;
  delayColumnValue: string;
  updatedSlot: string;
  updatedSlotFormatted: string;
  estimatedRemainingWaitMinutes: number;
  estimatedRemainingLabel: string;
}
```

---

### 1.2 Multi-Window Practitioner Schedule Snapshot (`WorkingWindow[]`)

Replaces naive `[windows[0].fromTime, windows[last].toTime]` collapsing when practitioners work split shifts (`044`):

```typescript
export interface WorkingWindow {
  fromTime: string;      // 'HH:mm'
  toTime: string;        // 'HH:mm' ('00:00' normalized to 1440 for interval math)
  periodIndex?: number;
  periodName?: string;
}

export interface PractitionerScheduleSnapshot {
  practitionerId: string;
  windows: WorkingWindow[];
  activeBounds: {
    schedStart: string | null;
    schedEnd: string | null;
    activeWindowIndex?: number;
    resolutionReason?: 'active_now' | 'next_upcoming' | 'latest_with_visits' | 'day_off' | 'error';
  };
  configurationError?: string; // Explicit Fail-Loud error message if ConfigurationError or fetch error occurred
}
```

---

### 1.3 Status Transition Mutation Payload (`AppointmentTransitionTimestamps`)

Returned by `updateAppointmentStatus` & `updateAppointmentStatusAction` on successful ERPNext write so optimistic UI state uses exact server `Africa/Cairo` timestamps:

```typescript
export interface AppointmentTransitionTimestamps {
  examinationStartTime?: string; // 'YYYY-MM-DD HH:mm:ss' when transitioning -> 'In Examination'
  checkInTimestamp?: string;     // 'YYYY-MM-DD HH:mm:ss' when transitioning -> 'Checked In' (non-Returned)
  examinationEndTime?: string;   // 'YYYY-MM-DD HH:mm:ss' when transitioning -> 'Closed'
  clinicalStatus?: 'Waiting' | 'In Examination' | 'Completed' | 'Returned' | null;
}
```

---

## 2. Validation Rules & Invariants

1. **Examination Entry Isolation Invariant**:
   - Let $T_{\text{checkIn}} = \text{timestampToMinutes}(\text{checkInTimestamp})$ and $T_{\text{examStart}} = \text{timestampToMinutes}(\text{examinationStartTime})$.
   - When `status === 'In Examination'`:
     - If $T_{\text{examStart}} \ne \text{null}$:
       - $\text{examinationStartTimeFormatted} = \text{formatTime12h}(T_{\text{examStart}})$
       - $\text{consultationElapsedMinutes} = \max(0, T_{\text{now}} - T_{\text{examStart}})$
       - $\text{missingExamStartWarning} = \text{false}$
       - $\text{activeExamExpectedFinishMinutes} = T_{\text{examStart}} + D_{\text{effective}}$
     - If $T_{\text{examStart}} = \text{null}$ (corrupted/legacy ERPNext state):
       - **MUST NOT** substitute $T_{\text{checkIn}}$ or $T_{\text{scheduled}}$.
       - $\text{examinationStartTimeFormatted} = \text{undefined}$, $\text{consultationElapsedMinutes} = \text{undefined}$, $\text{missingExamStartWarning} = \text{true}$.
       - For queue baseline chaining, fail safe to $\max(T_{\text{now}}, T_{\text{scheduled}})$ while displaying an explicit diagnostic warning.

2. **Uniform In-Examination UI Display Matrix (`QueueRowStripCard`, `QueueTimingStrip`, `QueueSplitTicketCard`)**:

| Parameter | `Waiting` (`Checked In` / `Returned`) | `In Examination` (`داخل الكشف`) |
|---|---|---|
| `الموعد الأصلي` | `originalSlotFormatted` | `originalSlotFormatted` |
| `الموعد بعد التأخير` | `slot_after_delay` (+ LTR delay badge if `> 0`) | **Hidden** |
| `الموعد الفعلي المتوقع` | `updatedSlotFormatted` (+ LTR delay badge if `> 0`) | **Hidden** |
| `وقت الحضور` | `arrivalTimeFormatted` | `arrivalTimeFormatted` |
| `وقت الدخول` | **Hidden** | `examinationStartTimeFormatted` (or Fail-Loud warning indicator) |
| `مدة الانتظار` / `مدة الكشف` | `elapsedWaitMinutes` | `consultationElapsedMinutes` (`مستمر منذ X دقيقة`) |

3. **Active Split-Shift Resolution Invariant**:
   - Normalize any `toTime === '00:00'` to `1440` minutes; normalize `fromMin = timeStringToMinutes(w.fromTime)`.
   - Given ordered windows $W = [w_0, \dots, w_{n-1}]$ and clinic `nowMinutes`:
     1. **Currently Inside Window**: If any $w_i$ satisfies $w_i.\text{fromMin} \le T_{\text{now}} < w_i.\text{toMin}$, select $w_i$.
     2. **Between Shifts / Upcoming Shift**: Otherwise, if any $w_i$ satisfies $w_i.\text{fromMin} > T_{\text{now}}$, prefer an unclosed past window **only** if active `Checked In` / `In Examination` appointments exist in that window; else select the earliest upcoming window $w_i$ (`not_started` before its start).
     3. **All Windows Ended**: Select the last window matching today's completed/booked visits, or $w_{n-1}$.
   - **No-Fallthrough Guard**: Closed appointments belonging exclusively to an earlier ended shift window (`examinationEndTime` or `appointmentTime` before the active window's `fromMin`) MUST NOT anchor the active evening window's `firstExamStartTime` when measuring current-shift start delay.

4. **All-Doctors Aggregation Invariant (`selectedPractitioner === 'all'`)**:
   - First resolve each active practitioner's **active shift window at `nowMinutes`** independently.
   - Aggregate `schedStart = min(resolved.fromTime)` and `schedEnd = max(resolved.toTime)` across practitioners whose resolved window is currently active or next-today (never mixing one doctor's ended `01:00–05:00` dawn window with evening `09:00–23:59` clinics at `21:01`).

5. **Threshold & Delay Formatting Invariants**:
   - Default delay threshold fallback MUST read `QUEUE_TIMING_BOUNDS.defaultDelayThresholdMinutes` (`10`), removing inline `15`.
   - `resolveWaitingSeverity`: align strict boundary condition (`elapsedWaitMinutes <= normalMinutes` or documented `< normalMinutes`) identically between `spec.md`, `queue-card-timing.ts`, and `queue-card-timing.test.ts`.
   - Signed delay strings (`+X د`, `+X س Y د تأخير`) MUST render inside an LTR directional scope (`dir="ltr"`) when placed in Arabic RTL layouts.
