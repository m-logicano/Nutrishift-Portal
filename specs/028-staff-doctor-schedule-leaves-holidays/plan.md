# Implementation Plan: Unified Staff & Doctor Scheduling, Break Times, Leaves, Delay Permissions, and Seeded Holidays Roster

**Branch**: `028-staff-doctor-schedule-leaves-holidays` | **Date**: 2026-11-06 | **Spec**: [specs/028-staff-doctor-schedule-leaves-holidays/spec.md](file:///c:/wamp64/www/Nutrishift-Portal/specs/028-staff-doctor-schedule-leaves-holidays/spec.md)

**Input**: Feature specification from `specs/028-staff-doctor-schedule-leaves-holidays/spec.md`

---

## Summary

This feature establishes an end-to-end, enterprise-grade roster and scheduling system for Nutrishift Clinic. It unifies administrative staff shift management (receptionists, nurses, accountants) with clinical doctor scheduling (dietitians, consultants). The architecture incorporates:
1. Continuous shifts for administrative staff and slot-based working windows for doctors.
2. Recurring and date-specific doctor break times (lunch, prayer, rounds) that automatically suppress booking slot generation.
3. Full leaves management (Annual, Sick, Casual, Unpaid, Exam, Maternity) with booking collision detection and automated triage.
4. Formal permission of delay (إذن تأخير وانصراف مبكر) with grace periods and live synchronization with queue telemetry.
5. Official Egyptian/MENA public holidays auto-seeder for 2026/2027 and multi-tier applicability.
6. Bulk holiday assignment engine across departments and employee roles.
7. Bi-directional synchronization with ERPNext native HRMS and Healthcare DocTypes (`Holiday List`, `Leave Application`, `Shift Type`, `Shift Assignment`, `Attendance Request`, `Practitioner Schedule`).

---

## Technical Context

**Language/Version**: TypeScript 5.x, Node.js 20+  
**Primary Dependencies**: Next.js 16 (App Router), React 19, Zod 3.x, Tailwind CSS, Lucide React, i18next  
**Storage**: ERPNext REST API (MariaDB backend), Redis 6379 (caching roster calendars, distributed locks, audit logs)  
**Testing**: Vitest, React Testing Library  
**Target Platform**: Web (Desktop Clinic Reception + Tablet & Mobile Doctor views)  
**Project Type**: Healthcare Clinic Web Application (Next.js App Router + ERPNext REST Backend)  
**Performance Goals**: Roster resolution < 15ms (Redis-cached), Slot generation < 25ms, ERPNext bulk sync < 2s  
**Constraints**: Zero hardcoded strings or dates (Constitution II), Fail Loud error handling (Constitution I), MariaDB Datetime format `YYYY-MM-DD HH:mm:ss` (Constitution constraint), Africa/Cairo timezone  
**Scale/Scope**: ~50 clinic staff members, ~10 active practitioners, ~100 daily appointments, ~15 official national holidays/year  

---

## Constitution Check

*GATE: Evaluated against `.specify/memory/constitution.md`*

| Principle | Evaluation | Status |
|---|---|---|
| **I. Fail Loud** | All API failures, ERPNext rejected leaves, or collision errors throw explicit domain errors with full context; no silent fallbacks. | ✅ PASS |
| **II. No Hardcoded Values** | All holiday dates live in `src/config/roster.ts`, strings and Arabic labels live in `src/copy/roster.ar.ts` and `src/copy/roster.en.ts`. | ✅ PASS |
| **III. Plan Before Act** | Formal spec, research, data model, contracts, and implementation plan created and acknowledged before implementation. | ✅ PASS |
| **IV. Non-Destructive External Integration** | Native ERPNext DocTypes (`Holiday List`, `Leave Application`, `Shift Type`, `Attendance Request`) are leveraged standardly without schema monkey-patching. | ✅ PASS |
| **V. SOLID Architecture** | Clear separation between reusable UI widgets (`components/admin/roster/`) and full-screen view pages (`app/admin/staff/roster/page.tsx`). | ✅ PASS |
| **VI. Strict Type Safety** | Zero `any`, strict Zod boundary validation on all ERPNext payloads and server action inputs. | ✅ PASS |
| **VII. Test-Driven Verification** | Unit and integration test suites co-located under `test/modules/roster/` verifying seeder, break suppression, leave collisions, and delay permissions. | ✅ PASS |

---

## Project Structure

### Documentation (this feature)

```text
specs/028-staff-doctor-schedule-leaves-holidays/
├── spec.md              # Feature specification
├── plan.md              # Implementation plan (this file)
├── research.md          # Phase 0 architectural decisions
├── data-model.md        # Phase 1 domain types and ERPNext mapping
├── quickstart.md        # Phase 1 runnable validation scenarios
├── contracts/           # Phase 1 service boundaries and interfaces
│   ├── roster-service.contract.ts
│   ├── holiday-service.contract.ts
│   ├── leave-service.contract.ts
│   └── delay-permission.contract.ts
└── tasks.md             # Phase 2 output (to be generated via /speckit-tasks)
```

### Source Code Architecture

```text
src/
├── config/
│   └── roster.ts                           # National Egyptian holidays 2026/2027, grace periods, leave policies
├── copy/
│   ├── roster.ar.ts                        # Arabic translations & alerts
│   └── roster.en.ts                        # English translations & alerts
├── modules/
│   └── roster/
│       ├── domain/
│       │   ├── roster.types.ts             # Domain interfaces & state machines
│       │   ├── break-calculator.ts         # Doctor break overlap & suppression logic
│       │   ├── leave-collision.ts          # Appointment collision detection algorithm
│       │   └── holiday-resolver.ts         # Staff holiday applicability resolution
│       ├── infrastructure/
│       │   ├── erpnext-roster.adapter.ts   # REST adapter for ERPNext HR & Healthcare
│       │   └── roster-cache.repo.ts        # Redis cache manager for monthly roster views
│       └── application/
│           ├── roster-availability.service.ts # Unified orchestrator for slot generator & staff presence
│           ├── holiday.action.ts           # Server actions: seeding, listing, bulk apply
│           ├── leave.action.ts             # Server actions: submit, approve, reject, list
│           ├── delay-permission.action.ts  # Server actions: submit, approve, reject
│           ├── doctor-break.action.ts      # Server actions: save, delete, list breaks
│           └── staff-schedule.action.ts    # Server actions: get schedule, save weekly schedule
├── app/admin/
│   ├── staff/
│   │   └── roster/                         # Central clinic staff & doctor roster ledger view (RTL)
│   │       ├── page.tsx
│   │       └── views/
│   │           ├── RosterCalendarView.tsx  # Multi-mode: Interactive Calendar, Holistic Running Instance, Staff Cards
│   │           ├── LeavesApprovalView.tsx
│   │           └── DelayPermissionsView.tsx
│   └── settings/
│       └── holidays/                       # Holiday Lists, Seeder & Bulk Assign View
│           ├── page.tsx
│           └── views/
│               ├── HolidayListsView.tsx
│               └── BulkApplyDrawer.tsx
├── components/admin/roster/                # Reusable widgets
│   ├── BreakTimeModal.tsx                  # Doctor break scheduler modal
│   ├── LeaveRequestModal.tsx               # Leave submission with collision warning
│   ├── DelayPermissionModal.tsx            # Delay permission form
│   ├── BulkHolidayAssignModal.tsx          # Multi-select staff cohort bulk assigner
│   ├── DefineScheduleModal.tsx             # Working schedule definition modal (multi-period + in-period breaks)
│   ├── ViewScheduleModal.tsx               # Weekly timetable inspection modal
│   └── RosterDayDetailsModal.tsx           # Interactive day roster inspection drawer (opened on calendar cell click)
└── modules/appointments/domain/
    ├── slot-generator.ts                   # Enhanced with RosterAvailabilityContext (breaks, holidays, leaves)
    └── day-status-calculator.ts            # Enhanced with holiday & on-leave capacity flags

tests/modules/roster/
├── holiday-seeder.test.ts                  # Egyptian official holidays seeding test
├── doctor-break-suppression.test.ts        # Slot generator break clipping test
├── leave-collision-blocker.test.ts         # Leave approval & appointment collision test
├── delay-permission-telemetry.test.ts      # Delay permission & queue telemetry test
├── bulk-holiday-assignment.test.ts         # Bulk holiday assignment test
└── staff-schedule-config.test.ts           # Weekly schedule definition & viewing test
```

---

## Planned Phases

### Phase 0: Outline & Research (Completed)
- Documented in `specs/028-staff-doctor-schedule-leaves-holidays/research.md`.
- Resolved all unknowns: ERPNext DocType mappings, DoctorBreak schema, Egyptian official holidays catalog, bulk applicability rules, schedule definition models, interactive multi-user calendar architecture, and high-performance Redis caching.

### Phase 1: Design & Contracts (Completed)
- Documented in:
  - `data-model.md`: Domain models, Zod schemas, state transitions, ERPNext mapping, `StaffWeeklySchedule`.
  - `contracts/`:
    - `roster-service.contract.ts`
    - `holiday-service.contract.ts`
    - `leave-service.contract.ts`
    - `delay-permission.contract.ts`
    - `schedule-service.contract.ts`
  - `quickstart.md`: Automated end-to-end test scenarios.

### Phase 10: Multi-Period Scheduling, In-Period Breaks, Multi-Scale Calendar & ERPNext Mapping (Completed)
- Multi-period shifts per day with in-period breaks.
- ERPNext `Practitioner Schedule` `time_slots` multi-row child table synchronization.
- Multi-scale calendar view resolution (شهري / أسبوعي / يومي).
- Interactive day details modal (`RosterDayDetailsModal.tsx`).
- Arabic staff name formatting (`formatStaffDisplayName`).
- Live search filtering across running instance and operating schedule directory.

### Phase 11: Schedule Consistency Validation & Universal 12-Hour Time Presentation (Ready for /speckit-tasks)
1. **Consistency Validation Engine**:
   - Validation utility `validateDayPeriods` and `validateInPeriodBreak` in `src/modules/roster/domain/schedule-validator.ts`.
   - Prevent inverted periods (`toTime <= fromTime`) like `09:00 - 00:00` or `12:00 - 05:00`.
   - Prevent out-of-bounds breaks (breaks outside parent period window, e.g. `14:00 - 14:30` in a `09:00 - 12:00` period).
   - Prevent period overlaps on the same day.
   - Dynamic break defaulting to period midpoint when clicking `+ إضافة استراحة`.
   - Server-side Zod validation in `saveStaffScheduleAction`.
2. **Universal 12-Hour Arabic Time Display (ص / م)**:
   - Upgrade `ViewScheduleModal.tsx` to display all periods and breaks in 12-hour format via `formatTimeRange12h`.
   - Add live 12-hour preview badge in `DefineScheduleModal.tsx` next to each time input to prevent AM/PM confusion.
   - Upgrade `RosterCalendarView.tsx` (Month, Week, Day, and Timeline header) to 12-hour format.
   - Upgrade `RosterDayDetailsModal.tsx` to 12-hour format.
   - Upgrade `BreakTimeModal.tsx` to 12-hour format.
   - Update `schedule-formatter.ts` to default time range to 12-hour Arabic format.
3. **Verification**:
   - Unit test suite: `test/modules/roster/schedule-consistency.test.ts`.
   - Verification gate: `pnpm lint && pnpm type-check && pnpm test && pnpm build`.
