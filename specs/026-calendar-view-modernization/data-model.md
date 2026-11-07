# Data Model: Modern Interactive Clinical Calendar View

**Feature**: `026-calendar-view-modernization`  
**Date**: 2026-11-06  
**Status**: Completed  

---

## 1. Domain Entities & Type Definitions

The clinical calendar aggregates doctor schedules, capacity utilization metrics, and appointment records across dates.

### 1.1 `DayCapacityStatus` (Enum/Union)
Represents the operational state of a practitioner on a given calendar date:
```typescript
export type DayCapacityStatus =
  | 'available'          // Has open slots & scheduled hours (>0 free minutes)
  | 'partially_reserved' // Some slots booked, but free minutes still remain
  | 'fully_reserved'     // 100% of clinic minutes occupied or 0 free minutes left
  | 'no_schedule';       // Clinic holiday, Friday weekend, or doctor off-duty
```

### 1.2 `DayStatusSummary` (Interface)
Aggregated telemetry for a single date in the calendar:
```typescript
export interface DayStatusSummary {
  /** ISO Date string: 'YYYY-MM-DD' */
  date: string;

  /** Overall operational capacity status */
  status: DayCapacityStatus;

  /** Total scheduled clinic minutes for the practitioner on this date */
  totalClinicMinutes: number;

  /** Total reserved/booked minutes across all non-cancelled appointments */
  reservedMinutes: number;

  /** Remaining free minutes available for booking */
  freeMinutes: number;

  /** Number of reserved appointments */
  reservedCount: number;

  /** Total appointment count on this date */
  totalAppointments: number;

  /** Status breakdown breakdown */
  counts: {
    scheduled: number;      // 'مجدول'
    checkedIn: number;      // 'بالعيادة'
    inExamination: number;  // 'في الكشف'
    closed: number;         // 'مكتمل'
    noShow: number;         // 'لم يحضر'
    cancelled: number;      // 'ملغي'
  };
}
```

### 1.3 `CalendarFilterState` (Client State Interface)
Client-side interactive state driving the calendar view, legend filtering, and inspector drawer:
```typescript
export interface CalendarFilterState {
  /** Active view mode */
  viewMode: 'month' | 'week';

  /** Selected practitioner ID */
  selectedDoctorId: string;

  /** Active date cursor (month / week anchor) */
  currentDate: Date;

  /** Interactive legend filter chip */
  statusFilter: 'all' | 'available' | 'partially_reserved' | 'fully_reserved';

  /** Currently clicked day ISO date ('YYYY-MM-DD' or null) */
  selectedDayDate: string | null;

  /** Active appointment status filter inside Day Inspector drawer */
  inspectorStatusFilter: 'all' | 'scheduled' | 'checkedIn' | 'inExamination' | 'closed';

  /** Quick appointment booking modal control state */
  quickBookingOpen: boolean;

  /** Pre-filled date for quick booking triggered from Day Inspector */
  bookingInitialDate?: string;
}
```

---

## 2. Validation Rules & Bounds

| Field / Property | Rule | Boundary Condition | Violation Handling |
| :--- | :--- | :--- | :--- |
| `date` | Format `YYYY-MM-DD` | Must be a valid Gregorian calendar date | Fallback to current clinic today (`getClinicToday()`) |
| `totalClinicMinutes` | Positive Integer | $\ge 0$, typically 0 to 960 (up to 16h) | Fail loud if negative |
| `freeMinutes` | Positive Integer | $\max(0, \text{totalClinicMinutes} - \text{reservedMinutes})$ | Cannot be negative |
| `occupancyPercentage` | Bounded Integer | $0 \le \text{percentage} \le 100$ | Clipped at 100% |

---

## 3. Visual State Transitions

```mermaid
stateDiagram-v2
    [*] --> DefaultGrid: Load /admin/appointments?tab=calendar
    DefaultGrid --> DayHovered: Hover Day Cell
    DayHovered --> DefaultGrid: Mouse Leave
    DayHovered --> PopoverOpen: Delay > 150ms (DayCapacityTooltip)
    
    DefaultGrid --> DaySelected: Click Day Cell
    DaySelected --> InspectorOpened: Open Day Inspector Drawer
    InspectorOpened --> FilteredInspector: Select Status Filter Chip
    InspectorOpened --> QuickBookingOpened: Click "حجز موعد في هذا اليوم"
    QuickBookingOpened --> InspectorOpened: Close or Cancel Booking
    QuickBookingOpened --> DefaultGrid: Complete Booking (Refresh Telemetry)
    
    DefaultGrid --> LegendFilterApplied: Click Legend Status Chip
    LegendFilterApplied --> DefaultGrid: Click "الكل" or Re-click Active Chip
```
