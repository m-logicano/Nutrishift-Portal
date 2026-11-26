# Tasks: Dynamic Slot Rastering & Accommodation Fix

**Input**: Design documents from `/specs/072-slot-duration-raster/` (`spec.md`, `plan.md`, `research.md`, `data-model.md`, `contracts/`, `quickstart.md`)  
**Prerequisites**: `plan.md` (required), `spec.md` (required), `research.md`, `data-model.md`, `contracts/`  
**Tests**: Unit tests included per specification criteria SC-003 and Constitution Principle IV (Test-Driven Thinking).  
**Organization**: Tasks are grouped by phase and user story to enable independent implementation, testing, and delivery.

---

## Phase 1: Setup

**Purpose**: Baseline verification of current test suite before applying modifications.

- [X] T001 Verify baseline test pass in `test/modules/appointments/slot-generator-status.test.ts`

---

## Phase 2: Foundational (Blocking Prerequisites)

**Purpose**: Shared copy and dictionary entries needed across domain, admin grid, and portal modal.

**⚠️ CRITICAL**: Foundational tasks must complete before user story UI implementation begins.

- [X] T002 Update centralized copy dictionary to ensure `disabled: 'غير متاح'` / `disabled: 'Unavailable'` is configured in `src/copy/appointments.ts`

**Checkpoint**: Foundational dictionary is confirmed — user story implementation can proceed.

---

## Phase 3: User Story 1 - Dynamic Service Duration Stepping (Priority: P1) 🎯 MVP

**Goal**: Enable dynamic slot stepping based on requested service duration (`rasterMinutes = durationMinutes`) so consecutive appointments for 10-minute, 20-minute, or 25-minute services can be booked back-to-back without 15-minute grid gaps.

**Independent Test**: Requesting availability for a 10-minute service generates slots stepping by 10 minutes (`09:00`, `09:10`, `09:20`, `09:30`...) allowing consecutive booking.

### Tests for User Story 1
- [X] T003 [US1] Add unit test for 10-minute dynamic stepping back-to-back slot generation in `test/modules/appointments/slot-generator-status.test.ts`

### Implementation for User Story 1
- [X] T004 [US1] Update `getAvailableSlots` in `src/modules/appointments/application/get-available-slots.action.ts` to derive `rasterMinutes = durationMinutes` and validate `durationMinutes > 0`

**Checkpoint**: At this point, User Story 1 is fully functional: 10-minute services generate slots at 10-minute intervals.

---

## Phase 4: User Story 2 - Accurate Accommodation State & Visual Clarity (Priority: P1)

**Goal**: Classify candidate slots with booking overlap that cannot fit the requested duration as `'disabled'`, suppressing misleading green split gradients and minute badges while preserving hover collision explanations.

**Independent Test**: For a 30-minute consultation request where `09:15 – 09:30` is booked, the `09:00` slot is classified as `disabled`, unclickable, has no green gradient or `15د` badge, and hover popover states `لا يتسع لحجز 30 دقيقة: 15 دقيقة مشغولة بالفعل بين 9:15 ص و 9:30 ص`.

### Tests for User Story 2
- [X] T005 [US2] Update unit tests in `test/modules/appointments/slot-generator-status.test.ts` to assert `status === 'disabled'` and `canAccommodate === false` for non-accommodating partial overlaps, and `status === 'partially_reserved'` when accommodating

### Implementation for User Story 2
- [X] T006 [US2] Update domain status assignment in `src/modules/appointments/domain/slot-generator.ts` to set `status = canAccommodate ? 'partially_reserved' : 'disabled'` when `reservedPercentage > 0`
- [X] T007 [P] [US2] Update `src/components/admin/ReceptionSlotGrid.tsx` to handle `disabled` status, suppress two-tone gradient, apply disabled button styling, and display `dict.disabled`
- [X] T008 [P] [US2] Update `src/components/portal/AppointmentBookingModal.tsx` to handle `disabled` status, suppress two-tone gradient, apply disabled button styling, and display `dict.disabled`
- [X] T009 [P] [US2] Update `src/components/admin/SlotConflictPopover.tsx` to render `dict.disabled` in header badge when `slot.status === 'disabled'`

**Checkpoint**: User Stories 1 and 2 are fully integrated: slots step dynamically and unbookable slots are cleanly disabled without misleading visual indicators.

---

## Phase 5: Polish & Cross-Cutting Concerns

**Purpose**: Contract sync, validation, and full automated verification gate.

- [X] T010 [P] Sync contracts schema with `disabled` status in `specs/072-slot-duration-raster/contracts/slot-raster.contract.ts`
- [X] T011 Run full verification gate (`pnpm lint && pnpm type-check && pnpm test && pnpm build`) and validate against scenarios in `specs/072-slot-duration-raster/quickstart.md`

---

## Dependencies & Execution Order

### Phase Dependencies
- **Setup (Phase 1)**: No dependencies — run immediately.
- **Foundational (Phase 2)**: Depends on Setup — blocking prerequisite.
- **User Story 1 (Phase 3)**: Depends on Foundational.
- **User Story 2 (Phase 4)**: Depends on Foundational; domain logic (T006) should follow or accompany domain test updates (T005).
- **Polish (Phase 5)**: Depends on completion of User Stories 1 & 2.

### Parallel Opportunities
- In Phase 4, UI component updates **T007** (`ReceptionSlotGrid.tsx`), **T008** (`AppointmentBookingModal.tsx`), and **T009** (`SlotConflictPopover.tsx`) are marked **[P]** and can be implemented in parallel once domain logic (T006) is ready.
- In Phase 5, contract schema sync **T010** is marked **[P]**.

---

## Parallel Example: User Story 2 UI Components

```bash
# Launch UI components for User Story 2 in parallel:
Task: "Update src/components/admin/ReceptionSlotGrid.tsx"
Task: "Update src/components/portal/AppointmentBookingModal.tsx"
Task: "Update src/components/admin/SlotConflictPopover.tsx"
```

---

## Implementation Strategy

### MVP First (User Story 1 & Domain US2)
1. Complete T001 (Setup baseline)
2. Complete T002 (Foundational copy dictionary)
3. Implement T003 & T004 (Dynamic rastering — solves 10m consecutive booking)
4. Implement T005 & T006 (Accurate domain status — solves misleading status calculation)
5. Implement T007, T008, T009 (UI gradient suppression and disabled styling)
6. Run T010 & T011 (Verification gate)
