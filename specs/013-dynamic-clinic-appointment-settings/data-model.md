# Data Model: Dynamic Settings & Configuration Schemas

## 1. Appointments Configuration Schema (`src/config/appointments.ts`)

```typescript
export interface AppointmentsConfig {
  pagination: {
    defaultDeskPageSize: number;
    defaultBatchPageSize: number;
    maxPageSize: number;
  };
  cache: {
    deskRevalidateSeconds: number;
    tag: string;
  };
  defaults: {
    durationMinutes: number;
    currency: string;
    appointmentType: string;
  };
  fallbacks: {
    practitionerNameAr: string;
    patientSalutationAr: string;
    defaultStatus: string;
  };
}
```

## 2. Queue Configuration Schema (`src/config/queue.ts`)

```typescript
export interface QueueConfig {
  redisTtl: {
    slotHoldSeconds: number;
    queueStateSeconds: number;
    doctorDelaySeconds: number;
    alertDedupSeconds: number;
  };
  sorting: {
    unrankedTieBreakerIndex: number;
  };
  keyPrefixes: {
    slotHold: string;
    bookingSeq: string;
    queueState: string;
    doctorDelay: string;
    alertDedup: string;
  };
}
```

## 3. Domain Status Groups (`src/modules/appointments/domain/appointment.types.ts`)

| Constant | Types Included | Usage |
|---|---|---|
| `TERMINAL_STATUSES` | `['Closed', 'Cancelled']` | Used by overlap queries, edits, and cancel guards |
| `ACTIVE_STATUSES` | `['Scheduled', 'Checked In', 'In Examination']` | Used by schedule occupies and queue calculations |
| `NO_SHOW_ELIGIBLE_STATUSES` | `['Scheduled', 'Checked In']` | Used by End-of-Day no-show batch transitions |
| `UNATTENDED_STATUSES` | `['Scheduled', 'Checked In']` | Appointments requiring attendance checks |
