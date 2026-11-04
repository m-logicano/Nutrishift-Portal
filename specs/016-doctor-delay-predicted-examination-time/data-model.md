# Data Model: Dynamic Doctor Delay & Adaptive Predicted Examination Time

**Feature**: `016-doctor-delay-predicted-examination-time`  
**Date**: 2026-11-04  

---

## 1. Schema Definitions & Zod Models

### 1.1 Clinic-Level Queue Timing Settings Schema
Stored in `ClinicDefaultsSchema` (`src/modules/admin/clinic-settings.ts`):

```ts
import { z } from 'zod';

export const QueueTimingSettingsSchema = z.object({
  /** Rank threshold below which high-confidence projected slot time is displayed and alerted (default: 4) */
  projectionWindowRank: z.number().int().min(1).max(20).default(4),

  /** Delay variance in minutes required before showing an alert badge (default: 10m) */
  delayThresholdMinutes: z.number().int().min(1).max(120).default(10),

  /** Inter-appointment turnaround buffer inserted between consultations (default: 2m) */
  turnaroundBufferMinutes: z.number().int().min(0).max(30).default(2),

  /** Flag to toggle adaptive pacing factor calculation vs flat nominal durations */
  enableAdaptivePacing: z.boolean().default(true),

  /** Minimum completed consultations required today before pacing multiplier activates */
  minCompletedSamplesForPacing: z.number().int().min(1).max(10).default(2),

  /** Outlier duration ceiling in minutes (default: 90m) */
  maxPacingDurationMinutes: z.number().int().min(30).max(180).default(90),

  /** Outlier duration floor in minutes (default: 5m) */
  minPacingDurationMinutes: z.number().int().min(1).max(30).default(5),
});

export type QueueTimingSettings = z.infer<typeof QueueTimingSettingsSchema>;
```

---

## 2. Domain Entities & Telemetry Interfaces

### 2.1 Completed Consultation Sample
Used to calculate real-time pacing multiplier:

```ts
export interface CompletedConsultationSample {
  appointmentId: string;
  practitionerId: string;
  scheduledDurationMinutes: number;
  actualDurationMinutes: number;
  completedAtMinutes: number;
}
```

### 2.2 Practitioner Pacing Telemetry
Computed dynamically or cached in Redis:

```ts
export interface PractitionerPacingTelemetry {
  practitionerId: string;
  date: string;
  completedCount: number;
  pacingMultiplier: number; // e.g. 1.15 = 15% slower than nominal
  isAdaptiveActive: boolean; // true if completedCount >= minCompletedSamplesForPacing
  averageActualDurationMinutes: number;
  averageNominalDurationMinutes: number;
  aggregateDoctorDelayMinutes: number; // Start delay + drift
}
```

### 2.3 Enhanced QueueCardTimingData
Output format consumed by queue cards and rows:

```ts
export type DelayStatus = 'on_time' | 'minor_delay' | 'major_delay';
export type WaitingSeverity = 'normal' | 'moderate' | 'long';

export interface QueueCardTimingData {
  /** Sequential queue position (1 = Up Next, 2, 3, 4...) */
  rank: number;

  /** Whether patient is within the high-confidence window (rank <= projectionWindowRank) */
  isInConfidenceWindow: boolean;

  /** Formatted original scheduled slot (e.g. '11:00 ص') */
  originalSlotFormatted: string;
  originalSlotMinutes: number;

  /** Formatted updated / projected start time (e.g. '11:35 ص') */
  updatedSlotFormatted: string;
  updatedSlotMinutes: number;

  /** Delay in minutes relative to scheduled slot (positive = late, negative/zero = on time) */
  delayMinutes: number;
  delayStatus: DelayStatus;
  delayLabel: string; // e.g. '+25 د تأخير' or 'في الموعد'

  /** Actual physical arrival time (e.g. '10:45 ص') */
  arrivalTimeFormatted: string;
  rawCheckInTimestamp?: string;

  /** Elapsed waiting duration in clinic since check-in */
  elapsedWaitMinutes: number;
  waitingSeverity: WaitingSeverity;
  elapsedWaitLabel: string;

  /** If in examination, minutes elapsed since start */
  consultationElapsedMinutes?: number;
  consultationElapsedLabel?: string;

  /** Predicted duration for this consultation */
  predictedDurationMinutes: number;
}
```

---

## 3. Calculation Flow & State Transitions

```mermaid
flowchart TD
    A[Start Batch Queue Recalculation] --> B{Fetch Doctor's Completed Visits Today}
    B -->|Count >= minSamples| C[Compute Adaptive Pacing Multiplier α]
    B -->|Count < minSamples| D[Use Baseline Multiplier α = 1.0]
    
    C --> E[Evaluate Active Consultation In Examination]
    D --> E
    
    E --> F[Calculate Expected Active Finish Time]
    F --> G[Iterate Waiting Patients by FIFO Arrival Rank]
    
    G --> H{For Patient k}
    H --> I[Predict Consultation Duration: Nominal * α]
    I --> J[Project Start Time: PrevFinish + Buffer]
    J --> K[Compute Delay: ProjectedStart - ScheduledSlot]
    K --> L{k <= projectionWindowRank?}
    L -->|Yes: e.g. Rank 4| M[Flag isInConfidenceWindow = true, High-Confidence Alert]
    L -->|No: Rank > 4| N[Flag isInConfidenceWindow = false, Standard Projection]
    M --> O[Next Patient in Queue]
    N --> O
    O -->|All Processed| P[Return Timing Map to LiveQueueBoard]
```
