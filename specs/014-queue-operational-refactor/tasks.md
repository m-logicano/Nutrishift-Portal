# Tasks: Live Queue Operational Refactor, Admission Guard & Dual-Tab Queue

**Input**: Design documents from `specs/014-queue-operational-refactor/`  
**Prerequisites**: `plan.md`, `spec.md`, `research.md`, `data-model.md`, `contracts/`  
**Selected Tab Names**: 
- Tab 1: **الانتظار الرئيسي** (Main Waiting)
- Tab 2: **انتظار إعادة الدخول** (Waiting for Re-entry)

---

## Format: `[ID] [P?] [Story] Description with file path`
- **[P]**: Can run in parallel (different files, no conflicting dependencies)
- **[Story]**: Maps task directly to user story (`[US1]` to `[US7]`)

---

## Phase 1: Setup (Shared Configuration & Localization)

**Purpose**: Centralize all copy, labels, dialog strings, and enum contracts across the queue domain.

- [X] T001 Update centralized queue configuration and localization dictionary in `src/config/queue.ts` with:
  - Tab names: `tabMainWaiting: 'الانتظار الرئيسي'`, `tabReEntryWaiting: 'انتظار إعادة الدخول'`
  - Admission Guard warning copy: `confirmDuplicateAdmitTitle`, `confirmDuplicateAdmitMessage`, `confirmAdmitButton`, `cancelButton`
  - Return to waiting labels: `returnToWaitingTooltip: 'إرجاع إلى صالة الانتظار (استكمال أوراق أو فحوصات)'`, `returnedFromExamBadge: 'عائد من الكشف'`
  - Telemetry labels: `arrivalTime: 'وقت الحضور'`, `elapsedWait: 'مدة الانتظار'`, `minuteSuffix: 'دقيقة'`
- [X] T002 [P] Update domain types and contracts in `src/modules/appointments/domain/appointment.types.ts` to include `'Returned'` in `ClinicalStatus = 'Waiting' | 'In Examination' | 'Completed' | 'Returned'` and adjust `validateAppointmentTransition` to permit transitioning between `In Examination` and `Checked In` (with `Returned` sub-status)

---

## Phase 2: Foundational (Core Infrastructure & Domain Engines)

**Purpose**: Core calculation engines and external sync scripts that MUST be ready before UI story implementation.

- [X] T003 Update ERPNext Custom Field sync script in `scripts/erpnext-finance/05-create-clinical-status-custom-field.js` to define options as `'Waiting\nIn Examination\nCompleted\nReturned'` on DocType `'Patient Appointment'`
- [X] T004 Refactor pure timing calculations in `src/modules/appointments/domain/queue-card-timing.ts` to calculate `arrivalTimeFormatted` (from `checkInTimestamp` using 12h format), `elapsedWaitMinutes`, `elapsedWaitLabel` (`انتظار: X دقيقة`), and in-exam timer `consultationElapsedMinutes` (`مستمر منذ X دقيقة`), removing all synthetic delay math and booked slot times
- [X] T005 [P] Update unit tests in `src/modules/appointments/domain/queue-card-timing.test.ts` to verify arrival-based elapsed wait time, waiting severity classification (`normal` < 15m, `moderate` 15-30m, `long` > 30m), and in-exam elapsed time
- [X] T006 Update `src/modules/admin/appointment-desk.ts` to map `custom_clinical_status` and handle transitions to `'Returned'` under standard status `'Checked In'`, ensuring MariaDB datetime formatting is strictly `YYYY-MM-DD HH:mm:ss`

---

## Phase 3: User Story 1 - Pure Operational Telemetry on Queue Cards (Priority: P1) 🎯 MVP

**Goal**: Present pure live waiting room telemetry (Turn Rank `#1`, `#2`..., Arrival Time, Elapsed Wait Duration) across all card layouts without confusing booked slots or synthetic delay calculations.

**Independent Test**: Load `http://localhost:3001/admin/queue`; verify cards display Turn Rank `#{idx + 1}`, `وقت الحضور`, and `مدة الانتظار`, and verify `الموعد الأصلي`, `التأخير`, and `الموعد المحدث` are completely removed.

- [X] T007 [P] [US1] Streamline standalone telemetry strip in `src/components/admin/queue/QueueTimingStrip.tsx` to display only `وقت الحضور` and `مدة الانتظار` with dynamic severity color coding
- [X] T008 [P] [US1] Update Bento Grid card in `src/components/admin/queue/QueuePatientCard.tsx` to render sequential turn rank badge `#{rank}`, clean waiting telemetry, and remove booked slot and delay elements
- [X] T009 [P] [US1] Update Flight-board row card in `src/components/admin/queue/QueueRowStripCard.tsx` to render sequential turn rank badge `#{rank}`, clean waiting telemetry, and remove booked slot and delay elements
- [X] T010 [P] [US1] Update Boarding-pass split ticket card in `src/components/admin/queue/QueueSplitTicketCard.tsx` to render sequential turn rank badge `#{rank}`, clean waiting telemetry, and remove booked slot and delay elements

---

## Phase 4: User Story 2 - FIFO Arrival-Based Queue Ordering (Priority: P1)

**Goal**: Ensure patients in the waiting queue are ordered chronologically by their physical check-in arrival time (`checkInTimestamp` ASC), eliminating non-padded string comparison bugs.

**Independent Test**: Verify that a patient checking in at `09:45` is positioned before a patient checking in at `11:00` or `13:36`, and turn badges strictly follow `#1`, `#2`, `#3` without gaps or inversions.

- [X] T011 [US2] Update waiting list memoization in `src/components/admin/LiveQueueBoard.tsx` to sort primarily by `checkInTimestamp` ascending (numeric epoch or ISO string comparison) with secondary tie-breaker on booking sequence (`queueSequence`), eliminating `localeCompare` on non-padded time strings
- [X] T012 [US2] Ensure sequential rank assignment `rank={idx + 1}` is passed to card components in `src/components/admin/LiveQueueBoard.tsx` so the first patient in line always receives `#1` and `الدور القادم`

---

## Phase 5: User Story 5 - Concurrent Examination Admission Guard (Priority: P1)

**Goal**: Guard against accidental double admission into the examination room by presenting an accessible confirmation dialog when `inExam.length > 0`.

**Independent Test**: With at least one patient currently `In Examination`, click "إدخال للكشف" on a waiting patient. Verify confirmation dialog appears with warning text, occupant names, and cancel/confirm buttons.

- [X] T013 [US5] Add `pendingAdmitAppt` state and intercept `onAdmit` in `src/components/admin/LiveQueueBoard.tsx` to check `inExam.length > 0` before triggering status update
- [X] T014 [US5] Build accessible Radix-based confirmation modal in `src/components/admin/LiveQueueBoard.tsx` (using copy from `QUEUE_CONFIG.labels`), showing current doctor's room occupant(s), warning message, "إلغاء", and "تأكيد الإدخال"
- [X] T015 [US5] Wire "تأكيد الإدخال" to execute `act(pendingAdmitAppt.id, 'In Examination')` and cleanly dismiss the dialog

---

## Phase 6: User Story 6 - Return Patient to Waiting Room with Tooltip & "عائد من الكشف" Badge (Priority: P1)

**Goal**: Provide an icon button on in-examination patient cards to return a patient to the waiting room, tagging them with an explicit `عائد من الكشف` badge.

**Independent Test**: Click the return icon button on an in-examination card. Verify hover tooltip appears, verify clicking transitions the patient back to `Checked In` with `custom_clinical_status = 'Returned'`, and verify the patient's card displays the purple `عائد من الكشف` badge.

- [X] T016 [P] [US6] Add `onReturnToWaiting?: (appointmentId: string) => void` to `QueuePatientCardProps` interface in `src/components/admin/queue/QueuePatientCard.tsx`
- [X] T017 [P] [US6] Add return icon button (`RotateCcw`) with hover tooltip (`QUEUE_CONFIG.labels.returnToWaitingTooltip`) and purple `عائد من الكشف` badge rendering to `src/components/admin/queue/QueuePatientCard.tsx`
- [X] T018 [P] [US6] Add return icon button (`RotateCcw`) with hover tooltip and purple `عائد من الكشف` badge rendering to `src/components/admin/queue/QueueRowStripCard.tsx`
- [X] T019 [P] [US6] Add return icon button (`RotateCcw`) with hover tooltip and purple `عائد من الكشف` badge rendering to `src/components/admin/queue/QueueSplitTicketCard.tsx`
- [X] T020 [US6] Implement `handleReturnToWaiting` handler in `src/components/admin/LiveQueueBoard.tsx` calling `updateAppointmentStatusAction` with `Checked In` and setting `custom_clinical_status: 'Returned'` while preserving original check-in timestamp

---

## Phase 7: User Story 7 - Dual-Tab Waiting Queue Header (Priority: P1)

**Goal**: Partition the Waiting List header into two tabs: **الانتظار الرئيسي** and **انتظار إعادة الدخول**, filtering the pre-fetched waiting dataset in-memory with live count badges.

**Independent Test**: Click between "الانتظار الرئيسي" and "انتظار إعادة الدخول" in the header of "قائمة الانتظار". Verify correct patients render under each tab with accurate badge counts and tailored empty states.

- [X] T021 [US7] Partition `waiting` memo in `src/components/admin/LiveQueueBoard.tsx` into `initialWaiting` (`clinicalStatus !== 'Returned'`) and `reEntryWaiting` (`clinicalStatus === 'Returned'`)
- [X] T022 [US7] Add `waitingTab` state (`'waiting' | 'returned'`) and render the two tabs in the same header row of the Waiting List section in `src/components/admin/LiveQueueBoard.tsx` with count badges using labels `QUEUE_CONFIG.labels.tabMainWaiting` and `QUEUE_CONFIG.labels.tabReEntryWaiting`
- [X] T023 [US7] Render active sub-queue based on selected tab with tailored empty states (e.g. "لا يوجد مرضى بانتظار إعادة الدخول حالياً") in `src/components/admin/LiveQueueBoard.tsx`

---

## Phase 8: User Story 3 - Reservation Audit Trail in Full Data Modal (Priority: P2)

**Goal**: Surface originally booked slot time, booking sequence token, actual arrival time, and arrival variance exclusively in `PatientQuickCardModal`.

**Independent Test**: Click any patient name or "الملف الطبي" on a queue card. Verify the modal displays the dedicated "سجل حجز الموعد والتدقيق" section with full audit parameters.

- [X] T024 [US3] Add dedicated **سجل حجز الموعد والتدقيق (سجل العمليات)** section to `src/components/admin/PatientQuickCardModal.tsx`
- [X] T025 [US3] Display scheduled slot (`الموعد المحدد الأصلي`), booking token sequence (`رقم تذكرة الحجز`), actual check-in time (`وقت تسجيل الحضور`), and arrival variance label (`فارق الحضور عن الموعد الأصلي`) in `src/components/admin/PatientQuickCardModal.tsx`

---

## Phase 9: User Story 4 - Streamlined Late Arrival Re-entry (Priority: P2)

**Goal**: Enable smooth re-admittance of late-arriving patients to the end of the live waiting queue by updating their check-in timestamp to current clinic time.

**Independent Test**: Re-admit a late-arriving patient from the late-arrival dialog. Verify their `custom_check_in_timestamp` is updated to current time and they take the last position in the waiting list.

- [X] T026 [US4] Update late-arrival check-in handler in `src/components/admin/LiveQueueBoard.tsx` to set `custom_check_in_timestamp = formatClinicDateTime()`, placing late arrivals at the tail of the FIFO queue

---

## Phase 10: Polish & Cross-Cutting Concerns

**Purpose**: Execute full verification gate and validate compliance with all constitution principles.

- [X] T027 [P] Execute domain unit tests `pnpm test src/modules/appointments/domain/queue-card-timing.test.ts`
- [X] T028 Run full verification gate: `pnpm lint && pnpm type-check && pnpm test && pnpm build`
- [X] T029 Execute runnable validation scenarios in `specs/014-queue-operational-refactor/quickstart.md`

---

## Dependencies & Execution Order

```mermaid
graph TD
    Phase1[Phase 1: Setup & Config] --> Phase2[Phase 2: Foundational Engines]
    Phase2 --> US1[Phase 3: US1 Operational Telemetry]
    Phase2 --> US2[Phase 4: US2 FIFO Ordering]
    US1 & US2 --> US5[Phase 5: US5 Admission Guard Modal]
    US1 & US2 --> US6[Phase 6: US6 Return to Waiting & Badge]
    US6 --> US7[Phase 7: US7 Dual-Tab Waiting Header]
    Phase2 --> US3[Phase 8: US3 Booking Audit Trail Modal]
    US2 --> US4[Phase 9: US4 Late Arrival Re-entry]
    US5 & US6 & US7 & US3 & US4 --> Phase10[Phase 10: Polish & Quality Gate]
```

### Parallel Opportunities

- **Phase 1 & 2**: T001, T002, T003, T005 can execute in parallel.
- **Queue Cards (Phase 3 & 6)**:
  - T007, T008, T009, T010 (US1 telemetry refactor across cards) can execute in parallel.
  - T016, T017, T018, T019 (US6 return button & badge across cards) can execute in parallel.
- **User Stories**:
  - US3 (Audit Modal) and US5 (Admission Guard) modify separate files and can execute in parallel once Phase 2 completes.

---

## Implementation Strategy: MVP First

1. **MVP Scope (Phase 1 to Phase 4)**:
   - Centralize labels in `src/config/queue.ts`.
   - Update `queue-card-timing.ts` and unit tests.
   - Deploy FIFO arrival ordering and sequential rank (`#1`, `#2`...).
   - Remove booked slot & delay math from all cards.
2. **Clinical Safety & Control (Phase 5 to Phase 7)**:
   - Add Admission Guard confirmation modal when admitting into an occupied doctor's room.
   - Add Return to Waiting button with tooltip and `عائد من الكشف` badge.
   - Add Dual-Tab header (`الانتظار الرئيسي` / `انتظار إعادة الدخول`) in `LiveQueueBoard.tsx`.
3. **Audit & Edge Cases (Phase 8 to Phase 10)**:
   - Add Booking Audit Trail to `PatientQuickCardModal.tsx`.
   - Verify Late Arrival timestamp refresh.
   - Run verification gate: `pnpm lint && pnpm type-check && pnpm test && pnpm build`.
