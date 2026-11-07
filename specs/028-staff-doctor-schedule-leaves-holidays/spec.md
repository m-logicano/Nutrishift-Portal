# Feature Specification: Unified Staff & Doctor Scheduling, Break Times, Leaves, Delay Permissions, and Seeded Holidays Roster

**Feature ID**: 028  
**Feature Branch**: `028-staff-doctor-schedule-leaves-holidays`  
**Status**: In Planning  
**Target Surfaces**:
- `src/modules/roster/` (Unified HR & Clinical Scheduling Module)
  - `domain/` (Roster types, holiday models, leave models, delay permission models, break time calculators)
  - `infrastructure/` (ERPNext HR & Healthcare adapters, Redis cache & lock repos)
  - `application/` (Roster actions, leave approvals, delay permissions, holiday seeders, bulk assignment)
- `src/modules/appointments/domain/slot-generator.ts` & `day-status-calculator.ts` (Integrated clinical slot blocker for leaves, holidays, breaks)
- `src/app/admin/staff/roster/` & `src/app/admin/settings/schedule/` (Admin management ledgers & views)
- `src/copy/roster.ar.ts` & `src/copy/roster.en.ts` (Bilingual copy dictionaries)
- `src/config/roster.ts` (Default official holidays for Egypt/MENA, shift grace periods, leave rules)

---

## 1. Overview & Problem Statement

### 1.1 The Operational Context
A modern healthcare center like Nutrishift operates on two interdependent time dimensions:
1. **Administrative Staff Attendance & Shift Roster (HR Domain)**:
   - Receptionists, nurses, accountants, call-center agents, and administrative coordinators work predefined shifts.
   - Requires time tracking, delay management, permissions for late entry or early leave, and leave balance accounting for payroll and operational coverage.
2. **Clinical Doctors & Dietitians Capacity (Healthcare Domain)**:
   - Practitioners conduct consultations in structured time slots (e.g., 20m, 30m, 45m).
   - They need defined working windows, recurring/ad-hoc break times (lunch, prayer, administrative rounds), and scheduled holidays/leaves.
   - When a doctor is granted leave, is on an official holiday, or takes a 45-minute break, **the public and reception appointment booking engines must immediately freeze and block those slots**, preventing phantom patient bookings and scheduling collisions.

### 1.2 Current State Audit in Nutrishift-Portal
- **What is currently implemented**:
  - `Practitioner Schedule` read-only consumption (`schedule.repo.ts`) mapping to ERPNext Healthcare's `Practitioner Schedule` child table `time_slots`.
  - `slot-generator.ts` generates slots from static weekly working windows, checking booked appointments and Redis temporary holds.
  - `day-status-calculator.ts` checks total booked minutes against weekly window minutes (`available`, `fully_reserved`, `no_schedule`).
  - `doctor-duty-calculator.ts` and `doctor-shift-telemetry.ts` compute live operational doctor arrival delay and queue finish pacing.
  - `StaffRoleManager.tsx` manages RBAC permissions and roles stored in Redis.
- **What is completely missing**:
  - ❌ **Staff Shift Management**: No model or UI for configuring shifts for non-doctor staff or general clinic employees.
  - ❌ **Doctor Dedicated Breaks**: No support for daily recurring or date-specific doctor breaks (e.g., 14:00-15:00 prayer & lunch) without hacking `time_slots`.
  - ❌ **Leaves Management**: No `Leave Type` catalog (Annual, Sick, Casual, Unpaid, Exam), no `Leave Application` submission/approval workflow, and no impact on slot availability.
  - ❌ **Permission of Delay (إذن تأخير)**: No formal delay permission or early exit request mechanism. Unexcused late arrivals and excused delay permissions are indistinguishable.
  - ❌ **Official Holidays & Auto-Seeding**: No Egyptian/Saudi national holidays seeded for 2026/2027 (e.g. Eid al-Fitr, Eid al-Adha, 6th of October, Sham El-Nessim).
  - ❌ **Staff Applicability & Bulk Assignment**: No way to declare which holidays apply to which staff group (e.g. "Full Clinic Holiday" vs "Admin Only" vs "Doctors Only") or bulk assign a holiday calendar to a roster group.
  - ❌ **ERPNext HR DocType Sync**: No mapping or two-way sync with ERPNext `Holiday List`, `Leave Type`, `Leave Allocation`, `Leave Application`, `Shift Type`, `Shift Assignment`, `Attendance Request`, and `Employee`.

---

## 2. Review & Improvement of User's Architectural Vision

### 2.1 The Core Insight
The user requested:
> *"staff schedule (including doctors) containing scheduled time and date and break time - various types of leaves - and permission of delay - and holiday and seeded default official holidays and what's applicable for each staff and bulk apply group of holidays. Plan how to configure missing and how to map with already present features of backend ERPNext."*

The user correctly recognizes that **HR attendance** and **doctor clinical scheduling** cannot remain disconnected silos.

### 2.2 Critical Flaws in a Naive Approach (The Traps to Avoid)
1. **The "Single Flat Table" Trap**: Treating a doctor consultation schedule like a 9-to-5 punching clock fails because doctors work in slot-granular appointments with specific service durations, while staff work in continuous shifts.
2. **The "Silent Collision" Trap**: If an admin approves a doctor's leave or holiday, but 8 patients are already booked on that day, approving without conflict resolution causes patient chaos at the clinic reception.
3. **The "Duplicate Source of Truth" Trap**: If the portal invents its own holiday and leave tables without synchronizing with ERPNext's native HRMS doctypes (`Holiday List`, `Leave Application`, `Attendance Request`), ERPNext payroll, leave balances, and attendance reports will become corrupted or desynchronized.

### 2.3 The Improved Enterprise Architecture: Unified Dual-Core Roster
We establish a **Unified Dual-Core Roster Architecture**:
```
┌────────────────────────────────────────────────────────────────────────┐
│                        NUTRISHIFT CLINIC PORTAL                        │
├───────────────────────────────────┬────────────────────────────────────┤
│       DOMAIN A: HR & STAFF        │     DOMAIN B: CLINICAL DOCTORS     │
│  - Staff Shifts & Recurring Roster │  - Healthcare Practitioner Schedule│
│  - Leave Applications & Allocations│  - Doctor Break Intervals (Daily/Dt│
│  - Delay Permissions (Att. Request)│  - Doctor Holiday & Blockouts      │
│  - Default Seeded Official Holidays│  - Live Queue Delay Telemetry (016)│
└─────────────────┬─────────────────┴──────────────────┬─────────────────┘
                  │                                    │
                  ▼                                    ▼
┌────────────────────────────────────────────────────────────────────────┐
│                 CENTRAL ROSTER AVAILABILITY ENGINE                     │
│  - Computes Effective Staff Presence                                  │
│  - Injects Blocked Intervals (Holidays + Leaves + Breaks) into        │
│    `slot-generator.ts` and `day-status-calculator.ts`                 │
│  - Detects Booking Collisions & Triggers Automated Reschedule Queue   │
└───────────────────────────────────┬────────────────────────────────────┘
                                    │
                                    ▼
┌────────────────────────────────────────────────────────────────────────┐
│                   ERPNext NATIVE REST BACKEND SYNC                     │
├───────────────────────────────────┬────────────────────────────────────┤
│  ERPNext HR DocTypes:             │  ERPNext Healthcare DocTypes:      │
│  - Employee                       │  - Healthcare Practitioner         │
│  - Holiday List & Child Holidays  │  - Practitioner Schedule           │
│  - Leave Type & Leave Allocation  │  - Patient Appointment             │
│  - Leave Application              │  - Custom Doctor Break Table / Doc │
│  - Shift Type & Shift Assignment  │                                    │
│  - Attendance Request (Delays)    │                                    │
└───────────────────────────────────┴────────────────────────────────────┘
```

---

## 3. Detailed Functional Requirements

### 3.1 Staff & Doctor Schedules
- **Staff Shifts**:
  - Support continuous shifts (e.g. Morning: 08:30 - 16:30, Evening: 14:00 - 22:00, Full-Day: 09:00 - 21:00).
  - Staff assignment by date range and recurring weekly days (e.g. Sunday to Thursday).
- **Doctor Working Windows**:
  - Support multiple daily windows (e.g. Morning 10:00-14:00 and Evening 17:00-21:00) mapped to ERPNext `Practitioner Schedule`.
  - Configurable consultation slot raster (15, 20, 30, 45, 60 min).

### 3.2 Break Times
- **Doctor Break Rules** (Parity with `DoctorBreak` in `mdiprove-local`):
  - Fields: `break_from`, `break_to`, `date` (specific date or null), `every_day` (boolean), `weekly_days` (array of day numbers, e.g., `[0, 1, 2, 3, 4]`), `reason` (e.g., "غداء وصلاة", "جولة إكلينيكية", "استراحة إدارية").
  - Interaction with Slot Generator: Any slot intersecting `[break_from, break_to]` is marked unavailable with status `break` and localized label (`فترة استراحة الطبيب`).

### 3.3 Leaves Management
- **Catalog of Leave Types**:
  - `Annual Leave` (`إجازة سنوية`) - deducted from yearly allocation.
  - `Sick Leave` (`إجازة مرضية`) - requires medical note/reason.
  - `Casual / Emergency Leave` (`إجازة عارضة`) - short notice.
  - `Unpaid Leave` (`إجازة بدون راتب`).
  - `Maternity / Paternity` (`إجازة وضع / رعاية`).
  - `Exam / Study Leave` (`إجازة دراسية / امتحانات`).
- **Leave Application Lifecycle**:
  - State machine: `Draft` ➔ `Applied / Pending Approval` ➔ `Approved` | `Rejected` | `Cancelled`.
  - Supports full-day and half-day leaves (`half_day: true`, `half_day_date`, `session: 'morning' | 'evening'`).
  - Validation: Prevents overlapping leaves for the same staff member.
  - Booking Collision Safeguard: If a Doctor requests leave on a day with existing booked appointments, the system flags the collision count and requires either:
    1) Admin confirmation with auto-notifying patients to reschedule, OR
    2) Reassigning affected appointments to an available colleague practitioner.

### 3.4 Permission of Delay & Early Exit (إذن تأخير وانصراف)
- **Grace Periods vs Formal Permissions**:
  - **Automatic Grace Period**: 15 minutes default (configurable in `src/config/roster.ts`). Late arrival within 15 min does not flag as late.
  - **Formal Permission Request (إذن تأخير)**:
    - Staff/Doctor submits request for date, expected arrival time (or departure time), and justification (`عذر شخصي`, `مهمة خارجية`, `ظرف طارئ`).
    - Approval by Clinic Admin/Manager.
    - Synced to ERPNext `Attendance Request` with reason `Late Entry` / `Early Exit`.
  - **Doctor Delay Telemetry Integration**:
    - When a doctor has an approved delay permission (e.g., arriving at 11:00 instead of 10:00), the Queue Telemetry Engine (`016`) immediately offsets the nominal start time to 11:00, recalculates predicted waiting room times, and informs reception/patients without creating false alarm anomalies.

### 3.5 Seeded Official Holidays & Holiday Lists
- **Official Egyptian / MENA Public Holidays Pre-Seeder**:
  - Built-in seeder for Egyptian Official Holidays for 2026/2027:
    - Coptic Christmas (7 Jan)
    - Revolution / Police Day (25 Jan)
    - Eid al-Fitr (approx. 20-23 Mar 2026)
    - Sinai Liberation Day (25 Apr)
    - Sham El-Nessim (Apr/May)
    - Labor Day (1 May)
    - Eid al-Adha & Arafat Day (approx. 26-30 May 2026)
    - Islamic New Year (approx. 16 Jun 2026)
    - June 30 Revolution (30 Jun)
    - July 23 Revolution (23 Jul)
    - Prophet's Birthday / Mawlid (approx. 25 Aug 2026)
    - Armed Forces / 6th of October Day (6 Oct)
- **Weekly Off Configurations**:
  - Presets: `Friday Only`, `Friday & Saturday`, `Saturday & Sunday`.
- **Applicability & Overrides**:
  - Company Default Holiday List (applies to all staff unless overridden).
  - Department/Role-specific Holiday Lists (e.g., "Emergency Nursing Roster" has different holidays than "Outpatient Dietitians").
  - Individual Staff Exceptions (assigning a specific holiday list to an employee).

### 3.6 Bulk Apply Groups of Holidays
- Ability to select a Holiday List template (or set of dates) and bulk apply to:
  - All Employees
  - Specific Department (e.g. `Clinical Nutrition`, `Reception Desk`, `Nursing`)
  - Specific Roles (`dietitian`, `receptionist`, `nurse`)
  - Selected list of staff IDs.
- Two-way push to ERPNext `Employee.holiday_list` field in bulk with rate-limiting and transaction safety.

### 3.7 Defining & Viewing Working Schedules (ضبط وعرض جدول ومواعيد الدوام)
- **Schedule Definition Modal (`DefineScheduleModal.tsx`)**:
  - Interactive configuration of 7 days of the week for any staff member or doctor.
  - Per-day toggle for working day vs day off (عطلة أسبوعية).
  - **Multi-Period Day Creation (`+` button)**:
    - Supports multiple working periods per day (e.g. Period 1: Morning 09:00 - 13:00, Period 2: Evening 17:00 - 21:00).
    - Mapped to multiple rows in ERPNext's `Practitioner Schedule` child table `time_slots`.
  - **In-Period Dedicated Breaks**:
    - For each working period, ability to add assigned breaks directly inside working hours (e.g. 11:30 - 12:00 lunch/prayer).
    - In-period breaks suppress overlapping booking slots in `slot-generator.ts` while preserving nominal shift continuity.
  - For clinical doctors: Slot duration selection (15, 20, 30, 45, 60 minutes) and consultation room mapping.
  - "نسخ التوقيت لجميع أيام العمل" (one-click copy of timings across active days).
  - Synchronizes with Redis cache (`roster:schedule:{id}`) and ERPNext (`Practitioner Schedule` or `Shift Assignment`).
- **Schedule Inspection Modal (`ViewScheduleModal.tsx`)**:
  - Visual 7-day timetable cards displaying:
    - Working days highlighted with all working periods and hours.
    - Weekly off days clearly badged.
    - Active daily break times (e.g., 14:00 - 14:45 lunch/prayer).
    - Current assigned Holiday List.
    - Direct action button to edit schedule.

### 3.8 Multi-User Interactive Roster Calendar & Live Running Instance View
- **Multi-View Modes in `RosterCalendarView.tsx`**:
  - **1. مخطط التقويم (Calendar Modes: Month / Week / Day)**:
    - Period resolution switcher:
      - **شهري (Month view)**: 7-day grid of the entire month with day badges.
      - **أسبوعي (Week view)**: 7 vertical columns showing all scheduled staff with full names, period timings, and break icons.
      - **يومي (Day view)**: Granular hourly timeline from 08:00 to 22:00 displaying each staff member's exact working blocks and coverage gaps.
    - Filter by role: Selecting a role (e.g. "الأطباء وأخصائيو التغذية") filters the calendar to show ONLY doctors.
    - Interactive Day Cards: Clicking on any day card in Month or Week view opens `RosterDayDetailsModal.tsx` showing the full roster breakdown for that date.
    - Robust Employee Name Formatting: Strip Arabic honorifics (`د.`, `أ.`) so names are not truncated to single letters (e.g. "د. محمود" instead of "09-17 د").
  - **2. مواعيد العمل (Running Instance / Live Today Roster)**:
    - Real-time operational KPI gauge for "اليوم":
      - On Duty Now (على رأس العمل الآن)
      - In Break (في استراحة)
      - Delayed Arrival (تأخير معتمد)
      - On Leave (في إجازة)
      - Off Duty (عطلة اليوم)
    - Full-day timeline (08:00 to 20:00) with visual presence strips, break intervals, and delay offsets.
    - Live Search Field: Instant filter by staff name or email.
  - **3. جداول التشغيل (Staff Directory Cards)**:
    - Enhanced staff cards with direct triggers for "عرض جدول الدوام", "تعديل مواعيد العمل", "فترات الاستراحة".
    - Live Search Field: Instant filter by staff name or email.

### 3.9 Top Navigation Bar Strict RTL Support
- Ensure the top tab navigation bar in `/admin/staff/roster`:
  - Uses full RTL alignment (`dir="rtl"`, right-aligned flex `justify-start`).
  - Displays icons properly positioned next to Arabic labels.
  - Aligns cleanly with the right-aligned page title and left-aligned action controls without awkward floating or reverse direction.

### 3.10 Shift & Break Consistency Validation & Universal 12-Hour Time Presentation
- **1. Universal 12-Hour Time Formatting Across All Roster Surfaces**:
  - All time displays must consistently present in 12-hour format with localized Arabic period indicators (`ص` / `م`) using `formatTime12h` and `formatTimeRange12h` from `src/lib/formatters/time.ts`.
  - Surfaces included:
    - **`ViewScheduleModal.tsx`**: Renders all working periods (e.g. `09:00 ص – 01:00 م`, `05:00 م – 09:00 م`) and in-period breaks (e.g. `01:00 م – 01:30 م`) in 12-hour format with clear period numbering.
    - **`DefineScheduleModal.tsx`**: Live 12-hour preview badge beside every time picker (`09:00 ص`, `01:00 م`, `05:00 م`) to immediately prevent user confusion between `12:00 AM` (midnight) and `12:00 PM` (noon), and between `05:00 AM` and `05:00 PM`.
    - **`RosterCalendarView.tsx`**: Month, Week, and Day views format shift intervals and break tags in 12-hour format; timeline header displays `08:00 ص – 08:00 م`.
    - **`RosterDayDetailsModal.tsx`**: Formatted working period chips and delay permission arrival badges.
    - **`BreakTimeModal.tsx`**: Formatted break interval ranges.
    - **`schedule-formatter.ts`**: Formats ranges with `formatTimeRange12h`.
- **2. Strict Shift & Break Consistency Validation Engine**:
  - **Period Chronological Integrity**: A working period must have `toTime > fromTime` (e.g., `09:00` to `13:00`). Periods that wrap past midnight or have `toTime <= fromTime` (such as `09:00` to `00:00` or `12:00` to `05:00`) are flagged with an inline error badge: *"وقت الانتهاء يجب أن يكون بعد وقت البدء (تأكد من اختيار م/ص بشكل صحيح)"*, blocking submission.
  - **In-Period Break Containment**: Every break must fall strictly inside its parent period's window (`break.fromTime >= period.fromTime && break.toTime <= period.toTime && break.toTime > break.fromTime`). If a break is placed outside (such as `14:00 - 14:30` inside a `09:00 - 12:00` period), a prominent warning badge is rendered: *"تنبيه: وقت الاستراحة يقع خارج نطاق فترة العمل المحددة"*, and saving is blocked.
  - **Period Non-Overlap**: Multiple periods on the same day cannot overlap in time.
  - **Smart Break Defaulting**: When adding an in-period break, default its timing to the midpoint of that specific period (e.g. `11:00 - 11:30` for a `09:00 - 13:00` period, or `19:00 - 19:30` for a `17:00 - 21:00` period) rather than an arbitrary static hour.
  - **Server-Side Validation**: `saveStaffScheduleAction` enforces these constraints through strict validation, preventing invalid records from reaching Redis or ERPNext.

---

## 4. User Roles & Permissions

| Action | Admin | Dietitian / Doctor | Receptionist | Nurse / Staff |
|---|---|---|---|---|
| View own schedule & shifts | ✅ | ✅ | ✅ | ✅ |
| View clinic-wide roster | ✅ | ❌ (Own only) | ✅ (Read-only) | ❌ |
| Set/edit doctor working windows | ✅ | ❌ | ❌ | ❌ |
| Add/edit own break times | ✅ | ✅ (Own breaks) | ❌ | ❌ |
| Submit Leave Request | ✅ (For all) | ✅ (Own) | ✅ (Own) | ✅ (Own) |
| Approve/Reject Leave Request | ✅ | ❌ | ❌ | ❌ |
| Submit Delay Permission | ✅ (For all) | ✅ (Own) | ✅ (Own) | ✅ (Own) |
| Approve Delay Permission | ✅ | ❌ | ❌ | ❌ |
| Manage Holiday Lists & Seeder | ✅ | ❌ | ❌ | ❌ |
| Bulk Apply Holidays | ✅ | ❌ | ❌ | ❌ |

---

## 5. Non-Goals
- Full biometrics hardware device direct integration (Push SDK / ZKTeco machine firmware integration is handled via ERPNext Biometric Attendance sync script, out of scope for web portal).
- Payroll salary calculation formulas (handled natively inside ERPNext Salary Slip & Payroll Entry).
