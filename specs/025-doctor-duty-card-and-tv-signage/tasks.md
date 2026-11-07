# Tasks: Doctor Duty Statistics Card (Design B) and Patient TV Waiting Room Signage Display

**Input**: Design documents from `/specs/025-doctor-duty-card-and-tv-signage/`  
**Prerequisites**: `plan.md`, `spec.md`, `research.md`, `data-model.md`, `contracts/`, `quickstart.md`  

---

## Format: `[ID] [P?] [Story] Description`
- **[P]**: Can run in parallel (different files, no dependencies)
- **[Story]**: User story label (`[US1]`, `[US2]`, `[US3]`)
- Exact file paths are specified for every task.

---

## Phase 1: Setup (Shared Infrastructure)

**Purpose**: Project initialization, directory structure, configuration, and centralized copy.

- [X] T001 Create directory structure for TV display and audio utilities in `src/app/display/queue/`, `src/components/tv/`, `src/lib/audio/`, and `src/lib/hardware/`
- [X] T002 [P] Create centralized Arabic copy dictionary for TV signage and doctor duty telemetry in `src/copy/tv-display.ts`
- [X] T003 [P] Add queue telemetry threshold configurations (polling interval `5000ms`, target duration `20` min, timezone `Africa/Cairo`) in `src/config/queue-display.ts`

---

## Phase 2: Foundational (Blocking Prerequisites)

**Purpose**: Core mathematical calculators, audio synthesis, and hardware integration.

**⚠️ CRITICAL**: Must be completed before user stories begin.

- [X] T004 [P] Implement doctor duty shift calculation logic (`elapsedShiftMinutes`, `progressPercentage` bounded `0` to `100`, `punctualityPercentage`) in `src/modules/appointments/domain/doctor-duty-calculator.ts`
- [X] T005 [P] Create automated unit tests for doctor duty calculator in `src/modules/appointments/domain/doctor-duty-calculator.test.ts`
- [X] T006 [P] Implement client-side Web Audio API harmonic hospital chime synthesizer (`F#5` to `C#6` to `F#6`) in `src/lib/audio/hospital-chime.ts`
- [X] T007 [P] Implement Screen Wake Lock utility for unattended TV displays in `src/lib/hardware/screen-wake-lock.ts`

**Checkpoint**: Foundation ready — user story implementation can proceed.

---

## Phase 3: User Story 1 - Doctor Duty Telemetry Card (Design B) (Priority: P1) 🎯 MVP

**Goal**: Deliver the modular, distinguished **Design B (Modular Glass Telemetry Card / البطاقة الزجاجية المعمارية)** displaying doctor shift hours, punch-in timestamp, progress bar, completed vs. waiting counts, and punctuality index.

**Independent Test**: Mount `DoctorDutyTelemetryCard` with sample practitioner telemetry; verify shift progress gauge renders accurately, punctuality score is visible, and operational state actions fire callbacks without layout thrashing.

### Tests for User Story 1
- [X] T008 [P] [US1] Create component tests verifying telemetry props rendering and action triggers in `src/components/admin/queue/DoctorDutyTelemetryCard.test.tsx`

### Implementation for User Story 1
- [X] T009 [P] [US1] Implement dual-color timeline progress bar component in `src/components/admin/queue/DoctorDutyTimelineGauge.tsx`
- [X] T010 [US1] Implement Design B modular glass telemetry card with frosted glass aesthetics (`bg-slate-900/90 border border-teal-500/30 backdrop-blur-xl`) in `src/components/admin/queue/DoctorDutyTelemetryCard.tsx`
- [X] T011 [US1] Integrate `DoctorDutyTelemetryCard` into the Live Queue Board in `src/components/admin/LiveQueueBoard.tsx`

**Checkpoint**: User Story 1 is functional and testable independently as the standalone MVP.

---

## Phase 4: User Story 2 - Patient Waiting Room TV Signage View (Priority: P1)

**Goal**: Deliver a dedicated 16:9 widescreen TV display route at `/display/queue` with the approved **Dual-Screen Live Signage Hub** layout (50/50 split), featuring giant ticket typography (`text-7xl`/`text-8xl`), next-in-line alert card, live queue stream, and clinic announcement ticker.

**Independent Test**: Navigate to `/display/queue?clinic=304` in a browser or smart TV; verify left screen prominently displays active doctor credentials and current serving ticket (`A-42`), right screen displays next ticket (`A-43`) and upcoming list, and bottom marquee scrolls smoothly.

### Implementation for User Story 2
- [X] T012 [P] [US2] Create minimal full-screen layout bypassing admin sidebar and header navigation in `src/app/display/layout.tsx`
- [X] T013 [P] [US2] Implement giant NOW SERVING hero ticket card with `text-7xl`/`text-8xl` typography and door directions in `src/components/tv/TvHeroTicketCard.tsx`
- [X] T014 [P] [US2] Implement NEXT IN LINE cyan alert card with wait estimation in `src/components/tv/TvNextInLineCard.tsx`
- [X] T015 [P] [US2] Implement live upcoming queue stream tickets list in `src/components/tv/TvUpcomingQueueList.tsx`
- [X] T016 [P] [US2] Implement animated scrolling news ticker for announcements in `src/components/tv/TvAnnouncementMarquee.tsx`
- [X] T017 [US2] Implement 50/50 dual-hub container `PatientTvDualHubView.tsx` with live Arabic clock and mobile QR code tracker in `src/components/tv/PatientTvDualHubView.tsx`
- [X] T018 [US2] Implement dedicated App Router page fetching initial queue data and polling updates in `src/app/display/queue/page.tsx`

**Checkpoint**: User Stories 1 AND 2 are both fully functional and independently testable.

---

## Phase 5: User Story 3 - Audio Chime Announcement & TV Hardware Mode (Priority: P2)

**Goal**: Add automated hospital chime sound generation when a ticket changes, unlock audio autoplay policies gracefully, and enable native fullscreen kiosk mode with Screen Wake Lock.

**Independent Test**: Call a new ticket; verify audio chime triggers without lag and screen border pulses. Enter fullscreen mode and verify Screen Wake Lock is active.

### Implementation for User Story 3
- [X] T019 [P] [US3] Implement ticket call change detection and audio trigger hook in `src/hooks/useQueueChimeTrigger.ts`
- [X] T020 [US3] Integrate audio chime trigger, user-activation unlocking banner, and fullscreen kiosk toggle into `src/components/tv/PatientTvDualHubView.tsx`
- [X] T021 [US3] Integrate Screen Wake Lock to prevent TV screen sleep during active clinics in `src/app/display/queue/page.tsx`

**Checkpoint**: All user stories are complete and operational.

---

## Phase 6: Polish & Cross-Cutting Concerns

**Purpose**: Type safety validation, quickstart verification, and quality gates.

- [X] T022 [P] Verify strict TypeScript compliance against `doctor-duty-telemetry.contract.ts` and `patient-tv-display.contract.ts` in `src/types/queue-display.ts`
- [X] T023 Execute automated validation scenarios from `specs/025-doctor-duty-card-and-tv-signage/quickstart.md`
- [X] T024 Run full verification gate: `pnpm lint && pnpm type-check && pnpm test && pnpm build`

---

## Phase 7: User Feedback Refinements & Enhancements (Priority: P1)

**Purpose**: Streamline telemetry card, re-order layout above queue header, add Light/Dark mode & real data to TV view.

- [X] T025 [P] [US1] Redesign `DoctorDutyTelemetryCard.tsx`: Remove redundant 3-stage patient flow (now/next/after-next), build modern larger bento cards with distinct badge headers and high-contrast metrics in `src/components/admin/queue/DoctorDutyTelemetryCard.tsx`
- [X] T026 [US1] In `LiveQueueBoard.tsx`, reposition doctor duty card **above** the "شاشة انتظار المرضى" header, and rename the section title to "لوحة متابعة دوام الطبيب والطابور" in `src/components/admin/LiveQueueBoard.tsx`
- [X] T027 [P] [US2] Implement `getLiveTvQueueAction(clinicId)` Server Action to return real `PatientTvDisplayState` from live appointments in `src/actions/queue-display.ts`
- [X] T028 [US2] Connect `src/app/display/queue/page.tsx` to real data via `getClinicDefaults()`, `getTodayAppointments()`, and practitioner schedules
- [X] T029 [US2] Implement Light / Dark mode toggle and high-contrast theme styling across `PatientTvDualHubView.tsx`, `TvHeroTicketCard.tsx`, `TvNextInLineCard.tsx`, `TvUpcomingQueueList.tsx`, and `TvAnnouncementMarquee.tsx` with 10s auto-refresh polling
- [X] T030 Update component tests in `src/components/admin/queue/DoctorDutyTelemetryCard.test.tsx`
- [X] T031 Run verification gate: `pnpm type-check && pnpm test`

---

## Dependencies & Execution Order

### Phase Dependencies
- **Setup (Phase 1)**: Completed.
- **Foundational (Phase 2)**: Completed.
- **User Story 1 (Phase 3 - MVP)**: Completed.
- **User Story 2 (Phase 4)**: Completed.
- **User Story 3 (Phase 5)**: Completed.
- **Polish (Phase 6)**: Completed.
