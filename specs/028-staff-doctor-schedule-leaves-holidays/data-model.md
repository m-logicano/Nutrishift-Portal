# Data Model: Unified Staff & Doctor Scheduling, Break Times, Leaves, Delay Permissions, and Seeded Holidays Roster

**Feature ID**: 028  
**Date**: 2026-11-06  
**Status**: Completed  

---

## 1. Domain Entities & Type Definitions

### 1.1 RosterStaff (Unified Staff & Practitioner Profile)
Represents a staff member in the clinic with both HR identity and optional clinical practitioner credentials.

```typescript
export interface RosterStaff {
  id: string; // Employee ID (e.g. EMP-0001) or email
  email: string;
  fullName: string;
  role: 'admin' | 'dietitian' | 'receptionist' | 'nurse' | 'accountant' | 'staff';
  department?: string; // e.g. "التغذية العلاجية", "الاستقبال", "التمريض"
  practitionerId?: string | null; // e.g. "HPRAC-0001" if clinical doctor
  holidayListId?: string | null; // Linked Holiday List ID
  defaultShiftId?: string | null; // Linked Shift Type ID
  active: boolean;
}
```

### 1.2 StaffShift (HR Working Shift)
Represents a scheduled work shift for regular or administrative staff.

```typescript
export interface StaffShift {
  id: string;
  shiftName: string; // e.g. "دوام صباحي", "دوام مسائي"
  startTime: string; // 'HH:mm'
  endTime: string;   // 'HH:mm'
  lateGraceMinutes: number; // default: 15
  earlyExitGraceMinutes: number; // default: 15
  holidayListId?: string;
  active: boolean;
}

export interface StaffShiftAssignment {
  id: string;
  employeeId: string;
  shiftId: string;
  startDate: string; // 'YYYY-MM-DD'
  endDate?: string | null; // 'YYYY-MM-DD' (null = ongoing)
}
```

### 1.3 DoctorBreak (Clinical Break Interval)
Represents a dedicated pause during a doctor's shift (prayer, lunch, case review, clinical rounds).

```typescript
export interface DoctorBreak {
  id: string;
  practitionerId: string; // Healthcare Practitioner ID
  breakFrom: string;      // 'HH:mm'
  breakTo: string;        // 'HH:mm'
  everyDay: boolean;      // Recurring every working day
  weeklyDays?: number[];  // [0..6] (0 = Sunday in Cairo/Arabic locale)
  date?: string | null;   // 'YYYY-MM-DD' if one-off specific date break
  reason: string;         // 'غداء وصلاة' | 'جولة إكلينيكية' | 'استراحة إدارية' | custom string
  createdAt?: string;
}
```

### 1.4 HolidayList & HolidayItem
Represents an official or clinic holiday calendar.

```typescript
export interface HolidayItem {
  date: string;        // 'YYYY-MM-DD'
  description: string; // e.g. "عيد الفطر المبارك", "ذكرى 6 أكتوبر"
  isOfficialNationalHoliday?: boolean;
}

export interface HolidayList {
  id: string;             // Name/ID in ERPNext (e.g. "الإجازات الرسمية - مصر 2026")
  name: string;
  fromDate: string;       // 'YYYY-MM-DD'
  toDate: string;         // 'YYYY-MM-DD'
  weeklyOff: 'Friday' | 'Saturday' | 'Sunday' | 'Friday_and_Saturday' | 'None';
  holidays: HolidayItem[];
  totalHolidays: number;
}
```

### 1.5 LeaveType & LeaveApplication
Represents leave balance categories and formal leave requests.

```typescript
export type LeaveCategory = 
  | 'annual'      // إجازة سنوية
  | 'sick'        // إجازة مرضية
  | 'casual'      // إجازة عارضة
  | 'unpaid'      // إجازة بدون راتب
  | 'maternity'   // إجازة وضع ورعاية
  | 'exam';       // إجازة دراسية / امتحانات

export interface LeaveType {
  id: string;
  name: string;
  category: LeaveCategory;
  maxDaysPerYear: number;
  requiresMedicalProof: boolean;
  allowHalfDay: boolean;
}

export type LeaveStatus = 'draft' | 'pending' | 'approved' | 'rejected' | 'cancelled';

export interface LeaveApplication {
  id: string;
  employeeId: string;
  employeeName: string;
  practitionerId?: string | null;
  leaveTypeId: string;
  leaveTypeName: string;
  fromDate: string;       // 'YYYY-MM-DD'
  toDate: string;         // 'YYYY-MM-DD'
  totalDays: number;
  isHalfDay: boolean;
  halfDayDate?: string | null;
  halfDayPeriod?: 'morning' | 'evening';
  reason: string;
  status: LeaveStatus;
  approvedBy?: string;
  reviewedAt?: string;
  collisionCount?: number; // Number of affected appointments if practitioner
  createdAt: string;
}
```

### 1.6 DelayPermission (إذن تأخير أو انصراف مبكر)
Represents a formal authorization for late arrival or early departure.

```typescript
export type DelayPermissionType = 'late_entry' | 'early_exit';
export type DelayPermissionStatus = 'pending' | 'approved' | 'rejected';

export interface DelayPermission {
  id: string;
  employeeId: string;
  employeeName: string;
  practitionerId?: string | null;
  date: string;                     // 'YYYY-MM-DD'
  type: DelayPermissionType;
  expectedTime: string;             // 'HH:mm' (expected arrival or early departure)
  delayMinutes: number;             // Extent of delay beyond scheduled start
  reason: string;                   // 'ظرف طارئ' | 'مهمة عمل خارجية' | 'عذر مرضي' | etc.
  status: DelayPermissionStatus;
  approvedBy?: string;
  reviewedAt?: string;
  createdAt: string;
}
```

### 1.7 StaffWeeklySchedule, WorkingPeriod & DayWorkingConfig (تعريف وضبط جدول ومواعيد دوام العمل)
Represents the recurring weekly working schedule of a staff member or doctor with support for multiple periods per day (split shifts) and in-period breaks.

```typescript
export interface InPeriodBreak {
  id: string;
  fromTime: string; // 'HH:mm'
  toTime: string;   // 'HH:mm'
  reason: string;   // 'غداء وصلاة' | 'جولة إكلينيكية' | 'استراحة شاي'
}

export interface WorkingPeriod {
  id: string;
  periodName?: string; // 'فترة صباحية' | 'فترة مسائية' | 'فترة رئيسية'
  fromTime: string;    // 'HH:mm'
  toTime: string;      // 'HH:mm'
  slotDurationMinutes?: number; // 15, 20, 30, 45, 60 (for clinical doctors)
  breaks: InPeriodBreak[];
}

export interface DayWorkingConfig {
  dayOfWeek: string;   // 'Sunday' | 'Monday' | 'Tuesday' | 'Wednesday' | 'Thursday' | 'Friday' | 'Saturday'
  dayNumber: number;   // 0 = Sun, 1 = Mon, ..., 6 = Sat
  isWorkingDay: boolean; // true = working, false = day off
  periods: WorkingPeriod[];
  fromTime?: string;   // Backward compatibility: earliest period start
  toTime?: string;     // Backward compatibility: latest period end
  slotDurationMinutes?: number;
}

export interface StaffWeeklySchedule {
  userId: string;
  employeeId: string;
  practitionerId?: string | null;
  days: DayWorkingConfig[];
  defaultShiftId?: string | null;
  holidayListId?: string | null;
  updatedAt: string;
}

export interface RosterDayScheduleSummary {
  date: string; // 'YYYY-MM-DD'
  staffId: string;
  staffName: string;
  role: string;
  isWorkingDay: boolean;
  workingWindow?: { fromTime: string; toTime: string };
  periods?: WorkingPeriod[];
  isHoliday: boolean;
  holidayName?: string;
  isOnLeave: boolean;
  leaveType?: string;
  hasApprovedDelay: boolean;
  approvedArrivalTime?: string;
  breaks: Array<{ breakFrom: string; breakTo: string; reason: string }>;
  status: 'on_duty' | 'on_break' | 'delayed_start' | 'on_leave' | 'holiday' | 'off_duty';
}

### 1.8 Schedule Consistency & Interval Validation Schemas

```typescript
export interface PeriodValidationError {
  periodId: string;
  field: 'timing' | 'break' | 'overlap';
  message: string;
}

export interface DayScheduleValidationResult {
  dayOfWeek: string;
  isValid: boolean;
  errors: PeriodValidationError[];
}
```

Validation Rules:
1. `validatePeriodTiming(period: WorkingPeriod)`:
   - `timeToMinutes(period.toTime) > timeToMinutes(period.fromTime)`
   - Error: `"وقت الانتهاء يجب أن يكون بعد وقت البدء (تأكد من اختيار م/ص بشكل صحيح)"`
2. `validateBreakContainment(period: WorkingPeriod, brk: InPeriodBreak)`:
   - `timeToMinutes(brk.fromTime) >= timeToMinutes(period.fromTime)`
   - `timeToMinutes(brk.toTime) <= timeToMinutes(period.toTime)`
   - `timeToMinutes(brk.toTime) > timeToMinutes(brk.fromTime)`
   - Error: `"تنبيه: وقت الاستراحة يقع خارج نطاق فترة العمل المحددة"`
3. `validatePeriodsNonOverlap(periods: WorkingPeriod[])`:
   - Sort periods by `fromTime`
   - For period i and i+1: `timeToMinutes(period[i].toTime) <= timeToMinutes(period[i+1].fromTime)`
   - Error: `"فترات العمل تتداخل مع بعضها البعض"`
```
```

---

## 2. State Machine & Lifecycle Transitions

### 2.1 Leave Application Lifecycle
```
                 ┌───────────────┐
                 │     Draft     │
                 └───────┬───────┘
                         │ Submit
                         ▼
                 ┌───────────────┐
                 │    Pending    │
                 └───────┬───────┘
             ┌───────────┴───────────┐
      Approve│                       │Reject
             ▼                       ▼
      ┌──────────────┐       ┌──────────────┐
      │   Approved   │       │   Rejected   │
      └──────┬───────┘       └──────────────┘
             │ Cancel
             ▼
      ┌──────────────┐
      │  Cancelled   │
      └──────────────┘
```
- **Approved Transition Rules**:
  - Deducts days from employee's `Leave Allocation` in ERPNext.
  - If `practitionerId` exists: Immediately triggers cache invalidation for `roster:practitioner:${practitionerId}`.
  - Slices all dates `[fromDate, toDate]` and marks day capacity as `on_leave`.
  - Queries existing appointments in `[fromDate, toDate]`. If `count > 0`, adds appointments to the **Reschedule Triage Queue** and notifies receptionist.

### 2.2 Delay Permission Lifecycle
- **Approved Transition Rules**:
  - Updates/creates ERPNext `Attendance Request` with status `Approved`.
  - If `practitionerId` exists: Offsets the doctor's nominal start time for today in `DoctorShiftTelemetry`, preventing queue telemetry panic and updating waiting room projections (`016`).

---

## 3. ERPNext DocType Boundary Mapping Matrix

| Portal Domain Entity | ERPNext DocType | Direction | Primary Key / Link |
|---|---|---|---|
| `RosterStaff` | `tabEmployee` + `tabHealthcare Practitioner` | Bi-directional | `Employee.name` = `Practitioner.employee` |
| `StaffShift` | `tabShift Type` | Read/Write | `Shift Type.name` |
| `StaffShiftAssignment` | `tabShift Assignment` | Read/Write | `Shift Assignment.name` |
| `DoctorBreak` | Custom child table or `tabDoctor Break` | Bi-directional | `parent` = `Practitioner.name` |
| `HolidayList` | `tabHoliday List` | Read/Write | `Holiday List.holiday_list_name` |
| `HolidayItem` | `tabHoliday` (Child of Holiday List) | Read/Write | `holiday_date` |
| `LeaveType` | `tabLeave Type` | Read-only / Sync | `Leave Type.name` |
| `LeaveApplication` | `tabLeave Application` | Read/Write | `Leave Application.name` |
| `DelayPermission` | `tabAttendance Request` | Read/Write | `Attendance Request.name` |
| `Doctor Schedule` | `tabPractitioner Schedule` | Read/Write | `Practitioner Schedule.name` |

---

## 4. Integration with Slot Generator (`slot-generator.ts`)

When `generateAvailableSlots` is called:
```typescript
interface RosterAvailabilityContext {
  isHoliday: boolean;
  holidayName?: string;
  isOnLeave: boolean;
  leaveReason?: string;
  activeBreaks: Array<{ breakFrom: string; breakTo: string; reason: string }>;
  approvedDelayTime?: string; // 'HH:mm'
}
```
1. If `isHoliday === true`: Returns empty slots with day marked `holiday` (`عطلة رسمية: ${holidayName}`).
2. If `isOnLeave === true` (full day): Returns empty slots with day marked `on_leave` (`إجازة معتمدة: ${leaveReason}`).
3. If `activeBreaks.length > 0`: For each generated slot `[slotStart, slotEnd]`, if it overlaps any break interval, slot is flagged:
   - `isAvailable: false`
   - `status: 'break'`
   - `canAccommodate: false`
   - `canAccommodateReason: 'فترة استراحة الطبيب'`
4. If `approvedDelayTime` is set: Slots before `approvedDelayTime` are flagged `status: 'delayed_start'` with label `بدء مؤجل بإذن مسبق`.
