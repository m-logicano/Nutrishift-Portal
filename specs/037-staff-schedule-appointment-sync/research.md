# Research & Technical Decisions: Staff & Doctor Schedule Synchronization (Feature 037)

## Decision 1: Dual-Source Working Window Resolution in `schedule.repo.ts`

- **Decision**: `getPractitionerDaySchedule` will implement a high-speed Dual-Source Resolution strategy:
  1. Primary: Check Redis via `rosterCacheRepo.getPractitionerSchedule(practitionerIdOrName)`. If an active weekly schedule is configured in the portal, extract that day's `WorkingPeriod[]` and convert to `WorkingWindow[]`.
  2. Fallback: If no custom schedule is found in Redis, fetch from ERPNext `/api/resource/Practitioner Schedule/...` via `erpnext.get` (existing behavior).
- **Rationale**:
  - The Portal is the primary admin interface where clinic staff and dietitians edit shifts, multiple daily periods, and breaks.
  - Redis retrieval completes in <5ms, whereas ERPNext REST roundtrips can take 200–800ms.
  - When the portal admin updates working hours, the appointment booking engine (`getAvailableSlots`, `bookAppointment`, `rescheduleAppointment`) immediately reflects the changes without waiting for ERPNext cache invalidation or being blocked by ERPNext offline mode.
- **Alternatives Considered**:
  - *ERPNext Only*: Requires all updates to be synchronously written to ERPNext and read back. Discarded because if ERPNext is slow or doctor ID linking differs, appointment slots fail or revert to stale data.
  - *Redis Only*: Discarded because ERPNext is the authoritative source for clinic master data, and initial deployments or legacy doctors start with ERPNext `Practitioner Schedule` records.

---

## Decision 2: Canonical Staff-Practitioner Mapping Engine

- **Decision**: Centralize staff-to-practitioner mapping in `src/modules/roster/domain/practitioner-staff-mapper.ts`:
  - `admin@nutri-shift.com` ↔ `Mahmoud Mostafa` (Dr. Mahmoud Mostafa)
  - `dr.nada@nutri-shift.com` ↔ `Dr. Nada Ahmed` (Dr. Nada Ahmed)
  - Supports normalization across slugs (`dr-mahmoud-mostafa`, `mahmoud-mostafa`, `Mahmoud Mostafa`).
  - Supports explicit `practitionerId` in `StaffUserItem` and `StaffWeeklySchedule`.
- **Rationale**:
  - In `Nutrishift-Portal`, Dr. Mahmoud Mostafa's portal account has role `admin` (since he is the Medical Director / System Owner), while Dr. Nada Ahmed has role `dietitian`.
  - Checking `roleId === 'dietitian'` in `RosterCalendarView.tsx` caused Dr. Mahmoud's schedule to omit `practitionerId`, stranding his schedule in HR storage without linking it to the doctor appointment engine.
- **Alternatives Considered**:
  - *Requiring Dr. Mahmoud to change his role to 'dietitian'*: Rejected because Dr. Mahmoud needs full clinic administrator privileges.

---

## Decision 3: Resilient Two-Way ERPNext Schedule Sync

- **Decision**: When `saveStaffScheduleAction` runs for a practitioner, `erpNextRoster.syncPractitionerSchedule` will:
  1. Retrieve the `Healthcare Practitioner` doc to read `practitioner_schedules[0].schedule` (the actual linked schedule name).
  2. If a schedule is already linked (e.g. `'Dr. Mahmoud Mostafa - Clinical Nutrition Schedule'`), update that exact document's `time_slots` child table via `PUT`.
  3. If no schedule is linked, create a new `Practitioner Schedule` and update the practitioner's `practitioner_schedules` child table.
  4. Invalidate Next.js cache tags: `revalidateTag('practitioner-schedules')`, `revalidateTag('practitioner-' + practitionerId)`, and `revalidateTag('roster-schedule')`.
  5. If ERPNext returns an error or is unreachable, the action logs a detailed diagnostic and ensures Redis remains the working source of truth.
- **Rationale**:
  - Previously, `syncPractitionerSchedule` blindly attempted to access `${practitionerId}-Schedule`, which did not match the existing schedule names in ERPNext (`Dr. Mahmoud Mostafa - Clinical Nutrition Schedule` and `Dr. Nada Ahmed - Clinical Nutrition Schedule`).
  - Updating the real document ensures native ERPNext desk users also see the updated time slots.

---

## Decision 4: Active Doctor Breaks Integration in Slot Generation

- **Decision**: In `getAvailableSlots` (`src/modules/appointments/application/get-available-slots.action.ts`):
  1. Concurrently fetch doctor breaks via `rosterCacheRepo.getDoctorBreaks(input.practitionerId)`.
  2. Filter breaks applicable to `appointmentDate` (recurring daily `everyDay: true`, matching day-of-week index, or specific `date === appointmentDate`).
  3. Pass `breaks` to `generateAvailableSlots(..., { breaks, ... })`.
- **Rationale**:
  - `generateAvailableSlots` in `slot-generator.ts` already has full logic to mark slots intersecting breaks as `{ isAvailable: false, status: 'break' }`.
  - `getAvailableSlots` previously omitted the `breaks` argument, meaning breaks defined in the Roster had zero effect on appointment availability.

---

## Decision 5: Batch Retrieval for Roster Views Performance

- **Decision**:
  1. Add `getAllStaffSchedules(userIds: string[]): Promise<Record<string, StaffWeeklySchedule>>` in `rosterCacheRepo` using Redis pipeline / `mget`.
  2. In `src/app/admin/staff/roster/page.tsx`, fetch `getAllStaffSchedulesAction()` and pass `schedulesMap` to `RosterCalendarView`.
  3. Update `RosterCalendarView`:
     - Mode 1 (Monthly Calendar): Read the staff's schedule for that specific weekday from `schedulesMap`, displaying their actual working hours and honoring days off.
     - Mode 2 (Today Working Hours): Read today's schedule for each staff member to render the timeline bar accurately.
     - Mode 3 (Operating Schedules Directory): Display real configured periods and in-period breaks.
     - Pass `schedulesMap` into `RosterDayDetailsModal`.
- **Rationale**:
  - Eliminates all hardcoded `09-17` and `09:00 - 17:00` strings.
  - `mget` executes in a single Redis command (<2ms for all staff members), keeping server rendering fast and scalable.
