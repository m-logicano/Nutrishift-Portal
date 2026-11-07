# Implementation Plan: Doctor Daily Status, Queue Telemetry Parity, and Slot Timing Clarity

**Branch**: `021-doctor-daily-status-and-queue-telemetry` | **Date**: 2026-11-05 | **Spec**: `specs/021-doctor-daily-status-and-queue-telemetry/spec.md`

**Input**: Feature specification from `specs/021-doctor-daily-status-and-queue-telemetry/spec.md`

---

## Summary

This feature resolves critical front-desk operational ambiguity in Nutrishift Clinic Portal by:
1. Clearly distinguishing between `slot_after_delay` (`الموعد بعد التأخير` - static shift of appointment time by doctor's initial delay) and `updated_slot` (`الموعد الفعلي المتوقع` - dynamic projected examination time based on live queue velocity and preceding consultations).
2. Fixing the frozen 0-minute wait duration bug by introducing a reactive 30-second local Cairo clinic clock hook and strict timezone-safe check-in timestamp parsing.
3. Restoring full feature parity with legacy HMS (`mdiprove-local`'s `VisitQueueData.php` & `visit-queue-data.blade.php`) through a comprehensive **Doctor Daily Status Cockpit** (`DoctorDailyStatusHeader.tsx`) displaying doctor working schedule (`sched_start` - `sched_end`), calculated doctor delay, doctor arrival time, first exam start time, average consultation duration, patient flow (in exam, next, after next), and waiting-for-first-exam operational alerts.

---

## Technical Context

**Language/Version**: TypeScript 5.x, Node.js 20+  
**Primary Dependencies**: Next.js 16 (App Router), React 19, Tailwind CSS, Lucide React, Radix UI, Zod  
**Storage**: ERPNext Healthcare v15 (MariaDB), Redis 6379 (cached doctor delays and pacing multipliers)  
**Testing**: Vitest (`pnpm test`)  
**Target Platform**: Outpatient Clinic Reception Desk & Waiting Room Displays (Desktop & Mobile Tablet)  
**Project Type**: Full-stack Next.js Medical Web Application  
**Performance Goals**: In-memory queue telemetry calculations $< 5\text{ms}$ per batch; 30-second smooth UI re-renders without layout shifts.  
**Constraints**: Zero `any`, strict TypeScript mode, no hardcoded copy (centralized in `src/config/` and `src/copy/`), strictly anchored to `Africa/Cairo` timezone.  

---

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

- [x] **Principle I (Fail Loud)**: Missing practitioner schedules, malformed timestamps, or doctor delays throw explicit typed exceptions or render high-visibility error banners rather than silent NaN / 0 defaults.
- [x] **Principle II (No Hardcoded Values)**: All telemetry titles, Arabic labels, tooltips, and delay formatting constants are stored in `src/config/queue.ts` and `src/copy/appointments.ts`.
- [x] **Principle III (Plan Before Act)**: Documented specification, research, data model, contracts, and quickstart prepared before writing production code.
- [x] **Principle IV (Non-Destructive External Integration)**: Does not alter core ERPNext Healthcare schemas; reads standard `Practitioner Schedule` and custom fields (`custom_doctor_delay`, `custom_examination_start_time`, `custom_slot_after_delay`, `custom_updated_slot`).
- [x] **Principle V (SOLID & View-Component Separation)**: Reusable display widgets (`DoctorDailyStatusHeader.tsx`, `QueueTimingStrip.tsx`) decoupled from route containers and business calculation engines.
- [x] **Principle VI (Strict Type Safety)**: TypeScript strict mode enabled; all external data validated via Zod schemas.
- [x] **Principle VII (Verification Gate)**: Unit tests for `doctor-shift-telemetry.ts` and `queue-card-timing.ts` with 100% assertions green before merge.

---

## Project Structure

### Documentation (this feature)

```text
specs/021-doctor-daily-status-and-queue-telemetry/
├── plan.md              # Implementation plan (this file)
├── research.md          # Phase 0 technical research & parity analysis
├── data-model.md        # Phase 1 domain entities & interfaces
├── quickstart.md        # Phase 1 verification scenarios
└── contracts/
    └── doctor-shift-telemetry.contract.ts # Zod schemas & runtime contracts
```

### Source Code Modifications

```text
src/
├── config/
│   └── queue.ts                                   # Labels for slot_after_delay, doctor status, sched times
├── hooks/
│   └── useClinicClock.ts                          # 30-second interval ticking hook anchored to Africa/Cairo
├── modules/
│   └── appointments/
│       ├── domain/
│       │   ├── doctor-shift-telemetry.ts          # Pure calculator for doctor schedule, delay, and patient flow
│       │   ├── doctor-shift-telemetry.test.ts     # Unit tests for doctor metrics calculations
│       │   ├── queue-card-timing.ts               # Enhanced with slot_after_delay & expected_slot separation
│       │   └── queue-card-timing.test.ts          # Unit tests verifying dual-slot telemetry and wait durations
│       └── infrastructure/
│           └── schedule.repo.ts                   # Fetch practitioner shift hours for current date
└── components/
    └── admin/
        ├── LiveQueueBoard.tsx                     # Integrated with DoctorDailyStatusHeader and useClinicClock
        ├── DoctorDailyStatusHeader.tsx            # Full-featured doctor daily cockpit (parity with mdiprove-local)
        └── queue/
            ├── QueueTimingStrip.tsx               # Updated to distinctly show slot_after_delay & expected_slot
            ├── QueuePatientCard.tsx               # Updated to support dual slot telemetry
            ├── QueueRowStripCard.tsx              # Updated horizontal timeline arrow
            └── QueueSplitTicketCard.tsx           # Updated ticket boarding pass layout
```

---

## Phase Execution Strategy

### Phase 0: Outline & Research (Complete)
- Dissected user's screenshot/state: Original slot `02:45 م`, Doctor Delay `+240 د`, Updated Slot `06:45 م`, Arrival `05:09 م`, Wait `0 دقيقة`.
- Proved root causes: conflation of `slot_after_delay` with `updated_slot`, omission of `slot_after_delay` tile, frozen `nowMinutes` in `useMemo([])`, and hidden `ShiftMetricsCockpit` without doctor schedule parameters.
- Analyzed legacy HMS `mdiprove-local` (`VisitQueueData.php`, `visit-queue-data.blade.php`, `AppointmentQueueService.php`, `VisitQueueService.php`).

### Phase 1: Design & Contracts (Complete)
- Defined `DoctorShiftTelemetry` domain entity and Zod contracts in `contracts/doctor-shift-telemetry.contract.ts`.
- Formulated `data-model.md` defining strict invariants for doctor delay calculation, working shift start/end, and dual slot representation.
- Authored runnable test scenarios in `quickstart.md`.

### Phase 2: Implementation (Follows in Tasks)
1. Domain Calculators & Tests:
   - Implement `doctor-shift-telemetry.ts` and co-located unit test suite.
   - Refine `queue-card-timing.ts` to output distinct `slot_after_delay` and `calculated_expected_actual_slot_time`.
2. Real-time Clock Hook:
   - Implement `useClinicClock` ticking every 30s in `Africa/Cairo` timezone.
3. UI Components:
   - Build `DoctorDailyStatusHeader.tsx` with working schedule, doctor delay, arrival time, first exam time, average visit duration, and queue flow chips.
   - Update `QueueTimingStrip.tsx`, `QueuePatientCard.tsx`, `QueueRowStripCard.tsx`, and `QueueSplitTicketCard.tsx` to clearly present both `الموعد بعد التأخير` and `الموعد الفعلي المتوقع`.
4. Verification:
   - Run `pnpm test` and verify full test pass.
