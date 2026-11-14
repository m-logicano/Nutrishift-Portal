# Feature Specification: Staff & Doctor Schedule Synchronization, Roster Dynamic Display, and Appointment Engine Schedule Resolution

**Feature ID**: 037  
**Feature Branch**: `037-staff-schedule-appointment-sync`  
**Status**: In Planning  
**Target Surfaces**:
- `src/app/admin/staff/roster/` (Staff Roster Page & Views)
  - `page.tsx`: Server component loading staff roster, holiday lists, leave apps, and staff schedules map.
  - `views/RosterCalendarView.tsx`: Dynamic rendering of staff working hours, timeline bar, and day schedules in Monthly Calendar (Mode 1), Today Working Hours (Mode 2), and Operating Schedules Directory (Mode 3).
- `src/components/admin/roster/`:
  - `DefineScheduleModal.tsx`: Correct practitioner mapping, schedule saving, and cache invalidation.
  - `RosterDayDetailsModal.tsx`: Real `schedulesMap` consumption.
  - `ViewScheduleModal.tsx`: Verified dynamic rendering of user schedule.
- `src/modules/roster/`:
  - `application/staff-schedule.action.ts`: Multi-key persistence, practitioner ID resolution, ERPNext schedule sync.
  - `infrastructure/erpnext-roster.adapter.ts`: Two-way sync to existing linked `Practitioner Schedule` documents in ERPNext.
  - `infrastructure/roster-cache.repo.ts`: Retrieval of all staff schedules in batch (`getAllStaffSchedules`), dual indexing by `userId` and `practitionerId`.
- `src/modules/appointments/`:
  - `infrastructure/schedule.repo.ts`: Dual-source resolution for `getPractitionerDaySchedule` (reads Redis portal schedule with fallback to ERPNext `Practitioner Schedule`, normalizing time slots).
  - `application/get-available-slots.action.ts`: Injection of active doctor breaks, leaves, and delay permissions into slot generator.
  - `application/book-appointment.action.ts` & `reschedule-appointment.action.ts`: Seamless alignment on active working windows.
  - `src/app/admin/queue/page.tsx` & `src/actions/queue-display.ts`: Live duty telemetry reflecting accurate doctor schedule bounds.

---

## 1. Overview & Problem Statement

### 1.1 Root Cause Analysis
During investigation of user reports ("users schedule is not applied despite changing it" and "make sure appointment grabs correct schedule"), three distinct architectural discrepancies were discovered:

1. **Roster Views Hardcoded UI Placeholders (Display Disconnection)**:
   - In `RosterCalendarView.tsx`:
     - Mode 1 (Monthly Calendar): Cell working hours are hardcoded to `09-17` with Friday hardcoded as the only weekend off.
     - Mode 2 (Today Working Hours): The timeline bar displays hardcoded `09:00 ص - 05:00 م` with `دوام معتمد: 09:00 ص - 05:00 م`.
     - Mode 3 (Operating Schedules Directory): Shift duration is hardcoded to `09:00 - 17:00`.
     - In `RosterDayDetailsModal`: An empty object `schedulesMap={{}}` is passed, making day drill-downs fall back to default timings.
   - Even though the user edited Dr. Mahmoud Mostafa's schedule in `DefineScheduleModal` and persisted it to Redis (`roster:schedule:admin@nutri-shift.com`), the page never retrieved or rendered the saved schedule data.

2. **Practitioner Identification & ERPNext Sync Mismatch**:
   - In `RosterCalendarView.tsx`, `practitionerId` was only assigned if `staff.roleId === 'dietitian'`, passing `staff.userId` (`dr.nada@nutri-shift.com`). For Dr. Mahmoud Mostafa (`roleId === 'admin'`), `practitionerId` was passed as `null`.
   - In ERPNext, the Healthcare Practitioner document names are `Mahmoud Mostafa` and `Dr. Nada Ahmed` (with linked schedule documents `Dr. Mahmoud Mostafa - Clinical Nutrition Schedule` and `Dr. Nada Ahmed - Clinical Nutrition Schedule`).
   - When `practitionerId` was `null`, `saveStaffScheduleAction` bypassed ERPNext sync entirely.
   - When `practitionerId` was set to an email, `syncPractitionerSchedule` attempted to create a new doc named `${email}-Schedule` and link it to a non-existent practitioner, failing silently via a caught warning.

3. **Appointment Engine Schedule Isolation**:
   - `getPractitionerDaySchedule` in `src/modules/appointments/infrastructure/schedule.repo.ts` strictly queried ERPNext REST API for `Practitioner Schedule` documents with a 1-hour HTTP cache tag.
   - It did not query Redis for portal-defined schedules. Because the ERPNext sync never updated the remote schedule, appointment booking and slot generation remained locked to the stale ERPNext working hours (09:00 to 21:00 Sat-Thu).
   - In addition, `getAvailableSlots` did not supply doctor breaks to `generateAvailableSlots`, meaning in-period breaks were not suppressing booking slots.

---

## 2. User Scenarios & Testing

### User Story 1 - Live Schedule Application Across All Roster Views (Priority: P1)
As a clinic administrator, when I define or update the weekly working schedule and breaks for any staff member or doctor (e.g., setting Dr. Mahmoud Mostafa to Sat-Thu 09:00-00:00 & 00:00-05:00, or a receptionist to 08:00-16:00), the saved schedule must immediately reflect across all Roster views (Monthly Calendar, Today Timeline, Operating Directory, and Day Details Modal) without displaying stale hardcoded 09-17 placeholders.

**Independent Test**:
1. Open Admin Roster (`/admin/staff/roster`).
2. Verify all staff cards in Mode 3 (Operating Directory) and Mode 2 (Today Timeline) show their actual configured working hours.
3. Edit a staff member's working hours in `DefineScheduleModal`.
4. Refresh/observe that the new hours immediately render in Mode 1, Mode 2, Mode 3, and `RosterDayDetailsModal`.

**Acceptance Scenarios**:
1. **Given** a staff schedule saved in Redis with periods `09:00 - 15:00` and `18:00 - 22:00`, **When** viewing the Roster calendar or directory, **Then** the UI shows both periods and the correct total working hours.
2. **Given** a staff member with a designated day off (e.g. Friday), **When** opening Day Details for that Friday, **Then** the modal displays "عطلة أسبوعية" for that staff member.

---

### User Story 2 - Appointment Booking Engine Uses Active Portal Schedule (Priority: P1)
As a patient or receptionist booking an appointment, the available consultation slots must strictly conform to the doctor's active schedule configured in the portal (and synchronized to ERPNext). If the doctor is off on Friday or works 10:00-18:00 on Sunday, booking slots must only generate within those exact windows.

**Independent Test**:
1. Update Dr. Mahmoud Mostafa's schedule for Sunday to `10:00 - 14:00`.
2. Query `getAvailableSlots({ practitionerId: 'Mahmoud Mostafa', date: '2026-11-08' })`.
3. Verify returned slots start at `10:00` and end at or before `14:00`. Verify no slots exist before 10:00 or after 14:00.
4. Verify `bookAppointment` accepts slots within `10:00-14:00` and rejects slots outside that window with a clear Arabic error.

**Acceptance Scenarios**:
1. **Given** a doctor configured to work until `16:00`, **When** requesting available slots for that day, **Then** the last generated slot ends at `16:00`.
2. **Given** a doctor with a working day marked as off (`isWorkingDay: false`), **When** requesting slots for that day, **Then** `isDayOff: true` is returned with zero slots.

---

### User Story 3 - Robust Practitioner Mapping & Two-Way ERPNext Sync (Priority: P2)
As a system administrator, when I save a schedule for any clinical doctor (regardless of whether their portal user role is `admin` or `dietitian`), the system must accurately resolve their ERPNext Healthcare Practitioner ID (`Mahmoud Mostafa`, `Dr. Nada Ahmed`), update the real linked `Practitioner Schedule` in ERPNext, dual-index the schedule in Redis under both user ID and practitioner ID, and invalidate relevant Next.js cache tags.

**Independent Test**:
1. Call `saveStaffScheduleAction` for `admin@nutri-shift.com`.
2. Verify Redis stores the schedule under both `roster:schedule:admin@nutri-shift.com` and `roster:schedule:practitioner:Mahmoud Mostafa`.
3. Verify ERPNext `Practitioner Schedule` for Dr. Mahmoud Mostafa is updated with the matching `time_slots`.
4. Verify `revalidateTag('practitioner-schedules')` and `revalidateTag('roster-schedule')` are triggered.

**Acceptance Scenarios**:
1. **Given** a doctor with an existing linked `Practitioner Schedule` in ERPNext, **When** saving new schedule periods, **Then** ERPNext `time_slots` are updated to match the portal periods exactly.
2. **Given** temporary network latency or ERPNext API failure, **When** saving a schedule, **Then** Redis guarantees the portal continues functioning with the updated schedule while returning actionable sync diagnostics.

---

### User Story 4 - Break Times and Day Availability Block Appointments (Priority: P2)
As a clinic coordinator, when a doctor has scheduled break times (e.g. 14:00-14:30 prayer and lunch), approved leaves, or national holidays, the appointment slot generator must automatically mark intersecting slots as unavailable (`status: 'break'`, `isAvailable: false`).

**Independent Test**:
1. Configure a recurring daily break for Dr. Mahmoud Mostafa from `14:00` to `14:30`.
2. Query available slots for any working day.
3. Verify slots between `14:00` and `14:30` have `isAvailable: false` and `status: 'break'`.

---

## 3. Requirements

### Functional Requirements
- **FR-001**: `getAllStaffSchedulesAction` MUST retrieve all stored weekly schedules for clinic staff members in a single batch call from `rosterCacheRepo`.
- **FR-002**: `StaffRosterPage` (`/admin/staff/roster/page.tsx`) MUST fetch the schedules map and pass it directly to `RosterCalendarView`.
- **FR-003**: `RosterCalendarView` MUST dynamically calculate and display working hours for each staff member in Monthly Calendar cells, Today Timeline, Operating Schedules Directory, and pass the map to `RosterDayDetailsModal`.
- **FR-004**: System MUST maintain a canonical practitioner-staff mapping resolver that accurately maps portal user accounts (`admin@nutri-shift.com`, `dr.nada@nutri-shift.com`) to ERPNext Healthcare Practitioners (`Mahmoud Mostafa`, `Dr. Nada Ahmed`) and vice versa.
- **FR-005**: `DefineScheduleModal` MUST pass the resolved `practitionerId` for any clinical practitioner (including Dr. Mahmoud Mostafa).
- **FR-006**: `rosterCacheRepo.saveStaffSchedule` MUST index schedules by both `userId` and `practitionerId` (e.g., `roster:schedule:admin@nutri-shift.com` and `roster:schedule:practitioner:Mahmoud Mostafa`).
- **FR-007**: `erpNextRoster.syncPractitionerSchedule` MUST look up the practitioner's actual linked schedule document from ERPNext (e.g. `practitioner_schedules[0].schedule`) and update its `time_slots` child table instead of assuming `${practitionerId}-Schedule`.
- **FR-008**: `getPractitionerDaySchedule` in `schedule.repo.ts` MUST check `rosterCacheRepo` for an active portal schedule first; if present, it transforms the day's active periods into `WorkingWindow[]`. If absent, it queries ERPNext `Practitioner Schedule`.
- **FR-009**: `getAvailableSlots` in `get-available-slots.action.ts` MUST query `rosterAvailabilityService.getPractitionerDayAvailability` and forward doctor breaks to `generateAvailableSlots`.
- **FR-010**: All time formatting across UI components MUST follow the clinic's unified 12-hour Arabic formatter (`formatTime12hArabic` / `formatTimeRange12h`).

---

## 4. Edge Cases & Resilience
- **Doctor with Multiple Periods in a Day**: If a doctor works 09:00-14:00 and 17:00-21:00, `getPractitionerDaySchedule` must return two disjoint `WorkingWindow` objects sorted ascending. Slots between 14:00 and 17:00 must not exist.
- **Day Off Toggle**: If a day has `isWorkingDay: false`, `getPractitionerDaySchedule` returns an empty array `[]`, resulting in `isDayOff: true` in appointment slot responses.
- **Practitioner ID Case/Spacing Variations**: The practitioner resolver must normalize IDs (`mahmoud-mostafa`, `dr-mahmoud-mostafa`, `Mahmoud Mostafa`) identically to existing resolvers in `practitioner.repo.ts`.
- **ERPNext API Outage**: If ERPNext is unreachable during schedule save, the schedule is safely committed to Redis and an informative warning is logged/returned without crashing the portal.
