# Data Model: Doctor's Shift Cockpit (006)

**Phase**: 1 — Design
**Date**: 2026-11-02
**Feature**: specs/006-doctor-shift-cockpit

---

## Entities

### 1. `ShiftMetrics` (computed, no persistence)

Pure computed value derived from the `TodayAppointmentItem[]` list already in memory. Not stored anywhere — recomputed on every render cycle via `useMemo`.

```typescript
/** All 6 cockpit KPIs for a single practitioner's current shift. */
export interface ShiftMetrics {
  /** KPI 1: All non-Cancelled appointments for this doctor today. */
  totalBooked: number;

  /** KPI 2: Appointments where confirmationStatus === 'Confirmed' OR paymentStatus === 'Paid'. */
  confirmed: number;

  /**
   * KPI 3: Patients physically present (Checked In + In Examination).
   * Always ≤ totalBooked.
   */
  inClinic: number;

  /** KPI 4: Completed consultations (status === 'Closed'). */
  completed: number;

  /**
   * KPI 5: Patients still to see (waiting + in exam room).
   * = inClinic (waiting patients who haven't been seen yet)
   */
  remaining: number;

  /**
   * KPI 6: Estimated shift end time.
   * Format: 'HH:mm' string in clinic local time (Africa/Cairo).
   * 'انتهى الدوام ✓' when remaining === 0.
   * null when calculation is not possible.
   */
  estFinishTime: string | null;
}
```

**Location**: `src/modules/admin/shift-metrics.ts` (new file)

---

### 2. `ConfirmationStatus` (new ERPNext field + TypeScript type)

```typescript
/** Tracks whether the patient has confirmed attendance for their appointment. */
export type ConfirmationStatus = 'Unconfirmed' | 'Confirmed' | 'Declined';

export const CONFIRMATION_STATUSES = ['Unconfirmed', 'Confirmed', 'Declined'] as const;

export const DEFAULT_CONFIRMATION_STATUS: ConfirmationStatus = 'Unconfirmed';
```

**Location**: `src/modules/appointments/domain/appointment.types.ts` (extend existing file)

**ERPNext field**:
| Property | Value |
|---|---|
| Field Name | `custom_confirmation_status` |
| DocType | `Patient Appointment` |
| Field Type | `Select` |
| Options | `Unconfirmed\nConfirmed\nDeclined` |
| Default | `Unconfirmed` |
| In List View | No |
| Read Only | No (receptionist can set) |

---

### 3. `TodayAppointmentItem` — Extended Fields

Extend the existing interface in `src/modules/admin/appointment-desk.ts`:

```typescript
// New field added to existing interface
export interface TodayAppointmentItem {
  // ... all existing fields unchanged ...

  /** NEW: Confirmation status from ERPNext custom field. */
  confirmationStatus?: ConfirmationStatus;
}
```

**ERPNext query change**: Add `"custom_confirmation_status"` to the fields list in `getAppointmentsList()`.

**Fallback derivation** (when `custom_confirmation_status` is null/empty):
```typescript
const confirmationStatus: ConfirmationStatus =
  (rec.custom_confirmation_status as ConfirmationStatus | null) ??
  (paymentStatus === 'Paid' ? 'Confirmed' : 'Unconfirmed');
```

---

### 4. `DeskAppointmentDocSchema` — Extended Zod Schema

```typescript
const DeskAppointmentDocSchema = AppointmentDocSchema.extend({
  // ... all existing fields ...
  custom_confirmation_status: z.string().optional().nullable(),  // NEW
});
```

---

### 5. `LiveQueueBoard` Props — New Field

```typescript
export interface LiveQueueBoardProps {
  initialAppointments: TodayAppointmentItem[];
  activePractitioners: PractitionerConfig[];
  defaults: ClinicDefaults;

  /** NEW: The practitioner ID of the logged-in dietitian, or undefined for admin/receptionist. */
  loggedInPractitionerId?: string;
}
```

---

## State Transitions

### Confirmation Status Transitions

```
Unconfirmed ──[receptionist confirms call]──→ Confirmed
Confirmed   ──[receptionist marks declined]──→ Declined
Declined    ──[receptionist re-confirms]───→ Confirmed
Unconfirmed ←──[payment reversed]─────────── Confirmed  (fallback re-derives to Unconfirmed)
```

> **Note**: `paymentStatus === 'Paid'` overrides any explicit `custom_confirmation_status` for metric KPI-2 computation. This ensures payment is always treated as confirmation.

---

## Validation Rules

| Field | Rule |
|---|---|
| `ShiftMetrics.remaining` | Must always equal `inClinic` (not `confirmed - completed`) — avoids negative values from no-shows |
| `ShiftMetrics.estFinishTime` | Must use clinic timezone (`'Africa/Cairo'`); never raw UTC |
| `TodayAppointmentItem.confirmationStatus` | Never `undefined` after mapping — always falls back to `'Unconfirmed'` |
| `loggedInPractitionerId` | When `staffRole === 'dietitian'` and no match found, `undefined` (fallback to 'all' view) |

---

## Computed Metric Logic (Reference Implementation)

```typescript
// src/modules/admin/shift-metrics.ts

import type { TodayAppointmentItem } from './appointment-desk';

const ACTIVE_CLINIC_STATUSES = ['Scheduled', 'Checked In', 'In Examination', 'No-Show'] as const;
const IN_CLINIC_STATUSES = ['Checked In', 'In Examination'] as const;
const FALLBACK_DURATION_MINUTES = 30;

export function computeShiftMetrics(
  appointments: TodayAppointmentItem[],
  practitionerId: string | 'all',
  defaultDurationMinutes: number,
): ShiftMetrics {
  const mine = practitionerId === 'all'
    ? appointments
    : appointments.filter(
        (a) => a.practitionerId === practitionerId ||
               a.practitionerName?.includes(practitionerId)
      );

  const totalBooked = mine.filter(
    (a) => !['Cancelled'].includes(a.status)
  ).length;

  const confirmed = mine.filter(
    (a) => a.confirmationStatus === 'Confirmed' || a.paymentStatus === 'Paid'
  ).length;

  const inClinic = mine.filter(
    (a) => (IN_CLINIC_STATUSES as readonly string[]).includes(a.status)
  ).length;

  const completed = mine.filter((a) => a.status === 'Closed').length;

  const remaining = mine.filter(
    (a) => (IN_CLINIC_STATUSES as readonly string[]).includes(a.status)
  ).length;

  const duration = defaultDurationMinutes > 0 ? defaultDurationMinutes : FALLBACK_DURATION_MINUTES;

  let estFinishTime: string | null = null;
  if (remaining === 0) {
    estFinishTime = 'انتهى الدوام ✓';
  } else {
    const finishMs = Date.now() + remaining * duration * 60 * 1000;
    estFinishTime = new Intl.DateTimeFormat('ar-EG-u-nu-latn', {
      hour: '2-digit',
      minute: '2-digit',
      hour12: true,
      timeZone: 'Africa/Cairo',
    }).format(new Date(finishMs));
  }

  return { totalBooked, confirmed, inClinic, completed, remaining, estFinishTime };
}
```

---

## File Map

| File | Change Type | Purpose |
|---|---|---|
| `src/modules/admin/shift-metrics.ts` | **NEW** | `ShiftMetrics` interface + `computeShiftMetrics()` pure function |
| `src/modules/appointments/domain/appointment.types.ts` | **EXTEND** | Add `ConfirmationStatus` type + constants |
| `src/modules/admin/appointment-desk.ts` | **EXTEND** | Add `custom_confirmation_status` to schema + interface + mapping |
| `src/actions/admin.ts` | **EXTEND** | Add `updateConfirmationStatusAction` |
| `src/components/admin/LiveQueueBoard.tsx` | **EXTEND** | New `loggedInPractitionerId` prop, cockpit strip UI, auto-lock logic |
| `src/app/admin/queue/page.tsx` | **EXTEND** | Widen `requireStaff` roles, compute + pass `loggedInPractitionerId` |
| `test/shift-metrics.test.ts` | **NEW** | Unit tests for `computeShiftMetrics` |
