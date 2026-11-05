# Data Model: Queue Telemetry & Dynamic Config

## 1. Clinic Defaults Schema Addition

```typescript
// src/modules/admin/clinic-settings.ts

export const QueueWaitThresholdsSchema = z.object({
  normalMinutes: z.number().int().min(1).max(180).default(15),
  moderateMinutes: z.number().int().min(1).max(240).default(30),
});

export type QueueWaitThresholds = z.infer<typeof QueueWaitThresholdsSchema>;

// Embedded in ClinicDefaultsSchema:
// queueWaitThresholds: QueueWaitThresholdsSchema.default({ normalMinutes: 15, moderateMinutes: 30 })
```

---

## 2. Queue Card Timing Object Contract

```typescript
// src/modules/appointments/domain/queue-card-timing.ts

export interface QueueCardTiming {
  // Scheduled & Delay Telemetry
  scheduledTimeFormatted: string;   // e.g. "11:00 ص"
  delayMinutes: number;             // e.g. 116
  projectedTimeFormatted: string;   // e.g. "04:36 م"
  isDelayed: boolean;               // delayMinutes > 0

  // Physical Arrival & Elapsed Wait Telemetry
  arrivalTimeFormatted: string;     // e.g. "02:52 م"
  elapsedWaitMinutes: number;       // e.g. 104
  elapsedWaitLabel: string;         // e.g. "104 دقيقة"
  waitingSeverity: 'normal' | 'moderate' | 'long';

  // Examination Telemetry (for in-exam cards)
  consultationElapsedMinutes?: number; // e.g. 45
  consultationElapsedLabel?: string;   // e.g. "45 دقيقة"
}
```

---

## 3. Patient Appointment Snapshot (Quick Card Modal)

```typescript
// src/modules/billing/types.ts

export interface CurrentAppointmentSnapshot {
  id: string;
  date: string;
  time: string;
  status: string;
  queueSequence?: number;
  checkInTimestamp?: string;
  bookingCreationDateTime?: string; // ERPNext creation timestamp (e.g. "2026-10-15 14:32:10")
  practitionerId?: string;
  practitionerName?: string;
  serviceName?: string;
  durationMinutes?: number;
  notes?: string;
  financial: AppointmentFinancialSnapshot;
}
```
