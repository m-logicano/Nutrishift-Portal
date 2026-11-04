# Tasks: 12-Hour View for Timing Across System

**Input**: Design documents from `/specs/003-12h-timing-display/`
**Prerequisites**: [plan.md](./plan.md), [spec.md](./spec.md), [research.md](./research.md), [data-model.md](./data-model.md), [contracts/](./contracts/), [quickstart.md](./quickstart.md)

**Organization**: Tasks are grouped by user story to enable independent implementation and testing of each story.

## Format: `[ID] [P?] [Story] Description with file path`

- **[P]**: Can run in parallel (different files, no dependencies)
- **[Story]**: Which user story this task belongs to (e.g., [US1], [US2], [US3])
- Exact file paths are specified for every task.

---

## Phase 1: Setup (Shared Infrastructure)

**Purpose**: Project initialization and directory scaffolding for presentation formatters.

- [X] T001 Create formatter directory and interface definitions (`TimeFormatOptions`, `ParsedTimeParts`, `TimeRangeFormatOptions`) in `src/lib/formatters/time.ts` per `specs/003-12h-timing-display/contracts/time-formatter.contract.ts`
- [X] T002 [P] Re-export time formatting utilities in `src/lib/timezone.ts` for clean backward-compatible imports across modules

---

## Phase 2: Foundational (Blocking Prerequisites)

**Purpose**: Core formatting engine that MUST be complete and verified before ANY user story can be implemented.

**⚠️ CRITICAL**: No user story UI work can begin until this phase is complete and tests pass.

- [X] T003 [P] Create comprehensive unit test suite in `test/time-formatter.test.ts` covering standard conversions, boundary cases (`00:00`, `12:00`, `09:05`, `23:59`), ISO datetime strings, range formatting, and defensive fallback handling per `specs/003-12h-timing-display/quickstart.md`
- [X] T004 Implement deterministic parser `parseTimeParts` and core formatter `formatTime12h` in `src/lib/formatters/time.ts` with Latin numerals and localized period markers (`ص`/`م` for Arabic, `AM`/`PM` for English)
- [X] T005 [P] Implement range formatter `formatTimeRange12h` in `src/lib/formatters/time.ts` supporting custom separators and localized endpoints
- [X] T006 Implement backward-compatible bridge `formatSlotTime` in `src/lib/formatters/time.ts` and re-export from `src/components/admin/ReceptionSlotGrid.tsx`
- [X] T007 Run unit tests via `npx vitest run test/time-formatter.test.ts` and verify 100% test passage on all boundary conditions

**Checkpoint**: Foundation ready — all formatting functions exist, are typed, and pass tests. User story UI implementation can begin.

---

## Phase 3: User Story 1 - Receptionist & Clinical Staff 12-Hour Daily Operations (Priority: P1) 🎯 MVP

**Goal**: Enable receptionists and clinical staff to view all daily appointment times, queue tickets, working hours, and slot grids in 12-hour format without military 24-hour confusion.

**Independent Test**: Navigate to `/admin/appointments`, `/admin/queue`, and `/admin/dashboard`. Verify all appointment times (e.g. `14:30:00`), late-arrival cards, directory rows, and working hours badges display in 12-hour format (e.g. `2:30 م` / `9:00 ص – 9:00 م`).

### Implementation for User Story 1

- [X] T008 [P] [US1] Update `src/components/admin/LiveQueueBoard.tsx` to format queue ticket times, completed/no-show rows, late arrival resolution times, and shift working hours chip using `formatTime12h` and `formatTimeRange12h`
- [X] T009 [P] [US1] Update `src/components/admin/AppointmentsDeskManager.tsx` to format shift working hours chip in reception header using `formatTimeRange12h`
- [X] T010 [P] [US1] Update `src/components/admin/AppointmentsDirectory.tsx` to format appointment time column cells (`appt.appointmentTime`) using `formatTime12h`
- [X] T011 [P] [US1] Update `src/components/admin/ReceptionSlotGrid.tsx` to format slot button labels and tooltips in 12-hour format using `formatTime12h`
- [X] T012 [P] [US1] Update `src/components/admin/QuickAppointmentDialog.tsx` to format selected slot preview and booking confirmation receipt time using `formatTime12h`
- [X] T013 [P] [US1] Update `src/components/admin/QuickBookingForm.tsx` to format selected slot time in the summary strip using `formatTime12h`
- [X] T014 [P] [US1] Update `src/components/admin/PatientDetailsTabs.tsx` to format appointment and encounter history items (`appointment_time` / `encounter_time`) using `formatTime12h`
- [X] T015 [P] [US1] Update `src/app/admin/dashboard/page.tsx` to format today's upcoming appointment list items using `formatTime12h`
- [X] T016 [P] [US1] Update `src/components/admin/BookingSuccessView.tsx` to format scheduled appointment time chip cleanly in 12-hour format using `formatTime12h`
- [X] T017 [US1] Update `src/modules/appointments/domain/schedule-formatter.ts` to utilize `formatTimeRange12h` for practitioner working window summaries

**Checkpoint**: User Story 1 (Admin Reception & Queue Desk) is fully functional and delivers an MVP increment with 12-hour display across all staff operations.

---

## Phase 4: User Story 2 - Patient Portal Booking & Consultation Schedule (Priority: P1)

**Goal**: Enable patients to browse available time slots, view temporary hold badges, confirm bookings, and manage active/rescheduled appointments in 12-hour format.

**Independent Test**: Open the patient booking modal on `/` and the reschedule dialog on `AppointmentsWidget`. Confirm that slot grid buttons display `1:00 م`, `1:30 م`, hold banners show `تم حجز الموعد (1:30 م) مؤقتاً`, and active cards show `6:30 م (30 دقيقة)`.

### Implementation for User Story 2

- [X] T018 [P] [US2] Update `src/components/portal/AppointmentBookingModal.tsx` to format slot buttons (`s.startTime`), temporary hold timer banner (`leasedSlotTime`), and step 3 confirmation summary using `formatTime12h`
- [X] T019 [P] [US2] Update `src/components/portal/AppointmentsWidget.tsx` to format active consultation card time, past consultation cards, and reschedule slot grid picker buttons using `formatTime12h`

**Checkpoint**: User Stories 1 and 2 are both complete. All clinical and patient-facing portal screens present 12-hour time formats.

---

## Phase 5: User Story 3 - Outbound Notifications & Transactional Receipts (Priority: P2)

**Goal**: Ensure patient confirmation emails, WhatsApp receipt messages, and administrative shift closeout summaries deliver 12-hour formatted time strings.

**Independent Test**: Trigger booking and rescheduling actions, inspect notification queue payload `templateData.startTime` (formatted in 12h, e.g. `2:30 م`), and inspect shift closeout view on `/admin/financial`.

### Implementation for User Story 3

- [X] T020 [P] [US3] Update `src/modules/appointments/application/book-appointment.action.ts` to format `slotStartTime` using `formatTime12h` in notification queue template data
- [X] T021 [P] [US3] Update `src/modules/appointments/application/reschedule-appointment.action.ts` to format `newSlotStartTime` using `formatTime12h` in notification queue template data
- [X] T022 [P] [US3] Update `src/modules/appointments/booking.ts` to format `input.startTime` using `formatTime12h` in appointment reminder notification template data
- [X] T023 [P] [US3] Update `src/components/admin/financial/DailyShiftCloseoutView.tsx` and `src/app/admin/ops/page.tsx` to format shift closeout time and worker heartbeat timestamps using `formatTime12h`

**Checkpoint**: All external communication and transactional receipts reflect human-readable 12-hour time.

---

## Phase 6: Polish & Cross-Cutting Concerns

**Purpose**: Verification of build health, types, test suites, and backend invariant preservation.

- [X] T024 [P] Run TypeScript type-check and linter via `pnpm type-check && pnpm lint` to verify zero regressions
- [X] T025 [P] Run full unit test suite via `pnpm test` or `npx vitest run` ensuring all tests pass
- [X] T026 Execute quickstart validation checklist in `specs/003-12h-timing-display/quickstart.md` confirming ERPNext payloads and Redis slot leases remain canonical 24-hour format

---

## Dependencies & Execution Order

### Phase Dependencies

- **Setup (Phase 1)**: No dependencies — start immediately.
- **Foundational (Phase 2)**: Depends on Phase 1 — BLOCKS all user stories.
- **User Story 1 (Phase 3)**: Depends on Foundational completion (Phase 2).
- **User Story 2 (Phase 4)**: Depends on Foundational completion (Phase 2). Can execute in parallel with User Story 1 if staffed.
- **User Story 3 (Phase 5)**: Depends on Foundational completion (Phase 2).
- **Polish (Phase 6)**: Depends on completion of all desired user stories.

### User Story Dependencies

- **User Story 1 (P1)**: Independent of US2 and US3.
- **User Story 2 (P1)**: Independent of US1 and US3.
- **User Story 3 (P2)**: Independent of US1 and US2 (uses the foundational `formatTime12h` utility).

### Within Each User Story

- Core utility tests MUST pass before component updates.
- Parallel tasks (`[P]`) can be implemented concurrently because they touch disjoint files.
- Each story is verified independently before moving to the next.

---

## Parallel Execution Examples

### Parallel Example: Foundational Tasks (Phase 2)
```bash
# Can run concurrently in separate files:
Task T003: "Create comprehensive unit test suite in test/time-formatter.test.ts"
Task T005: "Implement range formatter formatTimeRange12h in src/lib/formatters/time.ts"
```

### Parallel Example: User Story 1 Admin Surfaces (Phase 3)
```bash
# Can run concurrently across independent components:
Task T008: "Update src/components/admin/LiveQueueBoard.tsx"
Task T009: "Update src/components/admin/AppointmentsDeskManager.tsx"
Task T010: "Update src/components/admin/AppointmentsDirectory.tsx"
Task T011: "Update src/components/admin/ReceptionSlotGrid.tsx"
Task T012: "Update src/components/admin/QuickAppointmentDialog.tsx"
Task T013: "Update src/components/admin/QuickBookingForm.tsx"
Task T014: "Update src/components/admin/PatientDetailsTabs.tsx"
Task T015: "Update src/app/admin/dashboard/page.tsx"
Task T016: "Update src/components/admin/BookingSuccessView.tsx"
```

### Parallel Example: User Story 2 Portal Surfaces (Phase 4)
```bash
# Can run concurrently across patient booking components:
Task T018: "Update src/components/portal/AppointmentBookingModal.tsx"
Task T019: "Update src/components/portal/AppointmentsWidget.tsx"
```

---

## Implementation Strategy

### MVP First (User Story 1 Only)
1. Complete Phase 1: Setup (`src/lib/formatters/time.ts` scaffolding)
2. Complete Phase 2: Foundational (parser, formatter, and passing unit tests)
3. Complete Phase 3: User Story 1 (Admin Reception & Queue Desk surfaces)
4. **STOP and VALIDATE**: Verify `/admin/appointments` and `/admin/queue` render clean 12-hour times.
5. Deploy/demo MVP.

### Incremental Delivery
1. Phase 1 + 2 → Foundational formatting engine ready.
2. Phase 3 (US1) → Admin reception & queue operations 12-hour view enabled (MVP).
3. Phase 4 (US2) → Patient portal booking & consultation schedule 12-hour view enabled.
4. Phase 5 (US3) → Outbound email/WhatsApp notifications & receipts 12-hour formatted.
5. Phase 6 → Full verification gate (`type-check`, `lint`, `test`, `quickstart`).
