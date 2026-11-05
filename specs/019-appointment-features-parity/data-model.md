# Phase 1: Data Model & Entity Specifications

**Feature**: `019-appointment-features-parity`
**Status**: Completed

---

## 1. Domain Entities & Schemas

### 1.1 Slot Conflict Entity (`SlotConflictItem`)
Represents an appointment that collides or partially collides with a candidate booking slot.

```typescript
export interface SlotConflictItem {
  id: string;                      // ERPNext appointment name (e.g. "HR-APP-2026-00012")
  patientId: string;               // e.g. "PAT-00421"
  patientName: string;             // e.g. "أحمد محمد محمود"
  serviceName: string;             // e.g. "استشارة تغذية سريرية"
  status: 'Scheduled' | 'Checked In' | 'In Examination' | 'Closed' | 'Cancelled' | 'No-Show' | 'Open';
  startTime: string;               // "HH:mm" (24h)
  endTime: string;                 // "HH:mm" (24h)
  startTime12h: string;           // "9:15 ص" or "9:15 AM"
  endTime12h: string;             // "9:45 ص" or "9:45 AM"
  durationMinutes: number;         // e.g. 30
}
```

### 1.2 Enhanced Slot Entity (`AvailableSlot`)
Extended from existing basic interface to support partial reservation, status grading, and conflict diagnostics.

```typescript
export type SlotStatus =
  | 'available'           // 100% free for requested duration
  | 'partially_reserved'  // Partially occupied by existing bookings/buffer
  | 'reserved'            // 100% occupied by confirmed/scheduled appointments
  | 'held'                // Temporarily leased by another user in Redis
  | 'disabled';           // Blocked due to lead-time or schedule cutoff

export interface AvailableSlot {
  startTime: string;               // "HH:mm"
  endTime: string;                 // "HH:mm"
  durationMinutes: number;         // effective service duration (e.g. 30)
  isAvailable: boolean;            // true if selectable by the user
  status: SlotStatus;              // rich state taxonomy
  reservedMinutes: number;         // number of minutes occupied within slot interval
  reservedPercentage: number;      // 0 to 100
  conflicts: SlotConflictItem[];   // list of overlapping bookings
  canAccommodate: boolean;         // true if requested duration fits cleanly
  canAccommodateReason?: string;   // human-readable explanation in active locale
  isHeld: boolean;
  holdExpiresAt?: number;          // epoch ms
}
```

### 1.3 Day Status Capacity Entity (`DayStatusSummary`)
Parity with `AppointmentDayStatusService.php` from `mdiprove-local`.

```typescript
export type DayCapacityStatus = 'available' | 'partially_reserved' | 'fully_reserved' | 'no_schedule';

export interface DayStatusSummary {
  date: string;                    // "YYYY-MM-DD"
  status: DayCapacityStatus;
  totalClinicMinutes: number;      // total operating minutes from practitioner schedule
  reservedMinutes: number;         // total booked minutes
  freeMinutes: number;             // totalClinicMinutes - reservedMinutes
  reservedCount: number;           // pending + confirmed count
  totalAppointments: number;       // total appointments count on this day
  counts: {
    scheduled: number;
    checkedIn: number;
    inExamination: number;
    closed: number;
    noShow: number;
    cancelled: number;
  };
}

export type DayStatusMap = Record<string, DayStatusSummary>; // key: "YYYY-MM-DD"
```

### 1.4 Directory Appointment Row Enhancements (`TodayAppointmentItem`)
Additions to `TodayAppointmentItem` in `src/modules/admin/appointment-desk.ts`:

```typescript
export interface TodayAppointmentItem {
  // Existing fields: id, patientId, patientName, appointmentTime, appointmentDate, status, etc.
  
  // New Parity Fields from mdiprove-local:
  slotAfterDelay?: string;         // HH:mm (predicted examination time adjusted for doctor delay)
  updatedSlot?: string;            // HH:mm (rescheduled/updated slot time if modified)
  patientPhone?: string;           // contact phone number for quick access
  patientImageUrl?: string;        // patient avatar image
  visitSubtype?: string;           // "new_visit" | "1st_revisit" | "2nd_revisit" | "emergency" | "other"
}
```

---

## 2. Validation & Boundary Schemas

```typescript
export const GetDayStatusInputSchema = z.object({
  practitionerId: z.string().min(1),
  startDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  endDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
});
```
