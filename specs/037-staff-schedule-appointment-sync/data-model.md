# Data Model: Staff & Doctor Schedule Synchronization (Feature 037)

## 1. Entities & Schemas

### 1.1 `StaffWeeklySchedule` (Redis Entity: `roster:schedule:{userId}` & `roster:schedule:practitioner:{practitionerId}`)

```typescript
export interface WorkingBreak {
  id: string;
  fromTime: string; // 'HH:mm' e.g. '14:00'
  toTime: string;   // 'HH:mm' e.g. '14:30'
  reason?: string;  // e.g. 'صلاة وغداء'
}

export interface WorkingPeriod {
  id: string;
  periodName: string; // e.g. 'فترة صباحية'
  fromTime: string;   // 'HH:mm' e.g. '09:00'
  toTime: string;     // 'HH:mm' e.g. '14:00'
  slotDurationMinutes?: number; // default 30
  breaks?: WorkingBreak[];
}

export interface DayWorkingConfig {
  dayOfWeek: string;  // 'Saturday' | 'Sunday' | 'Monday' | 'Tuesday' | 'Wednesday' | 'Thursday' | 'Friday'
  dayNumber: number;  // 0 = Sunday, 1 = Monday, ..., 6 = Saturday
  isWorkingDay: boolean;
  fromTime: string;   // Overall span start 'HH:mm'
  toTime: string;     // Overall span end 'HH:mm'
  slotDurationMinutes?: number;
  periods?: WorkingPeriod[];
}

export interface StaffWeeklySchedule {
  userId: string;         // e.g. 'admin@nutri-shift.com'
  employeeId: string;     // e.g. 'admin@nutri-shift.com'
  practitionerId?: string | null; // e.g. 'Mahmoud Mostafa'
  days: DayWorkingConfig[];
  defaultShiftId?: string | null;
  holidayListId?: string | null;
  updatedAt: string;      // ISO 8601 string
}
```

### 1.2 `WorkingWindow` (Appointment Engine Domain Model)

```typescript
export interface WorkingWindow {
  fromTime: string; // 'HH:mm' e.g. '09:00'
  toTime: string;   // 'HH:mm' e.g. '14:00'
}
```

### 1.3 `PractitionerStaffMapping` (Canonical Association)

```typescript
export interface PractitionerStaffMapping {
  userId: string;               // Portal email / user account
  employeeId: string;           // HR Employee ID
  practitionerId: string;       // ERPNext Healthcare Practitioner name
  practitionerSlug: string;     // Normalized slug (e.g. 'mahmoud-mostafa')
  fullName: string;             // Arabic display name
  isClinicalDoctor: boolean;    // true for doctors conducting patient consultations
}
```

---

## 2. Validation & Invariants

1. **Working Period Timing**:
   - `fromTime < toTime` for every period.
   - Multiple periods within a single day MUST NOT overlap: `period[i].toTime <= period[i+1].fromTime`.
   - All periods must fall within the overall bounds of `day.fromTime` and `day.toTime`.
2. **Break Timing**:
   - `break.fromTime < break.toTime`.
   - Every break must reside entirely within its parent period: `period.fromTime <= break.fromTime` and `break.toTime <= period.toTime`.
3. **Dual-Index Redis Storage**:
   - Saving a schedule with `practitionerId` writes to both `roster:schedule:{userId}` and `roster:schedule:practitioner:{normalizedPractitionerId}`.
   - Reading by practitioner ID normalizes whitespace, prefixes (`Dr.`, `dr-`), and case.
4. **Day Off Semantics**:
   - When `isWorkingDay === false`, `periods` must resolve to an empty array `[]` when querying `getPractitionerDaySchedule`.
   - Slot generator returns zero available slots and `isDayOff: true`.

---

## 3. State Transitions

```
[Admin Opens Modal]
       │
       ▼
[Loads from Redis / Defaults]
       │
       ▼
[Admin Edits Periods & Breaks]
       │
       ▼
[Validate Periods & Breaks] (schedule-validator)
       │
   (Valid)
       ▼
[Save to Redis (userId + practitionerId)]
       │
       ├───────────────────────────────────────────┐
       ▼                                           ▼
[Sync ERPNext Practitioner Schedule]      [Invalidate Next.js Tags]
(Updates time_slots on linked doc)        - 'roster-schedule'
                                          - 'practitioner-schedules'
                                          - 'practitioner-{id}'
```
