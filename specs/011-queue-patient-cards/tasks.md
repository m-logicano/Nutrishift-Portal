# Tasks: Modern Elegant Patient Queue Cards

**Branch**: `011-queue-patient-cards`  
**Input**: Design documents from `/specs/011-queue-patient-cards/`  
**Prerequisites**: `spec.md`, `plan.md`, `research.md`, `data-model.md`, `contracts/`, `quickstart.md`

---

## Phase 1: Setup & Foundational

- [X] T001 Create component directory `src/components/admin/queue/` for modular queue card widgets

---

## Phase 2: User Story 1 (P1) — Queue Timing & Delay Engine (TDD)

**Goal**: Pure deterministic timing calculation for queue cards (original slot, delay minutes & classification, updated slot, elapsed wait time, remaining wait time).

- [X] T002 [P] [US1] Write unit test suite `src/modules/appointments/domain/queue-card-timing.test.ts` covering on-time, minor delay, major delay, elapsed wait time, and cascaded updated slots
- [X] T003 [US1] Implement `src/modules/appointments/domain/queue-card-timing.ts` pure function adhering to `contracts/queue-card-timing.contract.ts`
- [X] T004 [US1] Run and verify unit tests pass with `pnpm test src/modules/appointments/domain/queue-card-timing.test.ts`

---

## Phase 3: User Story 2 & 3 (P1/P2) — Modern Elegant Card Presentation & Context Widgets

**Goal**: Build modern medical SaaS UI widgets for timing telemetry, financial status, and the complete queue card.

- [X] T005 [P] [US2] Implement `src/components/admin/queue/QueueTimingStrip.tsx` with 4-metric telemetry (Original Slot, Delay, Updated Slot, Elapsed Wait)
- [X] T006 [P] [US3] Implement `src/components/admin/queue/QueueFinancialBadge.tsx` displaying payment settlement (`مسدد بالكامل`, `غير مسدد`, `مسدد جزئياً`)
- [X] T007 [US2] Implement `src/components/admin/queue/QueuePatientCard.tsx` with 4-tier visual hierarchy (Header token/Up-Next/Exam ribbon, Patient & context bar, Timing telemetry strip, and Tactile action dock)

---

## Phase 4: User Story 4 (P2) — LiveQueueBoard Integration & Error Handling

**Goal**: Integrate `QueuePatientCard` into `LiveQueueBoard.tsx` for both Waiting and In Examination sections, batch-computing timing telemetry.

- [X] T008 [US4] Update `src/components/admin/LiveQueueBoard.tsx` to compute queue timings and replace the inline `QueueCard` with `QueuePatientCard`
- [X] T009 [US4] Verify loud error handling and optimistic loading states for `onAdmit`, `onFinish`, `onNoShow`, and `onConfirmationToggle`

---

## Phase 5: Verification Gate & Polish

**Goal**: Strict quality checks across lint, types, tests, and build.

- [X] T010 Verify unit test suite passing (`pnpm test` — 313/313 passing)
- [X] T011 Verify type checking (`pnpm type-check` — 0 errors)
- [X] T012 Verify linting (`pnpm eslint` on modified files — 0 errors, 0 warnings)
- [X] T013 Verify production build (`pnpm build` — 45/45 static and dynamic routes compiled successfully)
