# Implementation Plan: Logical Day Chronological Ordering for Appointment Slots, Multi-Period Schedules, and Roster Views

**Branch**: `044-logical-day-slots-ordering` | **Date**: 2026-11-09 | **Spec**: [specs/044-logical-day-slots-ordering/spec.md](spec.md)

**Input**: Feature specification from `specs/044-logical-day-slots-ordering/spec.md`

## Summary
Enforce strict 24-hour chronological day ordering across appointment slots, working windows, and roster views. Dawn/Night shifts (`01:00 AM - 05:00 AM`) are positioned chronologically at the beginning of the day in a dedicated time-band section in `ReceptionSlotGrid.tsx`, followed by Morning (`07:00 AM - 01:00 PM`) and Evening (`01:00 PM - 11:59 PM`), completely eliminating midday-to-dawn time jumps. In Roster views, multi-period shifts are displayed as distinct, truthful badges rather than collapsing into a 23-hour continuous bar.

## Technical Context

**Language/Version**: TypeScript 5.x, Node.js 20+  
**Primary Dependencies**: Next.js 16 (App Router), React 19, Lucide React, Zod  
**Storage**: Redis 6379 (staff schedules & slot holds), ERPNext v15 Healthcare (MariaDB)  
**Testing**: Vitest (`pnpm test`), ESLint (`pnpm lint`), TypeScript (`pnpm type-check`)  
**Target Platform**: Web application (Responsive desktop & mobile reception cockpit)  
**Project Type**: Full-stack Next.js web application  
**Performance Goals**: Slot generation & grid partitioning < 15ms  
**Constraints**: Zero silent fallbacks (Fail Loud), zero hardcoded strings outside `copy/` or `config/`, 100% strict type safety  
**Scale/Scope**: All clinic practitioners, appointments, and staff roster schedules  

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

- [x] **I. Fail Loud**: Incomplete or invalid time ranges throw loud, contextual errors.
- [x] **II. No Hardcoded Values**: Section titles and time band labels are defined in copy modules.
- [x] **III. Plan Before Act**: Fully documented specification, research, data model, and contracts.
- [x] **IV. Non-Destructive External Integration**: External schemas and ERPNext invariants remain completely untouched.
- [x] **V. SOLID Architecture & View-Component Separation**: Grid partitioning is a pure function; components consume clean props.
- [x] **VI. Strict Type Safety**: No `any`; schemas validated via Zod.
- [x] **VII. Test-Driven Verification**: Automated Vitest test suites co-located and updated.

## Project Structure

### Documentation (this feature)

```text
specs/044-logical-day-slots-ordering/
├── plan.md              # This file
├── spec.md              # Feature specification
├── research.md          # Technical research & decisions
├── data-model.md        # Domain entities & time-band models
├── contracts/           # Zod contract schemas
│   └── slot-ordering.contract.ts
└── quickstart.md        # Testing and manual verification guide
```

### Source Code Modifications

```text
src/
├── modules/
│   ├── appointments/
│   │   ├── domain/
│   │   │   ├── slot-generator.ts         # Chronological slot generation & sorting
│   │   │   └── schedule-formatter.ts     # Chronological working windows summary formatting
│   │   └── infrastructure/
│   │       └── schedule.repo.ts          # Chronological working windows normalization
│   └── roster/
│       └── domain/
│           └── schedule-validator.ts     # Midnight 00:00/24:00 positive duration handling
├── components/
│   └── admin/
│       ├── ReceptionSlotGrid.tsx         # 3-band chronological slot display (Night, Morning, Evening)
│       └── roster/
│           └── DefineScheduleModal.tsx   # Proper primary shift bound retention
└── app/
    └── admin/
        └── staff/
            └── roster/
                └── views/
                    └── RosterCalendarView.tsx # Multi-period distinct rendering (Modes 1, 2, 3)
```

## Implementation Phases

### Phase 0: Research & Alignment (Complete)
- Clarified chronological day reality: early morning hours (`01:00 - 05:00`) occur before daytime hours (`09:00 - 23:59`).
- Designed 3-band time partition (`nightSlots` < 07:00, `morningSlots` 07:00–13:00, `eveningSlots` ≥ 13:00).
- Documented in `research.md`.

### Phase 1: Design Artifacts (Complete)
- Created `spec.md`, `data-model.md`, `contracts/slot-ordering.contract.ts`, and `quickstart.md`.

### Phase 2: Implementation Sequence
1. **Domain & Repo Sorting**:
   - In `schedule.repo.ts`: Sort `WorkingWindow` items chronologically by `fromTime`.
   - In `slot-generator.ts`: Guarantee returned slots are sorted strictly ascending by `startTime`.
   - In `schedule-formatter.ts`: Format windows in chronological day order.
2. **Appointment Slot Grid (`ReceptionSlotGrid.tsx`)**:
   - Implement 3-band chronological partitioning:
     - `nightSlots`: `startTime < '07:00'`
     - `morningSlots`: `'07:00' <= startTime < '13:00'`
     - `eveningSlots`: `startTime >= '13:00'`
   - Render Night / Dawn section when `nightSlots.length > 0` before Morning section.
   - Verify slots are 100% monotonically increasing in time.
3. **Roster Views (`RosterCalendarView.tsx`)**:
   - Mode 2 (Today Timeline): Render distinct period pills for each period, replacing the fake 23-hour stretching bar.
   - Day View: Render each period in order with associated breaks.
   - Month View: Display chronological hour intervals (`01-05 | 09-23`).
4. **Validation & Normalization (`DefineScheduleModal.tsx`, `schedule-validator.ts`)**:
   - Treat `00:00` as `1440` (midnight end-of-day) in duration validation.
   - Retain primary shift bounds without distorting into 23-hour single block.
5. **Testing & Quality Gate**:
   - Update `test/appointment-slots.test.ts` to assert chronological multi-period generation and absence of backwards jumps.
   - Run `pnpm lint && pnpm type-check && pnpm test && pnpm build`.
