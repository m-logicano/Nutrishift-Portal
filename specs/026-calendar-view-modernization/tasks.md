# Tasks: Modern, Elegant, Interactive Clinical Calendar View

**Input**: Design documents from `/specs/026-calendar-view-modernization/`  
**Prerequisites**: `plan.md`, `spec.md`, `research.md`, `data-model.md`, `contracts/calendar-view.contract.ts`  
**Organization**: Tasks organized by User Story to enable independent implementation and testing.

---

## Format: `[ID] [P?] [Story] Description`

- **[P]**: Can run in parallel (different files, no dependencies)
- **[Story]**: User Story mapping (e.g. US1, US2, US3, US4)

---

## Phase 1: Setup & Localization Infrastructure

**Purpose**: Centralize all UI copy, keys, and contracts (Constitution Principle II)

- [x] T001 Add all calendar copy and labels in Arabic and English to `src/copy/appointments.ts`
- [x] T002 [P] Verify TypeScript interface contracts in `specs/026-calendar-view-modernization/contracts/calendar-view.contract.ts`

---

## Phase 2: Foundational (Blocking Prerequisites)

**Purpose**: Core modal and manager prop updates needed for calendar interactivity

- [x] T003 Update `src/components/admin/QuickAppointmentDialog.tsx` to accept optional `initialDate?: string` and `initialPractitionerId?: string` props, initializing state when opened.
- [x] T004 Update `src/components/admin/AppointmentsDeskManager.tsx` to handle `quickDialogDate` and pass `onBookNewClick={(date, doctorId) => ...}` to `AppointmentsCalendarView`.

---

## Phase 3: User Story 1 — Modern Executive Clinical Grid & Visual Distinction (Priority: P1) 🎯 MVP

**Goal**: Transform calendar container and day cells from dark slate to clean, luminous white clinical aesthetic with high-contrast day badges, clear status pills, and visual capacity progress bars.

**Independent Test**: Load `/admin/appointments?tab=calendar`. Verify pure white card theme, clear emerald/amber/red/slate status pills, prominent day numbers, and smooth hover elevation.

- [x] T005 [US1] Overhaul container styling and top control toolbar in `src/components/admin/AppointmentsCalendarView.tsx` with light clinical cards (`bg-white`, `border-slate-200/90`, `text-slate-900`, emerald primary controls, doctor selector).
- [x] T006 [US1] Implement 3-tier vertical day cell layout in `src/components/admin/AppointmentsCalendarView.tsx` with bold day number, today badge, visual capacity progress bar, and available time badge.
- [x] T007 [US1] Implement distinct visual styling for off-duty days (Fridays / weekends / no schedule) in `src/components/admin/AppointmentsCalendarView.tsx`.
- [x] T008 [US1] Overhaul Week View grid in `src/components/admin/AppointmentsCalendarView.tsx` to use the white clinical card theme and structured daily columns.

---

## Phase 4: User Story 2 — Interactive Status Legend & Instant Highlighting (Priority: P2)

**Goal**: Clickable status pills on toolbar (`الكل`, `متاح`, `حجز جزئي`, `مكتمل`, `عطلة`) that immediately filter/highlight matching days and softly dim non-matching days.

**Independent Test**: Click any status pill in the toolbar legend. Verify matching calendar cells are highlighted while non-matching cells are dimmed. Click "الكل" to reset.

- [x] T009 [US2] Implement active legend filter state in `src/components/admin/AppointmentsCalendarView.tsx` (`activeLegendFilter: CalendarLegendFilter`).
- [x] T010 [US2] Apply dynamic highlighting classes (`ring-2 ring-emerald-500` or `opacity-35`) to calendar day cells based on active legend filter.

---

## Phase 5: User Story 3 — Interactive Day Inspector with Direct Booking Action (Priority: P1)

**Goal**: Rich interactive Day Inspector drawer opening on day click with appointment breakdown, status filter chips, and direct "حجز موعد في هذا اليوم" action.

**Independent Test**: Click any working day. Verify drawer opens with formatted date title, appointment count, status filter chips, and clicking "حجز موعد في هذا اليوم" opens `QuickAppointmentDialog` with the target date pre-filled.

- [x] T011 [US3] Implement interactive Day Inspector drawer in `src/components/admin/AppointmentsCalendarView.tsx` with header summary, close button, and empty state.
- [x] T012 [US3] Add status filter chips (`الكل`, `بالعيادة`, `مجدول`, `في الكشف`, `مكتمل`) to filter the selected day's appointments in real time.
- [x] T013 [US3] Add primary "حجز موعد في هذا اليوم" CTA button in Day Inspector connected to `onBookNewClick(selectedDayDate, selectedDoctorId)`.
- [x] T014 [US3] Redesign individual appointment cards inside Day Inspector with patient name, file number, 12-hour formatted time, service, status badge, and "بدء الكشف" action.

---

## Phase 6: User Story 4 — High-Contrast Glassmorphic Day Tooltip (Priority: P2)

**Goal**: Modern light theme for `DayCapacityTooltip` with drop shadow, occupancy percentage bar, and detailed appointment count breakdown.

**Independent Test**: Hover over any calendar cell. Verify tooltip renders crisp white card with occupancy bar and breakdown.

- [x] T015 [US4] Restyle `src/components/admin/DayCapacityTooltip.tsx` to light theme (`bg-white/98`, `border-slate-200/90`, `text-slate-800`, subtle shadow-xl).
- [x] T016 [US4] Update capacity progress bar and status badge colors inside `src/components/admin/DayCapacityTooltip.tsx` for optimal contrast on white background.

---

## Phase 7: Polish & Verification Gate

**Purpose**: Quality gate verification and visual confirmation

- [x] T017 Run TypeScript type check: `pnpm type-check` (must pass with 0 errors).
- [x] T018 Run test suite: `pnpm test` (all tests must pass - 83 test files, 524 tests).
- [x] T019 Run linter: `npx eslint` on feature files (0 warnings/errors).
- [x] T020 Run build check: `pnpm build` (must succeed - 51 routes compiled).
- [x] T021 Capture Chrome DevTools screenshot/snapshot of `http://localhost:3001/admin/appointments?tab=calendar` to visually verify live render.

---

## Dependencies & Execution Order

- **Phase 1 (Setup)**: Complete.
- **Phase 2 (Foundational)**: Complete.
- **Phase 3 (US1)**: Complete.
- **Phase 4 (US2)**: Complete.
- **Phase 5 (US3)**: Complete.
- **Phase 6 (US4)**: Complete.
- **Phase 7 (Verification)**: Complete.
