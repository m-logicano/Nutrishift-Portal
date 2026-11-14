# Feature Specification: Service-Driven Schedule Decoupling & Legacy Duration Removal (Feature 040)

**Feature Branch**: `040-service-driven-schedule-decoupling`  
**Created**: 2026-11-08  
**Status**: Ready for Planning  
**Input**: User request: "yes remvoe it and chekc if there is other legacy code needs rtemovign /speckit-plan"

---

## Executive Summary
In Features 028 and 029, the Nutrishift Portal completed its migration to a **Service-Driven Appointment Architecture**. Under this architecture, appointment durations and buffers are strictly determined by the Service Catalog (`CatalogItem.duration_minutes`) and Doctor Customizations (`DoctorCustomization.service_overrides`). 

However, the Roster schedule management UI retained a legacy per-period dropdown (`15 د`, `20 د`, `30 د`, `45 د`, `60 د`) in `DefineScheduleModal.tsx` and rendered misleading badges (`جلسات كشف 15 د`) in `ViewScheduleModal.tsx` and `RosterCalendarView.tsx`. This created cognitive friction, misleading clinic administrators into thinking shift periods control appointment durations.

This feature removes the legacy dropdown and badges, updates Roster views to represent pure duty hours and breaks, decouples the visual schedule from service durations, and purges unreferenced legacy code in the appointments module.

---

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Remove Legacy Duration Dropdown from Roster Schedule Editor (Priority: P1) 🎯 MVP

As a clinic administrator or doctor configuring working shifts in the Roster,  
I want the shift editor to only ask for working hours (`من / إلى`) and in-shift breaks (`الاستراحات`),  
So that I am not confused by a redundant slot duration selector that has no effect on service-driven appointments.

**Why this priority**: Directly resolves the primary UI confusion reported by the user where "15 د" appeared inside the shift row.

**Independent Test**: Open `DefineScheduleModal` for Dr. Mahmoud Mostafa (admin/doctor) or any dietitian. Verify that periods show only `من` (From), `إلى` (To), and `+ إضافة استراحة` (Add Break), with no duration dropdown.

**Acceptance Scenarios**:
1. **Given** an admin editing a doctor's schedule in `DefineScheduleModal`, **When** the modal opens, **Then** no clock icon or `15 د / 30 د` select dropdown is rendered in any working period.
2. **Given** a multi-period schedule (e.g. Saturday with 2 shifts), **When** adding a new shift or copying to all days, **Then** periods are created cleanly with start time, end time, and breaks.
3. **Given** `ViewScheduleModal`, **When** inspecting doctor shifts, **Then** misleading duration badges (e.g. `15د` badge) are removed, displaying only period names and timing spans.

---

### User Story 2 - Modernize Roster Directory & Calendar UI Badges (Priority: P1)

As a clinic manager reviewing the Roster Operating Directory and Today’s Working Hours,  
I want the directory cards and timeline badges to display pure shift and duty labels instead of `جلسات كشف 15 د`,  
So that the UI accurately reflects clinic working hours without falsely implying a fixed 15-minute consultation duration.

**Why this priority**: Eliminates misleading legacy labels across the 3 Roster views (Monthly Calendar, Today Working Hours, Operating Schedules Directory).

**Independent Test**: Navigate to `/admin/staff/roster`, switch between "مواعيد اليوم" (Today) and "دليل الجداول التشغيلية" (Directory), and confirm all cards display `دوام العيادة والكشف` or `دوام العمل • [الساعات]` without hardcoded `جلسات كشف 15 د` text.

**Acceptance Scenarios**:
1. **Given** Mode 2 (Today Working Hours), **When** a doctor is on duty, **Then** their duty label displays `دوام العيادة والكشف` (or configured period name) instead of `جلسات كشف ${slotMinutes} د`.
2. **Given** Mode 3 (Operating Schedules Directory), **When** reviewing doctor cards, **Then** detail labels display `دوام العيادة والكشف • [نطاق الدوام] ([عدد] أيام)` without `جلسات كشف X د`.
3. **Given** Mode 3 card day previews, **When** examining scheduled days, **Then** the badge displays `دوام كشف: [من - إلى]` or clean working hours instead of `جلسات كشف 15 دقيقة`.

---

### User Story 3 - Audit & Purge Unreferenced Legacy Appointment Modules (Priority: P2)

As a developer maintaining the codebase,  
I want dead legacy files that predate the service-driven clean architecture safely removed or cleaned,  
So that dead code paths and redundant functions do not confuse future contributors or accumulate maintenance debt.

**Why this priority**: Ensures codebase cleanliness, prevents accidental imports of obsolete logic, and upholds Constitution Principle V & VI.

**Independent Test**: Verify that `src/modules/appointments/booking.ts` (marked deprecated with zero consumers) is safely deleted or archived, and the full test suite and build pass without regressions.

**Acceptance Scenarios**:
1. **Given** `src/modules/appointments/booking.ts`, **When** checked for callers, **Then** confirm 0 active callers across `src/` and safely remove it.
2. **Given** `src/modules/appointments/slots.ts`, **When** checked, **Then** confirm it is only touched by legacy test `test/appointment-slots.test.ts`. Replace or update the test to verify `src/modules/appointments/domain/slot-generator.ts` directly, removing the legacy file safely.

---

### User Story 4 - Schema Non-Breaking Tolerance for Cached Data (Priority: P2)

As a system handling existing cached schedules in Redis,  
I want `slotDurationMinutes` in `DayWorkingConfigSchema` and `WorkingPeriodSchema` to remain `.optional().default(30)` at the boundary,  
So that existing Redis schedule documents with `slotDurationMinutes` parse without validation errors, while new writes cleanly default it without UI dependency.

**Why this priority**: Prevents schema validation breakage against existing Redis keys (`roster:schedule:*`).

**Independent Test**: Load existing Redis keys with `slotDurationMinutes: 15` or `slotDurationMinutes: 30` via `getAllStaffSchedulesAction` and verify seamless JSON parsing without validation rejections.

**Acceptance Scenarios**:
1. **Given** an existing Redis schedule record containing `slotDurationMinutes: 15`, **When** retrieved via `getStaffSchedule`, **Then** it parses successfully.
2. **Given** a new schedule saved via `saveStaffScheduleAction`, **When** written to Redis, **Then** it adheres to the Zod schema with safe optional defaults.

---

## Edge Cases

- **What if a legacy client or test submits a schedule with `slotDurationMinutes`?**  
  The Zod schema safely absorbs it as optional, preserving backwards compatibility for raw data without exposing it to the UI.
- **What if a booking request specifies no `catalogItemId`?**  
  `getAvailableSlots` already safely defaults to `input.durationMinutes || APPOINTMENTS_CONFIG.defaults.durationMinutes` (30 minutes), completely independent of the Roster period config.
- **What about ERPNext Healthcare Practitioner Schedule sync?**  
  ERPNext `Practitioner Schedule` `time_slots` rows only store `day_of_week`, `from_time`, and `to_time`. They do not store a per-slot duration, so removing this UI dropdown has zero negative impact on ERPNext remote synchronization.

---

## Functional Requirements

- **FR-001**: `DefineScheduleModal.tsx` MUST NOT render any select dropdown, input, or clock icon for `slotDurationMinutes` in working periods.
- **FR-002**: `ViewScheduleModal.tsx` MUST NOT render any badge displaying `slotDurationMinutes` next to working periods.
- **FR-003**: `RosterCalendarView.tsx` MUST NOT render strings containing `جلسات كشف X د` or `جلسات كشف X دقيقة`, substituting clean operational copy from `ROSTER_COPY_AR` (e.g. `دوام العيادة والكشف`).
- **FR-004**: `RosterDayDetailsModal.tsx` MUST retain clean period working hours display without duration indicators.
- **FR-005**: `DayWorkingConfigSchema` and `WorkingPeriodSchema` in `src/modules/roster/domain/roster.types.ts` MUST treat `slotDurationMinutes` as optional with default `30` to guarantee zero-downtime cache compatibility.
- **FR-006**: Completely dead and unreferenced legacy module `src/modules/appointments/booking.ts` MUST be safely removed.
- **FR-007**: `test/appointment-slots.test.ts` MUST test the active domain `slot-generator.ts` instead of deprecated `src/modules/appointments/slots.ts`, allowing safe deprecation/removal of `slots.ts`.
- **FR-008**: The entire test suite, TypeScript type checker, ESLint, and Next.js production build MUST pass with zero errors.
