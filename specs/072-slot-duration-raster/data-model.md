# Data Model: Dynamic Slot Rastering & Duration Accommodation

**Feature**: `072-slot-duration-raster`

---

## 1. Slot Entities & State Definitions

### SlotStatus (Domain Enum)
```typescript
export type SlotStatus =
  | 'available'          // 0% reserved, can accommodate
  | 'partially_reserved' // >0% reserved, BUT can accommodate requested duration
  | 'disabled'           // Cannot accommodate requested duration due to conflict/deficit
  | 'reserved'           // 100% reserved by confirmed appointment(s)
  | 'pending'            // 100% reserved by unconfirmed appointment(s)
  | 'held'               // Locked by an active temporary Redis lease
  | 'break'              // Doctor break period
  | 'delayed_start';     // Doctor delayed start with approved excuse
```

### AvailableSlot (Domain Interface)
```typescript
export interface AvailableSlot {
  startTime: string;            // 'HH:mm' (24-hour clinic time)
  endTime: string;              // 'HH:mm'
  durationMinutes: number;      // Effective requested appointment duration
  isAvailable: boolean;         // True if can be booked (available or accommodating partial)
  status: SlotStatus;           // Status reflecting both occupancy and accommodation
  reservedMinutes: number;      // Occupied minutes within this slot window
  reservedPercentage: number;   // 0 - 100%
  conflicts: SlotConflictItem[];// List of overlapping bookings
  canAccommodate: boolean;      // Whether slot can fit the requested appointment
  canAccommodateReason?: string;// Detailed human-readable explanation
  isHeld: boolean;              // Held in Redis
  holdExpiresAt?: number;       // Epoch timestamp
  hasConfirmedConflict?: boolean;
  periodIndex?: number;
  periodName?: string;
}
```

---

## 2. Dynamic Raster Options

### GenerateSlotsOptions
```typescript
export interface GenerateSlotsOptions {
  bufferMinutes?: number;       // Post-appointment buffer (default: 0)
  rasterMinutes?: number;       // Grid step interval; defaults to min(serviceDuration, 15)
  leadTimeMinutes?: number;     // Booking cutoff before slot start
  locale?: 'ar' | 'en';
  breaks?: DoctorBreak[];
  approvedDelayMinutes?: number;
  heldIntervals?: Array<{
    startMinutes: number;
    endMinutes: number;
    expiresAt?: number;
    holderId?: string;
  }>;
}
```
