# Tasks: Multi-Layout Queue Cards Switcher & Pure Arabic Headers

**Branch**: `012-multi-layout-queue-cards`  
**Input**: Design documents from `/specs/012-multi-layout-queue-cards/`  
**Prerequisites**: `spec.md`, `plan.md`, `research.md`, `data-model.md`, `contracts/`, `quickstart.md`

---

## Phase 1: Header Cleanup & Layout Switcher

- [x] T001 [US4] Remove parenthetical English subtitles (`(Customers Waiting List)`, `(Live Waiting List)`) from `src/components/admin/LiveQueueBoard.tsx`
- [x] T002 [US1] Add layout switcher state (`layoutMode: 'bento' | 'row' | 'ticket'`) with `localStorage` persistence and segmented control in `src/components/admin/LiveQueueBoard.tsx`

---

## Phase 2: Design 2 — Longitudinal Row Strip Component

- [x] T003 [US2] Implement `src/components/admin/queue/QueueRowStripCard.tsx` with horizontal flight board layout, linear timeline arrow telemetry, and compact action buttons

---

## Phase 3: Design 3 — Split Medical Ticket Component

- [x] T004 [US3] Implement `src/components/admin/queue/QueueSplitTicketCard.tsx` with two-tone perforated ticket layout, timing stub, and clinical body

---

## Phase 4: Board Integration

- [x] T005 [US1] Update `src/components/admin/LiveQueueBoard.tsx` to dynamically render `QueuePatientCard`, `QueueRowStripCard`, or `QueueSplitTicketCard` based on `layoutMode`, with matching container classes

---

## Phase 5: Verification Gate & Polish

- [x] T006 Verify unit test suite passing (`pnpm test`)
- [x] T007 Verify type checking (`pnpm type-check`)
- [x] T008 Verify linting (`pnpm eslint`)
- [x] T009 Verify production build (`pnpm build`)
