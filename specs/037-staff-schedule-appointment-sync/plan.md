# Implementation Plan: Staff & Doctor Schedule Synchronization, Roster Dynamic Display, and Appointment Engine Schedule Resolution

**Branch**: `037-staff-schedule-appointment-sync` | **Date**: 2026-11-08 | **Spec**: [spec.md](specs/037-staff-schedule-appointment-sync/spec.md)

## Summary

Resolve the desynchronization between user-defined staff/doctor schedules, Roster UI displays, and appointment booking availability:
1. **Canonical Practitioner-Staff Mapping**: Centralize mapping between portal user emails (`admin@nutri-shift.com`, `dr.nada@nutri-shift.com`) and ERPNext Healthcare Practitioners (`Mahmoud Mostafa`, `Dr. Nada Ahmed`). Ensure `DefineScheduleModal` and `saveStaffScheduleAction` accurately pass and index practitioner IDs for all clinical doctors.
2. **Dual-Index Redis Storage & Batch Retrieval**: Save schedules indexed by both `userId` and `practitionerId`. Add `getAllStaffSchedules` to `rosterCacheRepo` and supply the `schedulesMap` to `RosterCalendarView` and `RosterDayDetailsModal`, replacing all hardcoded `09-17` and `09:00 - 17:00` placeholder displays with dynamic timings.
3. **Resilient Two-Way ERPNext Schedule Sync**: Update `erpNextRoster.syncPractitionerSchedule` to target the practitioner's actual linked `Practitioner Schedule` document in ERPNext (`Dr. Mahmoud Mostafa - Clinical Nutrition Schedule` / `Dr. Nada Ahmed - Clinical Nutrition Schedule`), correctly updating child `time_slots` and invalidating cache tags.
4. **Dual-Source Appointment Schedule Resolution**: Update `getPractitionerDaySchedule` in `src/modules/appointments/infrastructure/schedule.repo.ts` to check Redis for an active portal schedule before falling back to ERPNext.
5. **Doctor Breaks Integration in Slot Generator**: Wire `rosterCacheRepo.getDoctorBreaks` into `getAvailableSlots` so configured prayer/lunch breaks automatically suppress booking slots.

---

## Technical Context

**Language/Version**: TypeScript 5.x, Node.js v24.18  
**Primary Dependencies**: Next.js 16 (App Router), React 19, ioredis 6.x, Zod 4.x  
**Storage**: Redis 6379 (working schedule cache & fast retrieval), ERPNext Healthcare v15 REST API (master DocTypes)  
**Testing**: Vitest (`pnpm test`), Type checking (`pnpm type-check`), Linting (`pnpm lint`)  
**Target Platform**: Web application (Next.js server actions, server components, and client modals)  
**Performance Goals**: Schedule lookup < 10ms via Redis, slot generation < 50ms, zero N+1 database queries  
**Constraints**: Zero hardcoded strings (Constitution Principle II), Fail Loud error handling (Principle I), strictly non-destructive ERPNext integration (Principle IV)

---

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-checked after Phase 1 design.*

- [x] **I. Fail Loud**: No empty `catch` blocks or silent swallowing. Error states surface to UI/logs.
- [x] **II. No Hardcoded Values**: All timings and status texts come from models or `src/copy/roster.ar.ts`. No hardcoded `'09:00 - 17:00'` in views.
- [x] **III. Plan Before Act**: Documented spec, research, data model, contracts, and plan completed before touching code.
- [x] **IV. Non-Destructive External Integration**: Uses ERPNext's standard `Practitioner Schedule` time slots without modifying core schemas.
- [x] **V. SOLID Architecture & Separation**: Clear separation between `modules/roster/`, `modules/appointments/`, and presentation views.
- [x] **VI. Strict Type Safety**: Full Zod schema validation and zero `any` usage.
- [x] **VII. Test-Driven Verification**: Quality gate `pnpm lint && pnpm type-check && pnpm test && pnpm build` required.

---

## Project Structure

### Documentation (this feature)

```text
specs/037-staff-schedule-appointment-sync/
├── spec.md              # Feature specification and user stories
├── research.md          # Architectural decisions and findings
├── data-model.md        # Entity definitions and state transitions
├── contracts/
│   └── schedule-sync.contract.ts # TypeScript interfaces
├── quickstart.md        # Runnable verification scenarios
└── plan.md              # This implementation plan
```

### Source Code Files to Modify / Create

```text
src/
├── modules/
│   ├── roster/
│   │   ├── domain/
│   │   │   └── practitioner-staff-mapper.ts    # [CREATE] Canonical mapping between staff users and ERPNext practitioners
│   │   ├── infrastructure/
│   │   │   ├── roster-cache.repo.ts            # [MODIFY] Dual indexing (userId + practitionerId), getAllStaffSchedules batch query
│   │   │   └── erpnext-roster.adapter.ts       # [MODIFY] Resilient sync to linked schedule doc (time_slots)
│   │   └── application/
│   │       └── staff-schedule.action.ts        # [MODIFY] getAllStaffSchedulesAction, pass resolved practitionerId
│   ├── appointments/
│   │   ├── infrastructure/
│   │   │   └── schedule.repo.ts                # [MODIFY] Dual-source resolution in getPractitionerDaySchedule (Redis -> ERPNext)
│   │   └── application/
│   │       └── get-available-slots.action.ts   # [MODIFY] Inject doctor breaks into generateAvailableSlots
│   └── auth/
│       └── application/
│           └── staff-roles.action.ts           # [MODIFY] Include practitionerId in default roster and staff items
├── app/
│   └── admin/
│       └── staff/
│           └── roster/
│               ├── page.tsx                    # [MODIFY] Fetch all staff schedules and pass schedulesMap
│               └── views/
│                   └── RosterCalendarView.tsx  # [MODIFY] Dynamic timings in Mode 1, 2, 3 and real schedulesMap to modal
└── components/
    └── admin/
        └── roster/
            ├── DefineScheduleModal.tsx         # [MODIFY] Ensure practitionerId is passed and saved
            └── RosterDayDetailsModal.tsx       # [VERIFY] Verify dynamic display of working hours per staff
```

---

## Implementation Steps

### Step 1: Canonical Practitioner-Staff Mapping (`src/modules/roster/domain/practitioner-staff-mapper.ts`)
1. Implement `resolvePractitionerFromStaff(userIdOrEmail: string): string | null`.
2. Implement `resolveStaffFromPractitioner(practitionerId: string): string | null`.
3. Support normalization across slugs (`dr-mahmoud-mostafa` ↔ `Mahmoud Mostafa`).
4. Update `src/modules/auth/application/staff-roles.action.ts` to assign `practitionerId` to `admin@nutri-shift.com` (`Mahmoud Mostafa`) and `dr.nada@nutri-shift.com` (`Dr. Nada Ahmed`).

### Step 2: Multi-Key Redis Indexing & Batch Schedule Retrieval (`roster-cache.repo.ts` & `staff-schedule.action.ts`)
1. In `rosterCacheRepo`:
   - Add `getStaffScheduleByPractitioner(practitionerId: string): Promise<StaffWeeklySchedule | null>`.
   - Add `getAllStaffSchedules(userIds: string[]): Promise<Record<string, StaffWeeklySchedule>>` using Redis pipeline.
   - Update `saveStaffSchedule` to index under `roster:schedule:practitioner:{normalizedId}` when `practitionerId` is present.
2. In `staff-schedule.action.ts`:
   - Add `getAllStaffSchedulesAction()`.
   - Ensure `saveStaffScheduleAction` automatically resolves `practitionerId` using `resolvePractitionerFromStaff` if omitted.

### Step 3: Resilient Two-Way ERPNext Schedule Sync (`erpnext-roster.adapter.ts`)
1. Update `syncPractitionerSchedule`:
   - Query ERPNext `Healthcare Practitioner` to inspect `practitioner_schedules[0].schedule`.
   - Update the existing linked schedule (e.g. `'Dr. Mahmoud Mostafa - Clinical Nutrition Schedule'`) with the new `time_slots`.
   - If no schedule is linked, create a new one and link it.
   - Revalidate tags: `'practitioner-schedules'`, `'practitioner-' + practitionerId`, and `'roster-schedule'`.

### Step 4: Dual-Source Appointment Schedule Resolution (`schedule.repo.ts` & `get-available-slots.action.ts`)
1. In `src/modules/appointments/infrastructure/schedule.repo.ts`:
   - Update `getPractitionerDaySchedule` to check `rosterCacheRepo.getStaffScheduleByPractitioner(practitioner.name)` first.
   - If found, extract the day's active periods and convert them to `WorkingWindow[]`.
   - If not found in Redis, fall back to ERPNext `Practitioner Schedule`.
2. In `src/modules/appointments/application/get-available-slots.action.ts`:
   - Concurrently fetch doctor breaks via `rosterCacheRepo.getDoctorBreaks(input.practitionerId)`.
   - Pass filtered `breaks` into `generateAvailableSlots(...)`.

### Step 5: Dynamic Display in Roster Views (`page.tsx` & `RosterCalendarView.tsx`)
1. In `src/app/admin/staff/roster/page.tsx`:
   - Call `getAllStaffSchedulesAction()`.
   - Pass `schedulesMap` prop to `RosterCalendarView`.
2. In `src/app/admin/staff/roster/views/RosterCalendarView.tsx`:
   - Mode 1 (Monthly Calendar): Render actual working hours from `schedulesMap[staff.userId]` for the specific day of the week, correctly labeling weekly off days.
   - Mode 2 (Today Working Hours): Dynamically render the timeline bar and hours label from today's active schedule periods.
   - Mode 3 (Operating Schedules Directory): Display real configured periods and break intervals.
   - Pass `schedulesMap` into `RosterDayDetailsModal`.
   - When launching `DefineScheduleModal`, pass the canonical `practitionerId`.

### Step 6: Verification & Quality Gate
1. Run automated unit and integration tests.
2. Verify `pnpm lint`, `pnpm type-check`, `pnpm test`, `pnpm build`.
