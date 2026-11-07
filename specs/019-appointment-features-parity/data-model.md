# Phase 1: Data Model & Entity Specifications

**Feature**: `019-appointment-features-parity`
**Status**: Completed (Updated with Confirmed/Pending & UI Parity)

---

## 1. Domain Entities & Schemas

### 1.1 Slot Status Taxonomy (`SlotStatus`)
```typescript
export type SlotStatus =
  | 'available'           // Free for requested duration
  | 'partially_reserved'  // Partially occupied by existing bookings/buffer
  | 'reserved'            // 100% occupied (contains confirmed appointments)
  | 'pending'             // 100% occupied by unconfirmed / pending appointments
  | 'held'                // Temporarily leased by another user in Redis
  | 'disabled';           // Blocked due to lead-time or schedule cutoff
```

### 1.2 Slot Conflict Item (`SlotConflictItem`)
Represents an appointment that overlaps with a candidate booking slot.
```typescript
export interface SlotConflictItem {
  id: string;                      // ERPNext appointment name (e.g. "HR-APP-2026-00012")
  patientId: string;               // e.g. "PAT-00421"
  patientName: string;             // e.g. "أحمد محمد محمود"
  serviceName: string;             // e.g. "استشارة تغذية سريرية"
  status: string;                  // e.g. "Scheduled", "Checked In"
  isConfirmed: boolean;            // true if confirmed/checked-in, false if pending
  startTime: string;               // "HH:mm" (24h)
  endTime: string;                 // "HH:mm" (24h)
  startTime12h: string;           // "9:15 ص" or "9:15 AM"
  endTime12h: string;             // "9:45 ص" or "9:45 AM"
  durationMinutes: number;         // e.g. 30
}
```

### 1.3 Enhanced Slot Entity (`AvailableSlot` / `Slot`)
```typescript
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

### 1.4 Booked Interval Input Entity (`BookedInterval`)
Pre-processed representation passed into pure slot generator function:
```typescript
export interface BookedInterval {
  id?: string;
  patientId?: string;
  patientName?: string;
  serviceName?: string;
  status?: string;
  isConfirmed?: boolean;
  startMinutes: number;
  endMinutes: number;
}
```

### 1.5 Day Status Summary (`DayStatusSummary`)
```typescript
export type DayCapacityStatus = 'available' | 'partially_reserved' | 'fully_reserved' | 'no_schedule';

export interface DayStatusSummary {
  date: string;                    // "YYYY-MM-DD"
  status: DayCapacityStatus;
  totalClinicMinutes: number;      // operating minutes from practitioner schedule
  reservedMinutes: number;         // total booked minutes
  freeMinutes: number;             // totalClinicMinutes - reservedMinutes
  reservedCount: number;           // active reservations count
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

export type DayStatusMap = Record<string, DayStatusSummary>;
```

### 1.6 Directory Row Parity (`TodayAppointmentItem`)
```typescript
export interface TodayAppointmentItem {
  id: string;
  patientId: string;
  patientName: string;
  practitionerId?: string;
  practitionerName: string;
  appointmentDate: string;
  appointmentTime: string;
  status: string;
  // Parity fields:
  slotAfterDelay?: string;         // HH:mm (adjusted for doctor delay)
  updatedSlot?: string;            // HH:mm (rescheduled slot time)
  patientPhone?: string;           // phone number
  patientImageUrl?: string;        // avatar URL
  visitSubtype?: string;           // e.g. "كشف جديد", "إعادة أولى"
}
```
