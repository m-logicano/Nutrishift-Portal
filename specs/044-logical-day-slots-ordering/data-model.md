# Phase 1: Data Model Specification

## Feature 044: Logical Day Chronological Ordering for Appointment Slots & Schedules

### 1. Domain Entities & Schemas

#### WorkingWindow (`src/modules/appointments/infrastructure/schedule.repo.ts`)
```typescript
export interface WorkingWindow {
  fromTime: string;      // 'HH:mm' 24h format (e.g. '01:00', '09:00')
  toTime: string;        // 'HH:mm' 24h format (e.g. '05:00', '23:59')
  periodIndex?: number;  // 0-indexed position
  periodName?: string;   // e.g. 'وردية ليلية', 'دوام رئيسي'
}
```

#### AvailableSlot (`src/modules/appointments/domain/slot-generator.ts`)
```typescript
export interface AvailableSlot {
  startTime: string;            // 'HH:mm'
  endTime: string;              // 'HH:mm'
  durationMinutes: number;
  isAvailable: boolean;
  status: SlotStatus;
  reservedMinutes: number;
  reservedPercentage: number;
  conflicts: SlotConflictItem[];
  canAccommodate: boolean;
  canAccommodateReason?: string;
  isHeld: boolean;
  holdExpiresAt?: number;
  hasConfirmedConflict?: boolean;
  periodIndex?: number;         // Index of parent working window
  periodName?: string;          // Name of parent working window
}
```

### 2. Time-Band Partition Model (`ReceptionSlotGrid.tsx`)

```typescript
export interface SlotTimeBands {
  nightSlots: Slot[];    // startTime < '07:00' (00:00 to 06:59)
  morningSlots: Slot[];  // '07:00' <= startTime < '13:00' (07:00 to 12:59)
  eveningSlots: Slot[];  // startTime >= '13:00' (13:00 to 23:59)
}
```

### 3. Chronological Invariants
1. **Window Invariant**: For any list of `WorkingWindow` returned for a day:
   `windows[i].fromTime <= windows[i + 1].fromTime`.
2. **Slot Invariant**: For any list of `AvailableSlot` generated for a day:
   `slots[i].startTime <= slots[i + 1].startTime`.
3. **Partition Invariant**:
   - `max(nightSlots.startTime) < min(morningSlots.startTime)` (when both non-empty).
   - `max(morningSlots.startTime) < min(eveningSlots.startTime)` (when both non-empty).
