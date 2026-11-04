---
description: "Task list for Doctor's Shift Cockpit feature implementation"
---

# Tasks: Doctor's Shift Cockpit (شريط قيادة دوام الطبيب)

**Input**: Design documents from `/specs/006-doctor-shift-cockpit/`
- Spec: [`specs/006-doctor-shift-cockpit/spec.md`](./spec.md)
- Plan: [`specs/006-doctor-shift-cockpit/plan.md`](./plan.md)
- Data Model: [`specs/006-doctor-shift-cockpit/data-model.md`](./data-model.md)
- Contracts: [`specs/006-doctor-shift-cockpit/contracts/shift-metrics.contract.md`](./contracts/shift-metrics.contract.md)
- Research: [`specs/006-doctor-shift-cockpit/research.md`](./research.md)
- Quickstart: [`specs/006-doctor-shift-cockpit/quickstart.md`](./quickstart.md)

**Tests**: Tests are requested in the specification and plan (`test/shift-metrics.test.ts`).

**Organization**: Tasks are grouped by user story to enable independent implementation and testing of each story.

## Format: `[ID] [P?] [Story] Description`

- **[P]**: Can run in parallel (different files, no dependencies)
- **[Story]**: Which user story this task belongs to (`[US1]`, `[US2]`, `[US3]`)
- Exact file paths included in all task descriptions

---

## Phase 1: Setup (Shared Infrastructure)

**Purpose**: Establish test and baseline verification before introducing new code.

- [X] T001 Verify test runner and pre-existing TypeScript diagnostics baseline before feature changes via `pnpm vitest run` and `pnpm exec tsc --noEmit`
- [X] T002 [P] Document ERPNext manual schema configuration for `custom_confirmation_status` Select field (`'Unconfirmed\nConfirmed\nDeclined'`) on `Patient Appointment` DocType in `specs/006-doctor-shift-cockpit/quickstart.md`

---

## Phase 2: Foundational (Blocking Prerequisites)

**Purpose**: Core types, schemas, and data structures required across all user stories.

**⚠️ CRITICAL**: Must be completed before user stories begin.

- [X] T003 [P] Add `ConfirmationStatus` union type (`'Unconfirmed' | 'Confirmed' | 'Declined'`), `CONFIRMATION_STATUSES` array (`['Unconfirmed', 'Confirmed', 'Declined'] as const`), and `DEFAULT_CONFIRMATION_STATUS` constant (`'Unconfirmed'`) in `src/modules/appointments/domain/appointment.types.ts`
- [X] T004 [P] Extend `DeskAppointmentDocSchema` with `custom_confirmation_status: z.string().optional().nullable()`, add `confirmationStatus?: ConfirmationStatus` to `TodayAppointmentItem` interface, and include `"custom_confirmation_status"` in primary and fallback queries with fallback `paymentStatus === 'Paid' ? 'Confirmed' : 'Unconfirmed'` in `src/modules/admin/appointment-desk.ts`

**Checkpoint**: Core domain types and ERPNext data desk mappings established. User stories can now proceed.

---

## Phase 3: User Story 1 - Doctor Shift Cockpit Metrics Strip (Priority: P1) 🎯 MVP

**Goal**: Calculate and display 6 real-time shift KPIs (Total Booked, Confirmed, In Clinic, Completed, Remaining, and Est. Finish Time) for a selected practitioner in a responsive clinical cockpit strip.

**Independent Test**: Run `pnpm vitest run test/shift-metrics.test.ts` to verify pure metric computation across all appointment states, edge cases (remaining = 0 displays `'انتهى الدوام ✓'`, Africa/Cairo timezone formatting, Paid fallback), and verify `ShiftMetricsCockpit` component rendering.

### Tests for User Story 1

> **NOTE: Write these tests FIRST, ensure they fail before implementing `shift-metrics.ts`**

- [X] T005 [P] [US1] Create unit test suite in `test/shift-metrics.test.ts` covering 9 computation test cases for `computeShiftMetrics` (empty list returns zeros, non-cancelled count for totalBooked, Paid fallback to confirmed, Checked In + In Examination as inClinic, remaining count, remaining = 0 finish string `'انتهى الدوام ✓'`, Africa/Cairo finish time calculation, practitioner filtering, and 'all' filter)

### Implementation for User Story 1

- [X] T006 [US1] Implement `ShiftMetrics` interface and pure function `computeShiftMetrics(appointments: TodayAppointmentItem[], practitionerId: string | 'all', defaultDurationMinutes: number): ShiftMetrics` with constraints: `remaining = inClinic`, timezone `'Africa/Cairo'`, finish string `'انتهى الدوام ✓'` when `remaining === 0`, and fallback duration 30 minutes in `src/modules/admin/shift-metrics.ts`
- [X] T007 [P] [US1] Create responsive `ShiftMetricsCockpit` component with 6 KPI cells (Total Booked, Confirmed, In Clinic, Completed, Remaining, Est. Finish Time), icons, Arabic labels, and status styling in `src/components/admin/ShiftMetricsCockpit.tsx`
- [X] T008 [US1] Integrate `ShiftMetricsCockpit` into `src/components/admin/LiveQueueBoard.tsx` with `useMemo` computation from `filtered` appointments and `defaults.defaultAppointmentDurationMinutes`, rendering the cockpit strip between header and KPI ribbon when `selectedPractitioner !== 'all'` or when practitioner is locked

**Checkpoint**: At this point, User Story 1 is fully functional and testable as an MVP increment.

---

## Phase 4: User Story 2 - Role-Based Auto-Lock & Practitioner Isolation (Priority: P2)

**Goal**: Permit dietitian role access to `/admin/queue`, automatically resolve and lock the view to their practitioner ID, and hide the clinic-wide practitioner dropdown selector.

**Independent Test**: Navigate to `/admin/queue` with a user session having `staffRole === 'dietitian'` and verify access is allowed, `loggedInPractitionerId` is derived and passed, the queue automatically locks to their schedule, and the practitioner dropdown is not rendered.

### Implementation for User Story 2

- [X] T009 [P] [US2] Extend `LiveQueueBoardProps` with optional `loggedInPractitionerId?: string` and add auto-lock `useEffect` in `src/components/admin/LiveQueueBoard.tsx` to automatically set `selectedPractitioner` to `loggedInPractitionerId` and hide the multi-practitioner dropdown selector when `loggedInPractitionerId` is set
- [X] T010 [US2] Update server page `src/app/admin/queue/page.tsx` to allow `requireStaff('admin', 'receptionist', 'dietitian')`, resolve `loggedInPractitionerId` by case-insensitive matching `session.name` against `defaults.activePractitioners[].id` or `defaults.activePractitioners[].name`, and pass `loggedInPractitionerId` to `LiveQueueBoard`

**Checkpoint**: Dietitians now have dedicated, auto-isolated queue cockpit views with complete backward compatibility for receptionists and admins.

---

## Phase 5: User Story 3 - Appointment Confirmation Status Tracking & Sync (Priority: P3)

**Goal**: Enable receptionists and admins to view and toggle appointment confirmation status (`Unconfirmed`, `Confirmed`, `Declined`) directly on appointment cards with optimistic UI updates and ERPNext sync, feeding the doctor's confirmed encounters KPI.

**Independent Test**: Call `updateConfirmationStatusAction` with appointment ID and target status, verifying ERPNext PUT update, audit logging, tag revalidation, and interactive status badge toggle in queue cards.

### Implementation for User Story 3

- [X] T011 [P] [US3] Implement server action `updateConfirmationStatusAction(appointmentId: string, newStatus: ConfirmationStatus)` with `requireStaff('admin', 'receptionist')` permission check, ERPNext PUT to `/api/resource/Patient Appointment/${appointmentId}`, `logAudit`, and `revalidateTag('doctype-appointment')` returning discriminated union `{ success: true } | { success: false; error: string }` in `src/actions/admin.ts`
- [X] T012 [US3] Add confirmation status badge to appointment cards (`QueueCard`) with interactive toggle for receptionists/admins, read-only display for dietitians, and optimistic UI rollback on action failure in `src/components/admin/LiveQueueBoard.tsx`

**Checkpoint**: Reception confirmation workflow is connected end-to-end with real-time feedback in the doctor's cockpit strip.

---

## Phase 6: Polish & Cross-Cutting Concerns

**Purpose**: End-to-end verification, type checking, edge-case validation, and regression testing.

- [X] T013 [P] Run unit test suite `test/shift-metrics.test.ts` and full test suite via `pnpm vitest run` to ensure all 265+ tests pass with zero regressions
- [X] T014 Run TypeScript verification via `pnpm exec tsc --noEmit` and confirm zero new type errors against baseline
- [X] T015 Run production build verification via `pnpm build` in `c:\wamp64\www\Nutrishift-Portal`
- [X] T016 Validate all scenarios from `specs/006-doctor-shift-cockpit/quickstart.md` and verify Arabic RTL rendering of the cockpit strip

---

## Dependencies & Execution Order

### Phase Dependencies

```mermaid
flowchart TD
    Setup[Phase 1: Setup] --> Foundation[Phase 2: Foundational Types & Desk Schema]
    Foundation --> US1[Phase 3: US1 - Metrics Strip MVP]
    Foundation --> US2[Phase 4: US2 - Auto-Lock & Dietitian Access]
    Foundation --> US3[Phase 5: US3 - Confirmation Tracking & Sync]
    US1 --> Polish[Phase 6: Polish & Verification Gate]
    US2 --> Polish
    US3 --> Polish
```

- **Setup (Phase 1)**: Can start immediately.
- **Foundational (Phase 2)**: Depends on Setup; BLOCKS all User Stories (provides `ConfirmationStatus` and updated appointment schema).
- **User Story 1 (Phase 3)**: Can start after Foundational; independent of US2 and US3.
- **User Story 2 (Phase 4)**: Can start after Foundational; integrates with `LiveQueueBoard.tsx` props.
- **User Story 3 (Phase 5)**: Can start after Foundational; enhances appointment card badges and confirmation action.
- **Polish (Phase 6)**: Runs after all desired user stories are complete.

### Parallel Opportunities

- **Phase 1**: `T002` documentation can run in parallel with `T001` baseline verification.
- **Phase 2**: `T003` (`appointment.types.ts`) and `T004` (`appointment-desk.ts`) can run in parallel.
- **Phase 3 (US1)**: `T005` (unit tests) and `T007` (`ShiftMetricsCockpit.tsx`) can be developed in parallel before `T008` (integration).
- **Across User Stories**: Once Phase 2 is complete, `US1`, `US2`, and `US3` can be developed in parallel by separate agents or sequentially in priority order (P1 → P2 → P3).

---

## Parallel Example: User Story 1

```bash
# Launch test and UI component tasks in parallel:
Task: "Create unit test suite in test/shift-metrics.test.ts"
Task: "Create responsive ShiftMetricsCockpit component in src/components/admin/ShiftMetricsCockpit.tsx"

# Once test file exists and fails:
Task: "Implement ShiftMetrics interface and pure function computeShiftMetrics in src/modules/admin/shift-metrics.ts"

# Integrate into live board:
Task: "Integrate ShiftMetricsCockpit into src/components/admin/LiveQueueBoard.tsx"
```

---

## Implementation Strategy

### MVP First (User Story 1 Only)

1. Complete Phase 1: Setup (`T001`, `T002`)
2. Complete Phase 2: Foundational (`T003`, `T004`)
3. Complete Phase 3: User Story 1 (`T005` - `T008`)
4. **STOP and VALIDATE**: Run `pnpm vitest run test/shift-metrics.test.ts` and verify cockpit strip on `/admin/queue` with selected practitioner
5. Deliver MVP!

### Incremental Delivery

1. Foundation ready (`T001` - `T004`)
2. Add US1 → Test independently → Deploy/Demo (Doctor Shift Cockpit MVP)
3. Add US2 → Auto-lock and isolate practitioner views for dietitians
4. Add US3 → Reception confirmation tracking and live encounter sync
5. Final Polish & Verification Gate (`T013` - `T016`)
