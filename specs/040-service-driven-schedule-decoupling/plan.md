# Implementation Plan: Service-Driven Schedule Decoupling & Legacy Cleanup (Feature 040)

**Branch**: `040-service-driven-schedule-decoupling` | **Date**: 2026-11-08 | **Spec**: [specs/040-service-driven-schedule-decoupling/spec.md](spec.md)

**Input**: Feature specification from `specs/040-service-driven-schedule-decoupling/spec.md`

---

## Summary
Decouple the Roster schedule management UI and views from appointment consultation durations. Eliminate the legacy `slotDurationMinutes` select dropdown (`15 د`, `30 د`) from `DefineScheduleModal.tsx`, remove misleading duration badges from `ViewScheduleModal.tsx` and `RosterCalendarView.tsx`, and safely purge unreferenced legacy code in the appointments module (`src/modules/appointments/booking.ts`, `src/modules/appointments/slots.ts`).

---

## Technical Context

**Language/Version**: TypeScript 5.x, Next.js 16 (App Router), React 19  
**Primary Dependencies**: `@hookform/resolvers`, `zod`, `lucide-react`, `date-fns`  
**Storage**: Redis (cached staff schedules under `roster:schedule:*`), ERPNext Healthcare v15  
**Testing**: Vitest (`pnpm test`), TypeScript (`tsc --noEmit`), ESLint (`pnpm lint`)  
**Target Platform**: Node.js runtime / Next.js Server & Client Components  
**Project Type**: Healthcare Clinic SaaS Portal  
**Performance Goals**: Instant UI rendering without confusing legacy inputs; zero impact on slot calculation latency (<5ms)  
**Constraints**: Zero breaking changes to existing cached Redis schedule records; all verification gates pass  
**Scale/Scope**: 5 files modified, 2 legacy files purged, 1 test updated  

---

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

| Principle | Requirement | Compliance Analysis | Status |
|---|---|---|---|
| **I. Fail Loud** | Never silent fallbacks. | Invalid shift boundaries (`toTime <= fromTime`) and out-of-bounds breaks continue to show immediate explicit warnings and fail loudly on submit. | ✅ PASS |
| **II. No Hardcoded Values** | No inline magic strings or untranslated UI copy. | All new or modified Arabic labels use `ROSTER_COPY_AR` or centralized formatting constants. | ✅ PASS |
| **III. Plan Before Act** | Documented plan before multi-file modifications. | `spec.md`, `research.md`, `data-model.md`, `contracts/`, `quickstart.md`, and `plan.md` created. | ✅ PASS |
| **IV. Non-Destructive External Integration** | Never mutate vendor core DocTypes. | ERPNext `Practitioner Schedule` child `time_slots` continue to receive standard `day_of_week`, `from_time`, and `to_time` records without schema alterations. | ✅ PASS |
| **V. SOLID & Decoupling** | Single Responsibility & Clean Separation. | Clean separation of concerns: Roster manages staff working hours/breaks; Catalog & Customizations manage consultation durations. | ✅ PASS |
| **VI. Strict Type Safety** | `strict: true`, no `any`, boundary validation via Zod. | `CleanWorkingPeriodSchema` and `CleanDayWorkingConfigSchema` validated with Zod. | ✅ PASS |
| **VII. Quality Gate** | All checks must pass with zero errors. | Must pass: `pnpm lint && pnpm type-check && pnpm test && pnpm build`. | ✅ PASS |

---

## Project Structure

### Documentation (this feature)
```text
specs/040-service-driven-schedule-decoupling/
├── spec.md              # Requirements and prioritized user stories
├── research.md          # Architectural research & decisions
├── data-model.md        # Entities, boundaries, and schema evolution
├── contracts/           # Clean contracts for schedule decoupling
│   └── schedule-decoupling.contract.ts
├── quickstart.md        # Manual & automated validation scenarios
└── plan.md              # This implementation plan
```

### Source Code Changes
```text
src/
├── components/admin/roster/
│   ├── DefineScheduleModal.tsx     # Remove slotDurationMinutes selector and clock icon
│   ├── ViewScheduleModal.tsx       # Remove {p.slotDurationMinutes}د duration badges
│   └── RosterDayDetailsModal.tsx   # Verify clean period rendering
├── app/admin/staff/roster/views/
│   └── RosterCalendarView.tsx      # Replace 'جلسات كشف 15 د' with 'دوام العيادة والكشف'
├── modules/
│   ├── roster/domain/
│   │   └── roster.types.ts         # Keep slotDurationMinutes optional with default 30 for safety
│   └── appointments/
│       ├── booking.ts              # DELETE: Unreferenced dead legacy file
│       └── slots.ts                # DELETE: Unreferenced dead legacy file
test/
└── appointment-slots.test.ts       # Retarget to test domain/slot-generator.ts directly
```

---

## Implementation Steps

### Phase 1: Clean Up Roster Shift Modals
1. **`DefineScheduleModal.tsx`**:
   - Remove lines 728–751 (the `{isDoctor && ...}` block with the `<Clock />` and `<select>` dropdown for `15 د`, `20 د`, `30 د`, `45 د`, `60 د`).
   - Clean up `handlePeriodChange` type signature if needed.
2. **`ViewScheduleModal.tsx`**:
   - Remove lines 191–198 (the `{isDoctor && p.slotDurationMinutes && (<Badge ...>{p.slotDurationMinutes}د</Badge>)}`).

### Phase 2: Modernize Roster Directory & Calendar UI Copy
1. **`RosterCalendarView.tsx`**:
   - In Mode 2 (Today Working Hours): Change `dutyLabel` from `جلسات كشف ${slotMinutes} د` to `دوام العيادة والكشف` (or the period's name).
   - In Mode 3 (Operating Schedules Directory):
     - Change `detailLabel` from `جلسات كشف ${firstWork?.slotDurationMinutes || 30} د • ${scheduleSummary}` to `دوام العيادة والكشف • ${scheduleSummary}`.
     - On day preview card: Change `جلسات كشف {dayConf?.slotDurationMinutes || 30} دقيقة` to `دوام كشف: ${formatTimeRange12h(...)}` or `دوام عمل`.

### Phase 3: Purge Deprecated Appointment Modules & Retarget Tests
1. **Purge `src/modules/appointments/booking.ts`**:
   - Confirm zero consumers in `src/` and `test/` and delete.
2. **Retarget `test/appointment-slots.test.ts` & Purge `src/modules/appointments/slots.ts`**:
   - Update `test/appointment-slots.test.ts` to test `src/modules/appointments/domain/slot-generator.ts` and `generateAvailableSlots`.
   - Delete `src/modules/appointments/slots.ts`.

### Phase 4: Full Verification Gate
1. Run `pnpm lint` to ensure zero ESLint errors/warnings.
2. Run `pnpm type-check` (`tsc --noEmit`) to verify zero TypeScript errors.
3. Run `pnpm test` to verify all unit and integration tests pass cleanly.
4. Run `pnpm build` to verify production build succeeds for all routes.
